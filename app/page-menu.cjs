'use strict';
const {Menu,clipboard}=require('electron');
const {url,cut}=require('./policy.cjs');
const divider=()=>({type:'separator'});
async function readView(b,t,source,prefs){
  const w=t?.view?.webContents;
  if(!w||t.editor||t.owner!=='personal'||!url(w.getURL()))throw Error('Open a personal web page first.');
  const key=t.rev;
  const code=source?'document.documentElement.outerHTML.slice(0,3000000)':'(document.querySelector("article,main,[role=main]")||document.body).innerText.slice(0,1000000)';
  const text=await w.executeJavaScriptInIsolatedWorld(104,[{code}]);
  if(!b.live||b.current!==t||t.rev!==key)return;
  return require('./editor.cjs').open(b,null,prefs,{kind:source?'source':'reader',name:(source?'Source · ':'Read · ')+t.title,text,
    label:source?'Current HTML snapshot · '+new URL(t.url).origin:new URL(t.url).origin});
}
function inspect(b,t,x,y){
  if(!t||t.editor||t.owner!=='personal'||t!==b.current||!t.view)return;
  const w=t.view.webContents;
  if(w.isDestroyed()||!url(w.getURL()))return;
  if(t.grant)b.revoke(t);
  if(Number.isFinite(x)&&Number.isFinite(y)){w.inspectElement(x,y);return}
  if(w.isDevToolsOpened())w.closeDevTools();
  else w.openDevTools({mode:'right'});
}
function template(b,t,p,prefs){
  const items=[],personal=t?.owner==='personal',editable=p.isEditable,w=t?t.view.webContents:b.window.webContents;
  const flags=p.editFlags||{},secret=p.inputFieldType==='password';
  const selected=secret?'':cut(p.selectionText,2200);
  const valid=()=>b.live&&!w.isDestroyed()&&(!t||t===b.current&&t.view?.webContents===w);
  const add=(label,click,accelerator,enabled=true)=>items.push({label,enabled,accelerator,click:()=>{if(valid())Promise.resolve().then(click).catch(e=>b.event('toast',e.message))}});
  const edit=(label,method,key,flag)=>add(label,()=>w[method](),key,flags[flag]!==false);
  const draft=kind=>b.event('draft',{kind,text:selected});
  if(url(p.linkURL)){
    add('Open link in new tab',()=>b.add(p.linkURL,'personal',false));
    add('Copy link address',()=>clipboard.writeText(p.linkURL));items.push(divider());
  }
  if(p.mediaType==='image'&&t){
    add('Copy image',()=>w.copyImageAt(p.x,p.y));
    if(url(p.srcURL))add('Open image in new tab',()=>b.add(p.srcURL));
    items.push(divider());
  }
  if(editable){
    items.push({label:'Emoji',submenu:['👍','🙂','😊','❤️','👏','✅','✨','🎉','🙏','👋','🚀','💡'].map(label=>({label,click:()=>{if(valid())w.insertText(label)}}))});
    if(!secret&&!b.private&&personal)add('Help me write',()=>draft('write'));
    items.push(divider());
    edit('Undo','undo','Ctrl+Z','canUndo');edit('Redo','redo','Ctrl+Shift+Z','canRedo');items.push(divider());
    edit('Cut','cut','Ctrl+X','canCut');edit('Copy','copy','Ctrl+C','canCopy');
    edit('Paste','paste','Ctrl+V','canPaste');edit('Paste as plain text','pasteAndMatchStyle','Ctrl+Shift+V','canPaste');
    edit('Select all','selectAll','Ctrl+A','canSelectAll');
  }else if(selected){
    edit('Copy','copy','Ctrl+C','canCopy');
    add('Search selection',()=>b.command('visit',{query:true,text:selected,fresh:true}));
  }else if(t){
    add('Back',()=>b.nav(t,'back'),'Alt+Left',!!t.back);add('Forward',()=>b.nav(t,'forward'),'Alt+Right',!!t.forward);
    add('Reload',()=>b.nav(t,'reload'),'Ctrl+R');add('Print…',()=>w.print(),'Ctrl+P');
  }
  if(personal)add('Open in reading mode',()=>readView(b,t,false,prefs),'Alt+Shift+R');
  if(editable&&!secret){
    const ses=w.session;
    const submenu=[{label:'Check spelling',type:'checkbox',checked:ses.isSpellCheckerEnabled(),click:item=>ses.setSpellCheckerEnabled(item.checked)}];
    for(const value of (p.dictionarySuggestions||[]).slice(0,6))submenu.push({label:value,click:()=>{if(valid())w.replaceMisspelling(value)}});
    if(p.misspelledWord&&!b.private)submenu.push({label:'Add to dictionary',click:()=>ses.addWordToSpellCheckerDictionary(p.misspelledWord)});
    items.push(divider(),{label:'Spell check',submenu});
    items.push({label:'Writing direction',submenu:['Default','Left to right','Right to left'].map((label,i)=>({label,click:()=>{
      if(valid())w.executeJavaScriptInIsolatedWorld(104,[{code:'document.activeElement.dir="'+['auto','ltr','rtl'][i]+'"'}]).catch(()=>{});
    }}))});
  }
  if(personal&&!b.private&&!secret){items.push(divider());add('Ask ChatGPT',()=>draft('chatgpt'))}
  if(personal){
    items.push(divider());add('View page source',()=>readView(b,t,true,prefs),'Ctrl+U');
    add('Inspect',()=>inspect(b,t,p.x,p.y),'Ctrl+Shift+I');
  }
  return items;
}
function show(b,t,p,prefs){
  const items=template(b,t,p,prefs);
  if(items.length)Menu.buildFromTemplate(items).popup({window:b.window});
}
module.exports={template,show,readView,inspect};
