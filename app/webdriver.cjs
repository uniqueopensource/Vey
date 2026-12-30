'use strict';
// A small W3C WebDriver endpoint for functional tests on one chosen origin.
// No debug port, arbitrary script execution, local files or user profile access.
const http=require('node:http'),crypto=require('node:crypto');
const {BrowserWindow,session}=require('electron');
const {url}=require('./policy.cjs');
const token=()=>crypto.randomBytes(24).toString('hex');
function originOf(input){
  const u=url(input);
  if(!u||u.pathname!=='/'||u.search||u.hash||u.protocol!=='https:'&&!['127.0.0.1','localhost','[::1]'].includes(u.hostname))throw Error('Enter a single HTTPS site origin or a local test server, including the port.');
  return u.origin;
}
function browserOperation(cmd,arg){
  const state=globalThis.uTests??={nodes:new Map(),next:0};
  const fail=(error,message)=>({error,message});
  const key='element-6066-11e4-a52e-4f735466cecf';
  if(cmd==='find'){
    let matches=[];
    try{
      if(arg.using==='css selector')matches=Array.from(document.querySelectorAll(arg.value));
      else if(arg.using==='xpath'){
        const result=document.evaluate(arg.value,document,null,XPathResult.ORDERED_NODE_SNAPSHOT_TYPE,null);
        for(let i=0;i<Math.min(result.snapshotLength,500);i++)matches.push(result.snapshotItem(i));
      }else if(arg.using==='tag name')matches=Array.from(document.getElementsByTagName(arg.value));
      else if(['link text','partial link text'].includes(arg.using))matches=Array.from(document.links).filter(n=>arg.using==='link text'?n.innerText===arg.value:n.innerText.includes(arg.value));
      else throw Error();
    }catch{return fail('invalid selector','Use CSS, XPath, tag name or link text.')}
    const found=matches.filter(n=>n instanceof Element).slice(0,arg.many?500:1).map(n=>{
      const id=crypto.randomUUID();state.nodes.set(id,new WeakRef(n));
      if(state.nodes.size>5000)state.nodes.delete(state.nodes.keys().next().value);
      return {[key]:id};
    });
    if(!arg.many&&!found.length)return fail('no such element','No element matches.');
    return {value:arg.many?found:found[0]};
  }
  const n=state.nodes.get(arg.id)?.deref();
  if(!n||!n.isConnected)return fail('stale element reference','Locate the element again.');
  if(cmd==='name')return {value:n.localName};
  if(cmd==='enabled')return {value:!n.disabled};
  if(cmd==='selected')return {value:!!(n.selected||n.checked)};
  if(cmd==='displayed')return {value:n.checkVisibility({visibilityProperty:true,opacityProperty:true})&&!!n.getClientRects().length};
  if(cmd==='rect'){const {x,y,width,height}=n.getBoundingClientRect();return {value:{x,y,width,height}}}
  if(n.matches('input[type=password],input[type=file],input[autocomplete^="cc-"],input[autocomplete="one-time-code"]'))return fail('element not interactable','Handle private fields manually.');
  if(cmd==='text')return {value:(n.innerText||'').slice(0,120000)};
  if(cmd==='attribute')return {value:n.getAttribute(arg.name)};
  if(cmd==='property'&&['value','checked','disabled','selected','innerText','textContent','id','name','className'].includes(arg.name))return {value:n[arg.name]??null};
  if(n.disabled||!n.getClientRects().length)return fail('element not interactable','Element hidden or disabled.');
  n.scrollIntoView({block:'center'});n.focus();
  if(cmd==='click'){n.click();return {value:null}}
  if(!n.matches('textarea,input:not([type]),input[type=text],input[type=search],input[type=url],input[type=email],input[type=number]')||n.readOnly)return fail('element not interactable','Select an editable text field.');
  if(cmd==='clear'){
    n.value='';n.dispatchEvent(new Event('input',{bubbles:true}));n.dispatchEvent(new Event('change',{bubbles:true}));return {value:null};
  }
  if(cmd==='value')return {value:null};
  return fail('unknown command','Operation unavailable.');
}
class Driver{
  constructor(browser,prefs){this.b=browser;this.prefs=prefs}
  async start(site){
    if(this.b.private||this.server)throw Error('Close the existing test session or use a normal profile.');
    this.origin=originOf(site);
    const route='/'+token();
    const s=this.server=http.createServer({requestTimeout:12000,headersTimeout:6000},async(req,res)=>{
      const answer=(status,value)=>{if(res.destroyed||res.headersSent)return;res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({value}))};
      const error=(name,msg,code=400)=>answer(code,{error:name,message:msg,stacktrace:''});
      if(s!==this.server||req.headers.host!=='127.0.0.1:'+s.address().port||req.headers.origin||req.headers['sec-fetch-site']||!req.url.startsWith(route+'/'))return error('invalid session id','Not authorized.',403);
      if(this.busy)return error('unknown error','Wait for the current WebDriver operation.',409);
      this.busy=true;
      try{
        let text='';req.setEncoding('utf8');
        for await(const c of req){text+=c;if(text.length>64000)throw Error('Request too long.')}
        if(s!==this.server)return;
        const args=text?JSON.parse(text):{};
        this.keep();const r=await this.command(req.method,req.url.slice(route.length),args);
        if(r.error)return error(r.error,r.message,/^no such|^stale|^unknown command/.test(r.error)?404:400);
        answer(200,r.value);
      }catch(err){error('unknown error',String(err.message).slice(0,180),500)}
      finally{this.busy=false}
    });
    s.maxConnections=8;
    await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(0,'127.0.0.1',resolve)}).catch(e=>{this.stop();throw e});
    if(this.server!==s)return;
    this.endpoint='http://127.0.0.1:'+s.address().port+route;
    this.keep();this.b.broadcast();
  }
  keep(){clearTimeout(this.timer);this.timer=setTimeout(()=>this.stop(),15*60000);this.timer.unref()}
  closeWindow(){
    const w=this.win;this.win=null;this.sessionId=null;
    if(w&&!w.isDestroyed())w.destroy();
  }
  stop(){
    const s=this.server;this.server=null;this.endpoint=null;this.origin=null;
    clearTimeout(this.timer);this.closeWindow();
    if(s){s.close();s.closeAllConnections()}
    this.b.broadcast();
  }
  open(){
    this.sessionId=token();
    const ses=session.fromPartition('u-tests-'+this.sessionId),origin=this.origin;
    ses.setPermissionRequestHandler((_,__,cb)=>cb(false));ses.setPermissionCheckHandler(()=>false);
    ses.on('will-download',e=>e.preventDefault());
    ses.webRequest.onBeforeRequest((d,cb)=>{
      const local=url(d.url)?.origin===origin;
      cb({cancel:!local&&d.url!=='about:blank'&&!(d.resourceType!=='mainFrame'&&/^(data:|blob:)/i.test(d.url))});
    });
    const win=this.win=new BrowserWindow({width:1040,height:720,title:'U Browser · Selenium · '+origin,webPreferences:{...this.prefs,session:ses}});
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-attach-webview',e=>e.preventDefault());
    win.on('page-title-updated',e=>e.preventDefault());
    win.once('closed',()=>{
      if(this.win===win){this.win=null;this.sessionId=null}
      ses.closeAllConnections().catch(()=>{});ses.clearData().catch(()=>{});
    });
  }
  async command(method,route,a){
    const fail=(error,message)=>({error,message});
    if(route==='/status'&&method==='GET')return {value:{ready:!this.win,message:'U Browser local tests'}};
    if(route==='/session'&&method==='POST'){
      if(this.win)return fail('session not created','Another test is running.');
      this.open();
      return {value:{sessionId:this.sessionId,capabilities:{browserName:'u-browser',browserVersion:require('./package.json').version,platformName:'windows',acceptInsecureCerts:false}}};
    }
    const path='/session/'+this.sessionId;
    if(!this.win||!(route===path||route.startsWith(path+'/')))return fail('invalid session id','Start a test session.');
    const wc=this.win.webContents,cmd=route.slice(path.length),post=method==='POST';
    if(method==='DELETE'&&!cmd){this.closeWindow();return {value:null}}
    if(method==='GET'&&cmd==='/url')return {value:wc.getURL()};
    if(method==='GET'&&cmd==='/title')return {value:wc.getTitle()};
    if(post&&cmd==='/url'){
      if(url(a.url)?.origin!==this.origin)return fail('invalid argument','Outside the test origin.');
      await wc.loadURL(a.url);return {value:null};
    }
    if(url(wc.getURL())?.origin!==this.origin)return fail('no such window','Load a page from the selected origin first.');
    if(post&&cmd==='/refresh'){await wc.loadURL(wc.getURL());return {value:null}}
    if(method==='GET'&&cmd==='/source')return {value:await wc.executeJavaScriptInIsolatedWorld(108,[{code:'document.documentElement.outerHTML.slice(0,2000000)'}])};
    if(method==='GET'&&cmd==='/screenshot')return {value:(await wc.capturePage()).toPNG().toString('base64')};
    const exec=(action,arg)=>wc.executeJavaScriptInIsolatedWorld(108,[{code:'('+browserOperation.toString()+')('+JSON.stringify(action)+','+JSON.stringify(arg)+')'}]);
    if(post&&['/element','/elements'].includes(cmd)&&typeof a.value==='string')return exec('find',{using:a.using,value:a.value,many:cmd.endsWith('s')});
    const match=/^\/element\/([0-9a-f-]{36})\/(name|rect|enabled|selected|displayed|text|click|clear|value|attribute|property)(?:\/([^/]+))?$/.exec(cmd);
    if(match&&method===(['value','clear','click'].includes(match[2])?'POST':'GET')){
      const r=await exec(match[2],{id:match[1],name:match[3]});
      if(!r.error&&match[2]==='value'){
        const text=String(a.text??'');
        if(/[\ue000-\uf8ff]/.test(text.replace(/[\ue006\ue007]$/,'')))return fail('invalid argument','Use text and optional Enter.');
        if(url(wc.getURL())?.origin!==this.origin)return fail('no such window','Test origin changed.');
        const insert=text.replace(/[\ue006\ue007]$/,'');
        if(insert)await wc.insertText(insert);
        if(insert!==text)for(const type of ['keyDown','char','keyUp'])wc.sendInputEvent({type,keyCode:'Enter'});
      }
      return r;
    }
    return fail('unknown command','This WebDriver command is not supported in U Browser.');
  }
}
module.exports={Driver,originOf};
