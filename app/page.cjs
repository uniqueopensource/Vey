// This function is serialized into an isolated JavaScript world. Do not add closures.
module.exports=function page(req) {
  if(req.sharedOrigin){
    if(location.origin!==req.sharedOrigin||/\/(login|sign[-_]?in|oauth|authorize|checkout|payment|password|mfa)(?:[/?#]|$)/i.test(location.pathname))return {protectedPage:true};
    for(const el of document.querySelectorAll('input[type=password],input[autocomplete="one-time-code"],input[autocomplete^="cc-"]')){
      if(el.getClientRects().length&&el.checkVisibility({checkVisibilityCSS:true}))return {protectedPage:true};
    }
  }
  const compact=(s,n=140)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  const shown=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!!e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden=true]');
  const S=globalThis.__vey||(globalThis.__vey={prefix:Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>v.toString(16).padStart(2,'0')).join(''),n:0,refs:new Map(),ids:new WeakMap(),last:null});
  function fieldLabel(e){
    const l=e.labels?.[0];if(!l)return '';
    if(!l.contains(e)||!['select','textarea'].includes(e.localName))return l.innerText;
    // Exclude option labels and the current text of nested form fields.
    const walker=document.createTreeWalker(l,NodeFilter.SHOW_TEXT);
    const texts=[];
    for(let t=walker.nextNode();t;t=walker.nextNode())if(!e.contains(t)&&!t.parentElement.closest('[hidden],script,style,[aria-hidden=true]'))texts.push(t.data);
    return texts.join(' ');
  }
  const label=e=>compact(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(/\s+/).map(x=>e.getRootNode().getElementById(x)?.textContent).join(' ')||
    fieldLabel(e)||e.placeholder||e.alt||e.title||(e.localName==='input'&&['submit','button'].includes(e.type)?e.value:'')||e.innerText||e.name||'');
  const sensitive=(e,name=label(e))=>e.matches('input[type=password],input[type=file],input[type=hidden]')||/pass(word|code)|cred(entia)?l|secret|card.?number|security.?code|credit.?card|otp\b|one.?time|verification.?code|cc-|cvc|cvv|token\b|pin\b|bank.account|ssn\b|private.?key|api.?key/i.test([e.autocomplete,e.name,e.id,name].join(' '));
  const kind=e=>e.getAttribute('role')||({a:'link',button:'button',textarea:'textbox',select:'select',input:e.type||'text'}[e.localName]||(e.isContentEditable?'textbox':e.localName));
  const signature=(e,name=label(e))=>JSON.stringify([name,kind(e),e.getAttribute('href'),e.form?.action,e.getAttribute('formaction')]);
  const get=ref=>{
    const r=S.refs.get(ref),e=r?.node.deref();
    if(!e?.isConnected||!shown(e)||r.sig!==signature(e)||r.url!==location.href)throw Error('Page changed. Read again before using '+ref);
    if(sensitive(e)||e.matches(':disabled,[aria-disabled=true],[readonly]'))throw Error('Unavailable or protected control.');
    return e;
  };
  const scan=()=>{
    const found=[],filter=compact(req.filter,250).toLowerCase();
    const view=req.view||'full',short=view==='compact',limit=short?12:75;
    const base={title:compact(document.title,180),url:req.sharedOrigin||location.origin+location.pathname.slice(0,600)};
    const offset=Math.max(0,Math.min(50000,req.offset|0));
    if(view==='headings'){
      const data=[];let passed=0;
      for(const e of document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')){
        if(!shown(e))continue;
        const text=compact(e.innerText||e.getAttribute('aria-label'),220);
        if(!text||filter&&!text.toLowerCase().includes(filter)||passed++<offset)continue;
        data.push(text);if(data.length>30)break;
      }
      return {...base,headings:data.slice(0,30),more:data.length>30?offset+30:null};
    }
    const readText=()=>{
      const raw=document.body?.innerText||'';
      if(!filter)return raw.replace(/[ \t]+/g,' ').replace(/\n{2,}/g,'\n').trim();
      return raw.split(/\n+/).filter(line=>line.toLowerCase().includes(filter)).map(line=>compact(line,2000)).join('\n');
    };
    if(view==='text'){
      const value=readText(),size=3500;
      return {...base,text:value.slice(offset,offset+size),more:value.length>offset+size?offset+size:null};
    }
    const resolving=req.mode==='resolve',wanted=new Map();
    if(resolving)for(const step of req.steps){
      const key=compact(step.label).toLowerCase();
      if(!key||wanted.has(key))throw Error('Provide distinct field labels.');
      wanted.set(key,null);
    }
    let seen=0;
    function walk(root) {
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
      for(let e=walker.nextNode();e&&(resolving||found.length<=limit);e=walker.nextNode()){
        if(e.shadowRoot)walk(e.shadowRoot);
        if(!e.matches('a[href],button,input,textarea,select,summary,[role=button],[role=link],[role=checkbox],[role=combobox],[role=textbox],[contenteditable=true],[contenteditable=""],[contenteditable=plaintext-only]')||!shown(e))continue;
        const name=label(e),key=name.toLowerCase();
        if(resolving&&!wanted.has(key)||filter&&!key.includes(filter))continue;
        if(resolving&&wanted.get(key))throw Error('Ambiguous label. Use a fresh control reference.');
        if(sensitive(e,name)||seen++<offset)continue;
        const sig=signature(e,name);
        let ref=S.ids.get(e);
        const old=S.refs.get(ref);
        if(old&&(old.sig!==sig||old.url!==location.href)){S.refs.delete(ref);ref=null}
        if(!ref||!old){ref=S.prefix+'-'+(++S.n); S.ids.set(e,ref)}
        S.refs.set(ref,{node:new WeakRef(e),sig,url:location.href});
        if(resolving){wanted.set(key,ref);continue}
        const r={ref,role:kind(e),name};
        if(e.matches(':disabled,[aria-disabled=true],[readonly]'))r.disabled=true;
        if(e.href&&/^https?:/i.test(e.href)){
          try{const u=new URL(e.href);r.to=u.origin+u.pathname.slice(0,190)}catch{}
        }
        if(e.type==='checkbox'||e.type==='radio')r.checked=e.checked;
        if(e.localName==='select')r.options=Array.from(e.options).slice(0,40).map(o=>compact(o.text,80));
        found.push(r);
      }
    }
    if(S.refs.size>4000)S.refs.clear();
    if(document.body)walk(document.body);
    if(resolving)return req.steps.map(s=>{
      const ref=wanted.get(compact(s.label).toLowerCase());
      if(!ref)throw Error('A unique, available label was not found. Read controls and check the page.');
      return {op:s.op,ref,value:s.value};
    });
    const controls=found.slice(0,limit);
    const out={...base,controls,more:found.length>limit?offset+limit:null,frames:document.querySelectorAll('iframe').length};
    if(view==='controls')return out;
    const all=readText(),cap=short?650:5500;
    out.text=all.slice(0,cap);
    if(all.length>cap)out.textTruncated=true;
    if(!filter&&!offset&&!short){
      if(req.diff&&S.last&&S.last.url===out.url){
        const before=new Map(S.last.controls.map(c=>[c.ref,JSON.stringify(c)]));
        const prev=new Set(S.last.text.split('\n')),current=new Set(out.text.split('\n'));
        const change={...out,controls:controls.filter(c=>before.get(c.ref)!==JSON.stringify(c)),removed:[...before.keys()].filter(k=>!controls.some(c=>c.ref===k)),text:[...current].filter(l=>!prev.has(l)).join('\n'),diff:true};
        change.textChanged=S.last.text!==out.text;
        change.removedLines=[...prev].filter(l=>!current.has(l)).length;
        S.last=out;return change;
      }
      S.last=out;
    }
    return out;
  };
  if(req.mode==='resolve'){try{return scan()}catch(e){return {error:e.message}}}
  if(req.mode==='read')return scan();
  if(req.mode==='verify'){
    const needle=req.text.toLowerCase();
    const check=()=>({matched:(document.body?.innerText||'').toLowerCase().includes(needle),title:compact(document.title)});
    const initial=check();
    if(initial.matched||!req.waitMs)return initial;
    // Wake when the result appears. Bound observation so the host can check
    // cancellation and page identity between waits.
    return new Promise(resolve=>{
      let tick;
      const done=r=>{observer.disconnect();clearTimeout(timer);clearTimeout(tick);resolve(r)};
      const observer=new MutationObserver(()=>{
        if(tick)return;
        tick=setTimeout(()=>{tick=null;const r=check();if(r.matched)done(r)},20);
      });
      const timer=setTimeout(()=>done(check()),req.waitMs);
      observer.observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
    });
  }
  if(req.mode==='plan'){try{return req.actions.map(a=>{
    if(a.op==='scroll')return 'Scroll '+a.value;
    const e=get(a.ref);return a.op+' · '+kind(e)+' “'+label(e)+'”'+(a.value!==undefined?' → '+JSON.stringify(a.value).replace(/[\u202a-\u202e\u2066-\u2069]/g,'�'):'');
  })}catch(e){return {error:e.message}}}
  const done=[];
  try{
    for(const a of req.actions){
      if(a.op==='scroll'){
        if(['bottom','top'].includes(a.value))scrollTo({top:a.value==='top'?0:document.documentElement.scrollHeight,behavior:'instant'});
        else scrollBy({top:innerHeight*0.82*(a.value==='up'?-1:1),behavior:'instant'});
        done.push({op:a.op,y:scrollY});continue;
      }
      const e=get(a.ref);e.scrollIntoView({block:'nearest',behavior:'instant'});
      if(a.op==='activate'){e.click()}
      else if(a.op==='enter'){
        if(!e.form)throw Error('No associated form. Use an explicit button.');
        e.form.requestSubmit();
      }else if(a.op==='toggle'){
        if(!['checkbox','radio'].includes(e.type))throw Error('Expected checkbox or radio.');
        if(e.checked!==(a.value==='true'))e.click();
        if(e.checked!==(a.value==='true'))throw Error('Toggle did not change.');
      }else if(a.op==='fill'&&e.isContentEditable&&e.hasAttribute('contenteditable')){
        // Only replace plain content. Rich editors and nested widgets can have
        // their own document model and require direct interaction.
        const plain=()=>!Array.from(e.children).some(c=>c.localName!=='br');
        if(!plain())throw Error('This editor contains formatted content. Please edit it yourself.');
        e.focus({preventScroll:true});
        const options={bubbles:true,composed:true,inputType:'insertReplacementText',data:a.value};
        if(!e.dispatchEvent(new InputEvent('beforeinput',{...options,cancelable:true})))throw Error('The editor canceled the change.');
        if(get(a.ref)!==e||!e.isContentEditable||!plain())throw Error('The editor changed. Read again.');
        e.textContent=a.value;
        e.dispatchEvent(new InputEvent('input',options));
        if(!e.isConnected||e.textContent!==a.value)throw Error('Value rejected by editor.');
      }else{
        let val=a.value;
        if(a.op==='choose'){
          if(e.localName!=='select')throw Error('Expected a list.');
          const o=Array.from(e.options).find(o=>!o.disabled&&(o.text.trim()===val||o.value===val));
          if(!o)throw Error('Option unavailable.');val=o.value;
        }else if(!e.matches('textarea,input:is([type=text],[type=search],[type=email],[type=number],[type=tel],[type=url],[type=date],[type=time],:not([type]))'))throw Error('Expected an editable text field.');
        if(e.maxLength>=0&&val.length>e.maxLength)throw Error('Value is too long for this control.');
        e.focus({preventScroll:true});
        const proto=({input:HTMLInputElement,select:HTMLSelectElement,textarea:HTMLTextAreaElement})[e.localName].prototype;
        Object.getOwnPropertyDescriptor(proto,'value').set.call(e,val);
        e.dispatchEvent(new Event('input',{bubbles:true,composed:true}));
        e.dispatchEvent(new Event('change',{bubbles:true}));
        if(e.value!==val)throw Error('Value rejected by page.');
      }
      done.push({op:a.op,ref:a.ref});
    }
    return {applied:done};
  }catch(e){return {applied:done,stopped:String(e.message).slice(0,260),note:'Read again. Do not repeat successful actions.'}}
};
