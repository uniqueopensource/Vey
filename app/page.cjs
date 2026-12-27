// This function is serialized into an isolated JavaScript world. Do not add closures.
module.exports=function page(req) {
  const compact=(s,n=140)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,n);
  const shown=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&!!e.getClientRects().length&&!e.closest('[hidden],[inert],[aria-hidden=true]');
  const S=globalThis.__vey||(globalThis.__vey={prefix:Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>v.toString(16).padStart(2,'0')).join(''),n:0,refs:new Map(),ids:new WeakMap(),last:null});
  const label=e=>compact(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(/\s+/).map(x=>e.getRootNode().getElementById(x)?.textContent).join(' ')||
    e.labels?.[0]?.innerText||e.placeholder||e.alt||e.title||(e.localName==='input'&&['submit','button'].includes(e.type)?e.value:'')||e.innerText||e.name||'');
  const sensitive=e=>e.matches('input[type=password],input[type=file],input[type=hidden]')||/pass(word|code)|cred(entia)?l|secret|card.?number|security.?code|credit.?card|otp\b|one.?time|verification.?code|cc-|cvc|cvv|token\b|pin\b|bank.account|ssn\b|private.?key|api.?key/i.test([e.autocomplete,e.name,e.id,label(e)].join(' '));
  const kind=e=>e.getAttribute('role')||({a:'link',button:'button',textarea:'textbox',select:'select',input:e.type||'text'}[e.localName]||(e.isContentEditable?'textbox':e.localName));
  const signature=e=>JSON.stringify([label(e),kind(e),e.getAttribute('href'),e.form?.action,e.getAttribute('formaction')]);
  const get=ref=>{
    const r=S.refs.get(ref),e=r?.node.deref();
    if(!e?.isConnected||!shown(e)||r.sig!==signature(e)||r.url!==location.href)throw Error('Page changed. Read again before using '+ref);
    if(sensitive(e)||e.matches(':disabled,[aria-disabled=true],[readonly]'))throw Error('Unavailable or protected control.');
    return e;
  };
  const scan=()=>{
    const found=[],filter=compact(req.filter).toLowerCase();
    function walk(root) {
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
      for(let e=walker.nextNode();e&&found.length<700;e=walker.nextNode()){
        if(e.shadowRoot)walk(e.shadowRoot);
        if(!e.matches('a[href],button,input,textarea,select,summary,[role=button],[role=link],[role=checkbox],[role=combobox],[role=textbox],[contenteditable=true]')||!shown(e)||sensitive(e))continue;
        let ref=S.ids.get(e);
        const old=S.refs.get(ref);
        if(old&&(old.sig!==signature(e)||old.url!==location.href)){S.refs.delete(ref);ref=null}
        if(!ref){ref=S.prefix+'-'+(++S.n); S.ids.set(e,ref)}
        const r={ref,role:kind(e),name:label(e)};
        if(filter&&!r.name.toLowerCase().includes(filter))continue;
        if(e.matches(':disabled,[aria-disabled=true],[readonly]'))r.disabled=true;
        if(e.href&&/^https?:/i.test(e.href)){
          try{const u=new URL(e.href);r.to=u.origin+u.pathname.slice(0,190)}catch{}
        }
        if(e.type==='checkbox'||e.type==='radio')r.checked=e.checked;
        if(e.localName==='select')r.options=Array.from(e.options).slice(0,40).map(o=>compact(o.text,80));
        S.refs.set(ref,{node:new WeakRef(e),sig:signature(e),url:location.href});
        found.push(r);
      }
    }
    if(S.refs.size>4000)S.refs.clear();
    if(document.body)walk(document.body);
    const raw=(document.body?.innerText||'').split(/\n+/).map(t=>compact(t,1000)).filter(Boolean);
    const lines=filter?raw.filter(t=>t.toLowerCase().includes(filter)):raw;
    const offset=Math.max(0,req.offset|0);
    const controls=found.slice(offset,offset+75);
    const out={title:compact(document.title,180),url:location.origin+location.pathname.slice(0,600),controls,
      text:lines.join('\n').slice(0,5500),more:found.length>offset+75?offset+75:null,frames:document.querySelectorAll('iframe').length};
    if(!filter&&!offset){
      if(req.diff&&S.last){
        const before=new Map(S.last.controls.map(c=>[c.ref,JSON.stringify(c)]));
        const prev=new Set(S.last.text.split('\n'));
        const change={...out,controls:controls.filter(c=>before.get(c.ref)!==JSON.stringify(c)),removed:[...before.keys()].filter(k=>!controls.some(c=>c.ref===k)),text:lines.filter(l=>!prev.has(l)).join('\n').slice(0,4200),diff:true};
        S.last=out;return change;
      }
      S.last=out;
    }
    return out;
  };
  if(req.mode==='read')return scan();
  if(req.mode==='verify'){
    const t=(document.body?.innerText||'').toLowerCase();
    return {matched:t.includes(req.text.toLowerCase()),title:compact(document.title)};
  }
  if(req.mode==='plan'){try{return req.actions.map(a=>{
    if(a.op==='scroll')return 'Scroll '+a.value;
    const e=get(a.ref);return a.op+' · '+kind(e)+' “'+label(e)+'”'+(a.value!==undefined?' → '+compact(a.value,180):'');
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
