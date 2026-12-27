//! Parameterized form commands. Compile only the requested sequence.
//! For n=0..8 there are 4^n edit sequences and three possible endings.
//! Removing the empty program leaves 262,142 distinct nonempty patterns.
use serde_json::{json, Value};
type Answer = Result<Value, &'static str>;
const INVALID:&str="Use up to eight edits (f fill, c choose, y check, n uncheck) followed by at most one a press or e submit.";
fn code(s: &str) -> Result<String, &'static str> {
    let mut key = String::with_capacity(9);
    for word in s.split_ascii_whitespace() {
        let part = match word {
            "fill" | "type" => "f",
            "choose" | "select" => "c",
            "check" => "y",
            "uncheck" => "n",
            "press" | "click" | "activate" => "a",
            "submit" | "enter" => "e",
            t => t,
        };
        if key.len() + part.len() > 9 {
            return Err(INVALID);
        }
        key.push_str(part);
    }
    let edits = key.strip_suffix(['a', 'e']).unwrap_or(&key);
    if key.is_empty() || edits.len() > 8 || !edits.bytes().all(|b| b"fcyn".contains(&b)) {
        return Err(INVALID);
    }
    Ok(key)
}
fn name(b: u8) -> &'static str {
    match b {
        b'f' => "fill",
        b'c' => "choose",
        b'y' => "check",
        b'n' => "uncheck",
        b'a' => "press",
        _ => "submit",
    }
}
pub fn find(s: &str) -> Answer {
    let k = code(&s.to_ascii_lowercase())?;
    let mut options = vec![k.clone()];
    if !k.ends_with(['a', 'e']) {
        options.push(format!("{k}a"));
        options.push(format!("{k}e"));
    }
    let results: Vec<_> = options
        .into_iter()
        .map(|seq| json!({"code":seq,"steps":seq.bytes().map(name).collect::<Vec<_>>()}))
        .collect();
    Ok(json!(results))
}
pub fn compile(a: &Value) -> Answer {
    let k = code(a["code"].as_str().ok_or(INVALID)?)?;
    let targets = a["targets"]
        .as_array()
        .ok_or("Provide exact labels in execution order.")?;
    if k.len() != targets.len() {
        return Err("Give one target for every step.");
    }
    let empty = vec![];
    let mut values = if let Some(v) = a.get("values") {
        v.as_array().ok_or("Expected values array.")?
    } else {
        &empty
    }
    .iter();
    let mut ops = Vec::with_capacity(k.len());
    for (step, t) in k.bytes().zip(targets) {
        let label = t
            .as_str()
            .map(str::trim)
            .filter(|s| {
                !s.is_empty() && s.chars().count() <= 140 && !s.chars().any(char::is_control)
            })
            .ok_or("Each label must contain 1 to 140 printable characters.")?;
        if ops.iter().any(|x: &Value| {
            x["label"]
                .as_str()
                .is_some_and(|l| l.eq_ignore_ascii_case(label))
        }) {
            return Err("Use a distinct control for each step, or submit using a separate button.");
        }
        let mut op = json!({"label":label,"op":match step{b'a'=>"activate",b'e'=>"enter",b'y'|b'n'=>"toggle",_=>name(step)}});
        if matches!(step, b'f' | b'c') {
            let v = values
                .next()
                .and_then(|x| x.as_str())
                .filter(|v| v.chars().count() <= 5000)
                .ok_or("Provide a string for each fill or choice.")?;
            op["value"] = json!(v);
        } else if matches!(step, b'y' | b'n') {
            op["value"] = json!(if step == b'y' { "true" } else { "false" });
        }
        ops.push(op);
    }
    if values.next().is_some() {
        return Err("Too many values.");
    }
    Ok(json!({"tab":a["tab"],"steps":ops}))
}
pub fn local(a: &Value) -> Answer {
    if let Some(s) = a["find"].as_str() {
        return find(s);
    }
    if let Some(s) = a["line"].as_str() {
        let mut key = String::new();
        let mut targets = vec![];
        let mut values = vec![];
        for part in s.split('|') {
            let (verb, arg) = part
                .trim()
                .split_once(' ')
                .ok_or("Example: fill City = Delhi | press Search")?;
            let symbol = code(&verb.to_ascii_lowercase())?;
            if symbol.len() != 1 {
                return Err(INVALID);
            }
            key.push_str(&symbol);
            if symbol == "f" || symbol == "c" {
                let (target, value) = arg
                    .split_once('=')
                    .ok_or("Use fill Label = Value or choose Label = Value.")?;
                targets.push(target.trim());
                values.push(value.trim());
            } else {
                targets.push(arg.trim())
            }
        }
        return compile(&json!({"tab":a["tab"],"code":key,"targets":targets,"values":values}));
    }
    compile(a)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_distinct_sequences_compile() {
        let mut count = 0;
        for n in 0..=8 {
            for i in 0..4u32.pow(n) {
                let mut k = String::new();
                for bit in 0..n {
                    k.push(b"fcyn"[((i >> (2 * bit)) & 3) as usize] as char);
                }
                for end in ["", "a", "e"] {
                    let seq = format!("{k}{end}");
                    if seq.is_empty() {
                        continue;
                    }
                    let t: Vec<_> = (0..seq.len()).map(|i| format!("field{i}")).collect();
                    let values: Vec<_> = seq
                        .bytes()
                        .filter(|c| b"fc".contains(c))
                        .map(|_| "value")
                        .collect();
                    let compiled =
                        compile(&json!({"code":seq,"targets":t,"values":values})).unwrap();
                    let steps = compiled["steps"].as_array().unwrap();
                    assert_eq!(steps.len(), seq.len());
                    let decoded: String = steps
                        .iter()
                        .map(|a| match a["op"].as_str().unwrap() {
                            "activate" => 'a',
                            "enter" => 'e',
                            "toggle" if a["value"] == "true" => 'y',
                            "toggle" => 'n',
                            "fill" => 'f',
                            "choose" => 'c',
                            _ => panic!(),
                        })
                        .collect();
                    assert_eq!(decoded, seq);
                    count += 1;
                }
            }
        }
        assert_eq!(count, 262_142)
    }
    #[test]
    fn invalid_plans_stop() {
        for bad in [
            "",
            "fae",
            "af",
            "123",
            "fffffffff",
            "é",
            "ffffffffff",
            "seek",
        ] {
            assert!(find(bad).is_err());
        }
        for bad in [
            json!({"code":"f","targets":["one"]}),
            json!({"code":"a","targets":["one"],"values":["extra"]}),
            json!({"code":"fa","targets":["ONE","one"],"values":["x"]}),
        ] {
            assert!(compile(&bad).is_err())
        }
    }
    #[test]
    fn english_to_steps() {
        assert_eq!(find("fill choose check press").unwrap()[0]["code"], "fcya");
        let a=local(&json!({"line":"fill City = Delhi | choose Category = News | check Local | press Find"})).unwrap();
        assert_eq!(a["steps"][0]["value"], "Delhi");
        assert_eq!(a["steps"][2]["value"], "true");
        assert_eq!(a["steps"][3]["op"], "activate");
    }
}
