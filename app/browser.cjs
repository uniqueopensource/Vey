'use strict';
const {BrowserWindow,WebContentsView,Menu,session,dialog,clipboard,shell,app}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const {protocol}=require('electron');
// Only the trusted UI session serves the bundled, immutable application assets.
protocol.registerSchemesAsPrivileged([{scheme:'vey',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true}}]);
const {cut,url,siteName,id,brief,address,search,agentURL,validateOps}=require('./policy.cjs');
const model=require('./model.cjs'),page=require('./page.cjs'),makeBridge=require('./bridge.cjs');
const parallel=require('./parallel.cjs');
const Compiler=require('./embedded.cjs');
const {Codex,release}=require('./codex.cjs');
const {Library}=require('./models.cjs'),{LocalEngine}=require('./local.cjs');
const vpn=require('./vpn.cjs');
const pageMenu=require('./page-menu.cjs');
const {primary}=require('./profiles.cjs');
const {groupTabs,groupsFor,validGroup}=require('./groups.cjs');
const chats=require('./portals.cjs'),Dock=require('./dock.cjs');
const UI='vey://shell/index.html';
const assets=new Map(Object.entries({
  '/editor.html':'text/html; charset=utf-8','/editor.css':'text/css','/editor.js':'text/javascript','/formats.js':'text/javascript','/pdf.js':'text/javascript',
  '/index.html':'text/html; charset=utf-8','/shell.js':'text/javascript; charset=utf-8',
  '/panels.js':'text/javascript; charset=utf-8','/art.js':'text/javascript; charset=utf-8','/style.css':'text/css; charset=utf-8',
  '/assets/icons.js':'text/javascript; charset=utf-8','/assets/inter.woff2':'font/woff2','/assets/mark.svg':'image/svg+xml'
}));
async function serveUI(request){
  const u=new URL(request.url);
  const vendor=/^\/vendor\/(?:ocr(?:-core|-worker)?\.js|eng\.traineddata\.gz|pdf\.mjs|worker\.mjs|zip\.js|pdf-lib\.js|(?:standard_fonts|cmaps|wasm)\/[a-z0-9_-]+\.[a-z0-9]+)$/i.test(u.pathname);
  const type=vendor?(/\.m?js$/.test(u.pathname)?'text/javascript':u.pathname.endsWith('.wasm')?'application/wasm':'application/octet-stream'):assets.get(u.pathname);
  if(request.method!=='GET'||u.protocol!=='vey:'||u.host!=='shell'||u.username||u.password||u.search||!type)return new Response(null,{status:404});
  const bytes=await fs.promises.readFile(path.join(__dirname,'ui',u.pathname.slice(1))).catch(()=>null);
  if(!bytes)return new Response(null,{status:404});
  return new Response(bytes,{headers:{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}});
}
const prefs=Object.freeze({sandbox:true,contextIsolation:true,nodeIntegration:false,nodeIntegrationInSubFrames:false,webviewTag:false,webSecurity:true,allowRunningInsecureContent:false,navigateOnDragDrop:false,spellcheck:true,devTools:false});
const HOME=[
  ['Google','https://www.google.com/'],['YouTube','https://www.youtube.com/'],['Gmail','https://mail.google.com/'],['Drive','https://drive.google.com/'],['GitHub','https://github.com/']
].map(([title,url])=>({title,url}));
const defaults=()=>({saved:[],history:[],bookmarks:[],downloads:[],shortcuts:HOME.slice(),settings:{engine:'google',theme:'light',wall:'mist',remember:false,history:true,connector:false},session:[]});
function readStore(file){
  const d=defaults();
  try{
    const src=JSON.parse(fs.readFileSync(file,'utf8'));
    for(const k of ['history','bookmarks','shortcuts','session','downloads'])if(Array.isArray(src[k]))d[k]=src[k].filter(x=>url(x?.url));
    if(Array.isArray(src.saved))d.saved=src.saved.filter(x=>typeof x?.text==='string'&&/^[a-f0-9]{18}$/.test(x.id)).slice(0,30);
    Object.assign(d.settings,src.settings);
  }catch{}
  return d;
}
function plainURL(s){const u=url(s);if(!u)return '';u.hash='';return u.href}
function downloadUrl(s){return brief(s)||'https://download.invalid/'}
const methods=['vey_write_many','vey_scan','vey_tabs','vey_steps','vey_run','vey_read_many','vey_open','vey_search','vey_read','vey_act','vey_verify','vey_history','vey_close'];
class Vey{
  constructor(dir,{profile=primary,manager,engine}={}){
    this.driver=new (require('./webdriver.cjs').Driver)(this,prefs);
    this.profile=profile;this.manager=manager;this.private=!!profile.private;
    this.canConnect=profile.id==='default';this.hooks=[];
    this.partition=name=>this.private?profile.id+'-'+name.replace('persist:',''):this.canConnect?name:name+'-'+profile.id;
    this.library=this.private?null:new Library(path.join(dir,'models'),()=>this.throttle());
    this.local=new LocalEngine(path.join(path.dirname(process.execPath),'llama','llama-server.exe'),this.library);
    this.dir=dir;this.store=path.join(dir,'state.json');this.data=this.private?defaults():readStore(this.store);
    if(this.private)Object.assign(this.data.settings,{engine:engine||'google',theme:'dark',history:false,wall:'ink'});
    if(!this.canConnect)this.data.settings.connector=false;
    this.tabs=[];this.closed=[];this.chosen='';this.top=88;this.side=0;this.modal=false;this.exiting=false;
    this.files=new Map();this.activity=[];this.provider=null;this.runController=null;this.epoch=0;this.busy=new Set();this.notices=[];
    this.codex=new Codex(path.join(dir,'u-codex'),state=>{
      if(state==='off'&&this.provider?.provider==='codex'){this.provider=null;this.stop()}
      this.broadcast();
    });
    this.conn=this.canConnect?makeBridge(dir,(n,a)=>this.tool(n,a,'mcp')):{active:false,stop(){},start(){throw Error('Use the Personal window for desktop connections.')}};
    this.mcpPath=(!app.isPackaged&&process.env.VEY_MCP)||path.join(app.isPackaged?path.dirname(process.execPath):path.resolve(__dirname,'../../build'),process.platform==='win32'?'vey-mcp.exe':'vey-mcp');
    this.conn.stop();
    for(const item of this.data.downloads)if(['starting','progressing','paused'].includes(item.state))item.state='interrupted';
  }
  get current(){return this.tabs.find(t=>t.id===this.chosen)}
  get live(){return this.window&&!this.window.isDestroyed()&&!this.window.webContents.isDestroyed()}
  async start(){
    if(!session.defaultSession.protocol.isProtocolHandled('vey'))session.defaultSession.protocol.handle('vey',serveUI);
    this.partitions={personal:session.fromPartition(this.partition('persist:vey-web')),mcp:session.fromPartition(this.partition('vey-connected')),assistant:session.fromPartition(this.partition('vey-assistant'))};
    for(const [type,ses] of Object.entries(this.partitions))this.configure(ses,type);
    this.window=new BrowserWindow({show:false,title:'U Browser',width:1430,height:924,minWidth:850,minHeight:590,frame:false,backgroundColor:'#f4f5f8',autoHideMenuBar:true,
      webPreferences:{...prefs,preload:path.join(__dirname,'preload.cjs')}});
    this.dock=new Dock(this,prefs);
    const win=this.window,wc=win.webContents;
    wc.setWindowOpenHandler(()=>({action:'deny'}));
    wc.on('context-menu',(_,p)=>{if(p.isEditable||p.selectionText)pageMenu.show(this,null,p,prefs)});
    wc.on('will-navigate',e=>e.preventDefault());
    wc.on('will-attach-webview',e=>e.preventDefault());
    wc.on('before-input-event',(e,key)=>this.keyboard(e,key));
    wc.on('render-process-gone',()=>{if(this.live&&!this.exiting){this.stop();this.dock.close();wc.reload()}});
    wc.on('did-finish-load',()=>{this.broadcast();this.event('focusAddress')});
    win.on('resize',()=>this.layout());
    for(const evt of ['maximize','unmaximize','enter-full-screen','leave-full-screen'])win.on(evt,()=>{this.layout();this.broadcast()});
    win.on('close',e=>{
      if(this.exiting)return;
      if(this.tabs.some(t=>t.dirty)&&!this.discard()) {e.preventDefault();return}
      if(this.files.size&&dialog.showMessageBoxSync(win,{type:'warning',buttons:['Keep downloading','Exit U Browser'],cancelId:0,defaultId:0,message:'Close U Browser and cancel downloads?'})===0){e.preventDefault();return}
      this.shutdown();
    });
    const prev=this.data.settings.remember?this.data.session.slice(0,12):[];
    const groups=new Map();
    if(prev.length)prev.forEach((x,i)=>{
      const t=this.add(x.url,'personal',i===0),g=validGroup(x.group);
      if(g){if(!groups.has(g.id))groups.set(g.id,g);t.group=groups.get(g.id)}
    });
    else this.add();
    if(this.data.settings.connector)try{await this.conn.start()}catch{this.data.settings.connector=false;this.notices.push('Could not start the local connector.')}
    await win.loadURL(UI);win.show();this.layout();
    for(const text of this.notices)this.event('toast',text);
  }
  isShell(e){return this.live&&e.sender===this.window.webContents&&e.senderFrame===this.window.webContents.mainFrame&&e.senderFrame.url===UI}
  save(){
    if(this.exiting||this.private)return;
    clearTimeout(this.timer);this.timer=setTimeout(()=>this.persist(),220);
  }
  persist(){
    if(this.private)return;
    this.data.session=this.data.settings.remember?this.tabs.filter(t=>t.owner==='personal'&&url(t.url)).map(t=>({url:t.url,group:t.group})).slice(0,12):[];
    try{
      fs.writeFileSync(this.store+'.tmp',JSON.stringify(this.data),{mode:0o600});
      fs.renameSync(this.store+'.tmp',this.store);
    }catch{this.event('toast','Could not save changes. Check available disk space.')}
  }
  shutdown(){
    this.exiting=true;this.driver.stop();this.compiler?.close();this.dock?.dispose();this.library?.pause();this.local.reset();this.codex.close();this.epoch++;this.runController?.abort();this.conn.stop();
    clearTimeout(this.timer);this.persist();
    for(const t of this.tabs)this.release(t);
    for(const item of this.files.values())try{item.cancel()}catch{}
    for(const [ses,fn] of this.hooks)ses.removeListener('will-download',fn);
    for(const ses of Object.values(this.partitions||{})){
      if(!ses.isPersistent()){ses.closeAllConnections().catch(()=>{});ses.clearData().catch(()=>{})}
      ses.setPermissionRequestHandler(null);ses.setPermissionCheckHandler(null);ses.setDevicePermissionHandler(null);ses.webRequest.onBeforeRequest(null);
    }
  }
  configure(ses,type){
    const managed=type!=='personal';
    ses.setPermissionCheckHandler(()=>false);
    ses.setPermissionRequestHandler(async(wc,p,cb,details)=>{
      const t=this.tabs.find(t=>t.view?.webContents===wc);
      if(managed||!t||this.current!==t||!['fullscreen','media','geolocation','notifications','clipboard-read'].includes(p))return cb(false);
      const origin=url(details.requestingUrl||wc.getURL())?.origin;
      if(!origin||!origin.startsWith('https://')||origin!==url(wc.getURL())?.origin||details.isMainFrame===false)return cb(false);
      if(p==='fullscreen')return cb(true);
      const ok=await this.confirm('Site permission',origin+' wants access to '+(p==='media'?'your camera or microphone':p)+'.','Allow once');
      cb(ok&&!wc.isDestroyed()&&url(wc.getURL())?.origin===origin);
    });
    ses.setDevicePermissionHandler(()=>false);
    const onDownload=(e,item,wc)=>{
      const tab=this.tabs.find(t=>t.view?.webContents===wc);
      if(!tab||!this.live){e.preventDefault();return}
      const filename=cut(path.basename(item.getFilename()),200);
      if(managed&&dialog.showMessageBoxSync(this.window,{message:'Allow an assistant download?',detail:siteName(tab.url)+'\n'+filename,buttons:['Cancel','Choose location'],defaultId:0,cancelId:0})!==1){e.preventDefault();return}
      const d={id:id(),url:downloadUrl(item.getURL()),title:filename,time:Date.now(),received:0,total:item.getTotalBytes(),state:'starting'};
      this.data.downloads.unshift(d);this.data.downloads.length=Math.min(150,this.data.downloads.length);
      this.files.set(d.id,item);this.broadcast();
      item.on('updated',(_,state)=>{d.state=item.isPaused()?'paused':state;d.received=item.getReceivedBytes();d.total=item.getTotalBytes();this.throttle()});
      item.once('done',(_,state)=>{d.state=state;d.path=item.getSavePath();this.files.delete(d.id);this.event('toast',state==='completed'?'Downloaded '+filename:'Download '+state);this.broadcast();this.save()});
    };
    ses.on('will-download',onDownload);this.hooks.push([ses,onDownload]);
    ses.webRequest.onBeforeRequest((d,cb)=>{
      const main=d.resourceType==='mainFrame';
      if(d.url.startsWith('devtools:')&&main)global.log('NAV',d.webContentsId,d.url.slice(0,85));
      // Chromium serves the inspector in a dedicated WebContents.
      if(!managed&&d.url.startsWith('devtools://devtools/')&&!this.tabs.some(tab=>tab.view?.webContents.id===d.webContentsId))return cb({});
      if(main&&d.url!=='about:blank'&&!(managed?agentURL(d.url):url(d.url)))return cb({cancel:true});
      if(managed&&/^https?:/i.test(d.url)&&!agentURL(d.url))return cb({cancel:true});
      cb({});
    });
  }
  event(type,value){
    if(this.live&&!this.exiting)this.window.webContents.send('update',{type,value});
  }
  log(text){this.activity.unshift({time:Date.now(),text:cut(text,200)});this.activity.splice(30);this.broadcast()}
  canUse(t,owner){
    if(t.owner===owner)return true;
    if(!t.grant||t.owner!=='personal'||t.grant.owner!==owner||!t.view||t.view.webContents.isDestroyed()||t.error)return false;
    return t.grant.origin===url(t.url)?.origin&&t.grant.origin===url(t.view.webContents.getURL())?.origin;
  }
  revoke(t){
    if(!t?.grant)return;
    t.grant=null;this.epoch++;this.runController?.abort();
    this.log('Stopped sharing '+siteName(t.url));
  }
  async grant(t,owner){
    if(!['mcp','assistant'].includes(owner)||!t||t.owner!=='personal'||t.loading||t.error||!t.view||!agentURL(t.url)||t.grant)throw Error('Select an unshared, loaded HTTPS tab first.');
    if(owner==='mcp'&&!this.conn.active)throw Error('Turn on the local connector first.');
    if(this.runController||this.reviewing||this.portalBusy)throw Error('Finish the current task first.');
    const target=t.url,origin=url(target).origin,rev=t.rev,epoch=this.epoch;
    if(t.view.webContents.getURL()!==target)throw Error('Wait for the page to finish loading.');
    const who=owner==='mcp'?'All local clients using the enabled MCP connector':'The in-browser assistant and the provider chosen for each task';
    if(!await this.confirm('Share this signed-in tab?',origin+'\n\n'+who+' can read visible content here and request edits using your current login. This includes personal information displayed on the page. Never share sign-in, banking or payment pages. Edits need review. Access continues on the same origin until stopped, the tab closes or you leave this site.','Share tab'))return;
    if(this.current!==t||!this.tabs.includes(t)||rev!==t.rev||epoch!==this.epoch||target!==t.url||t.view?.webContents.getURL()!==target||t.grant||this.runController||this.exiting)throw Error('Tab or access changed. Try again.');
    t.grant={owner,origin};
    this.log('Shared '+siteName(target)+' with '+(owner==='mcp'?'MCP':'Assistant'));
  }
  publicTab(t){return {id:t.id,editor:!!t.editor,dirty:!!t.dirty,group:t.group?.id,result:t.result,owner:t.owner,shared:t.grant?.owner,title:t.title,url:t.url,loading:t.loading,error:t.error,audio:t.audio,muted:t.muted,zoom:t.zoom,back:t.back,forward:t.forward}}
  state(){
    return {...this.data,testOrigin:this.driver.origin,profile:this.profile,profiles:this.private?[]:this.manager?.rows||[this.profile],canConnect:this.canConnect,library:this.library?.info(),groups:groupsFor(this.tabs),session:undefined,history:this.data.history.slice(0,200),tabs:this.tabs.map(t=>this.publicTab(t)),chosen:this.chosen,activity:this.activity,connector:this.conn.active,
      dock:this.dock?.info(),chats:chats.sites,codex:this.codex.state,mcpPath:this.mcpPath,provider:this.provider?{provider:this.provider.provider,model:this.provider.model,id:this.provider.id,tools:this.provider.tools}:null,
      scanning:!!this.scanning,running:!!this.runController,maximized:this.live&&this.window.isMaximized(),version:require('./package.json').version};
  }
  broadcast(){if(this.live&&!this.exiting)this.event('state',this.state())}
  throttle(){if(!this.queued)this.queued=setTimeout(()=>{this.queued=null;this.broadcast()},120)}
  layout(){
    if(!this.live)return;
    const [w,h]=this.window.getContentSize();
    this.dock?.position(this.dock.rect);
    for(const t of this.tabs){
      if(!t.view||t.view.webContents.isDestroyed())continue;
      const on=t===this.current&&!t.error&&!this.modal;
      if(on)t.view.setBounds({x:0,y:this.top,width:Math.max(1,w-this.side),height:Math.max(1,h-this.top)});
      if(t.visible!==on){t.view.setVisible(on);t.visible=on}
    }
  }
  add(target='',owner='personal',front=true){
    if(this.tabs.length>=120)throw Error('Close a tab first. U Browser supports 120 open tabs.');
    if(target&&!(owner==='personal'?url(target):agentURL(target)))throw Error('Only supported web addresses can be opened here.');
    const t={id:id(),owner,url:'',title:'New tab',loading:false,zoom:100,muted:false,audio:false,rev:0};
    this.tabs.push(t);
    if(front||!this.current)this.chosen=t.id;
    if(target)this.go(t,target);
    this.layout();this.broadcast();
    if(!target&&front)this.event('focusHome');
    return t;
  }
  select(tab){
    if(!tab)return;
    if(tab.group)tab.group.collapsed=false;
    this.chosen=tab.id;this.layout();this.broadcast();
    if(tab.view&&tab.visible)tab.view.webContents.focus();else this.event('focusHome');
  }
  release(t){
    t.lookup?.abort();
    if(!t.view)return;
    const v=t.view;t.view=null;t.visible=false;
    if(this.live)this.window.contentView.removeChildView(v);
    if(!v.webContents.isDestroyed())v.webContents.close({waitForBeforeUnload:false});
  }
  discard(){
    return dialog.showMessageBoxSync(this.window,{type:'warning',message:'Discard unsaved file changes?',buttons:['Keep editing','Discard'],defaultId:0,cancelId:0})===1;
  }
  close(t){
    if(!t||!this.tabs.includes(t))return;
    if(t.dirty&&!this.discard())return;
    this.revoke(t);
    if(t.owner==='personal'&&url(t.url)){this.closed.unshift(t.url);this.closed.splice(15)}
    const index=this.tabs.indexOf(t);this.tabs.splice(index,1);this.release(t);
    if(!this.tabs.length)this.add();
    else if(this.chosen===t.id)this.select(this.tabs[Math.min(index,this.tabs.length-1)]);
    this.save();this.broadcast();
  }
  wire(t){
    const managed=t.owner!=='personal';
    const view=new WebContentsView({webPreferences:{...prefs,devTools:!managed,session:this.partitions[t.owner],backgroundThrottling:!managed}});
    view.setBackgroundColor('#ffffff');view.setVisible(false);this.window.contentView.addChildView(view);
    t.view=view;t.visible=false;
    const w=view.webContents,alive=()=>t.view===view&&!w.isDestroyed()&&!this.exiting;
    const valid=s=>managed?agentURL(s):Boolean(url(s));
    const refresh=()=>{
      if(!alive())return;
      t.back=w.navigationHistory.canGoBack();t.forward=w.navigationHistory.canGoForward();
      t.loading=w.isLoadingMainFrame();this.throttle();
    };
    w.setWindowOpenHandler(({url:s,disposition})=>{
      if(valid(s)&&alive()&&this.tabs.length<120){
        if(managed){this.event('toast','Assistant pop-up blocked. Open its link directly.')}
        else if(t===this.current)setImmediate(()=>{if(alive()&&this.tabs.length<120)this.add(s,t.owner,disposition!=='background-tab')});
      }
      return {action:'deny'};
    });
    for(const evt of ['will-navigate','will-redirect'])w.on(evt,(e,s,inPlace,main)=>{
      if(main===false)return;
      if(!valid(s)){e.preventDefault();this.event('toast','Navigation blocked. This tab cannot open that address.')}
    });
    w.on('will-attach-webview',e=>e.preventDefault());
    w.on('did-start-navigation',(_e,s,inPlace,main)=>{
      if(!alive()||!main)return;
      if(t.grant&&url(s)?.origin!==t.grant.origin)this.revoke(t);
      if(!inPlace){t.rev++;t.loading=true;t.error='';t.title=siteName(s);if(valid(s))t.url=s;this.layout();this.broadcast()}
    });
    const commit=(s)=>{
      if(!alive()||!valid(s))return;
      if(t.grant&&url(s)?.origin!==t.grant.origin)this.revoke(t);
      t.url=s;t.error='';t.title=cut(w.getTitle(),140)||siteName(s);this.layout();refresh();this.save();
    };
    w.on('did-navigate',(_,s)=>commit(s));
    w.on('did-navigate-in-page',(_,s,main)=>{if(main)commit(s)});
    w.on('did-finish-load',()=>{
      if(!alive()||t.error||!valid(w.getURL()))return;
      commit(w.getURL());
      if(!managed&&this.data.settings.history){
        const clean=plainURL(t.url);
        this.data.history=[{title:t.title,url:clean,time:Date.now()},...this.data.history.filter(h=>h.url!==clean)].slice(0,200);
      }
      this.save();refresh();
    });
    w.on('page-title-updated',(_,title)=>{if(alive()){t.title=cut(title,140)||siteName(t.url);if(this.data.history[0]?.url===plainURL(t.url))this.data.history[0].title=t.title;this.throttle()}});
    w.on('did-stop-loading',refresh);
    w.on('did-fail-load',(_,code,desc,s,main)=>{
      if(!main||!alive()||code===-3)return;
      this.revoke(t);t.error=cut(desc,120)||'The page did not load.';t.loading=false;this.layout();this.broadcast();
    });
    w.on('render-process-gone',()=>{if(alive()){this.revoke(t);t.error='The page stopped responding.';t.loading=false;this.layout();this.broadcast()}});
    w.on('audio-state-changed',({audible})=>{t.audio=audible;this.throttle()});
    w.on('before-input-event',(e,k)=>this.keyboard(e,k));
    w.on('found-in-page',(_e,result)=>{if(t===this.current)this.event('found',{count:result.matches,index:result.activeMatchOrdinal})});
    w.on('context-menu',(_e,p)=>{
      if(alive()&&t===this.current)pageMenu.show(this,t,p,prefs);
    });
  }
  go(t,s){
    if(t.result){t.lookup?.abort();delete t.result;delete t.lookup}
    if(!(t.owner==='personal'?url(s):agentURL(s)))throw Error('Enter a supported web address. Assistant tabs require a public HTTPS address.');
    if(t.grant&&url(s)?.origin!==t.grant.origin)this.revoke(t);
    if(!t.view)this.wire(t);
    t.url=s;t.title=siteName(s);t.error='';t.loading=true;
    const v=t.view;
    v.webContents.loadURL(s).catch(err=>{
      if(err.code==='ERR_ABORTED'||err.errno===-3||t.view!==v||t.url!==s)return;
      t.error=cut(err.code||'Could not open this page.');t.loading=false;this.layout();this.broadcast();
    });
    this.layout();this.broadcast();
  }
  nav(t,dir){
    const wc=t?.view?.webContents;if(!wc||wc.isDestroyed())return;
    if(dir==='back'&&wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();
    if(dir==='forward'&&wc.navigationHistory.canGoForward())wc.navigationHistory.goForward();
    if(dir==='reload'){if(t.error)this.go(t,t.url);else wc.reload()}
    if(dir==='stop')wc.stop();
  }
  zoom(delta){
    const t=this.current;if(!t?.view)return;
    t.zoom=delta===0?100:Math.min(250,Math.max(40,t.zoom+delta));t.view.webContents.setZoomFactor(t.zoom/100);this.broadcast();
  }
  keyboard(e,k){
    if(k.type!=='keyDown')return;
    const ctrl=k.control||k.meta,key=k.key.toLowerCase(),t=this.current;
    let action;
    if(ctrl){
      if(key==='o')action=()=>this.command('editor',{kind:'openEditor'}).catch(err=>this.event('toast',err.message));
      if(key==='n'&&k.shift)action=()=>this.command('profile',{op:'private'}).catch(e=>this.event('toast',e.message));
      if(key==='t')action=()=>k.shift?this.restore():this.add();
      if(key==='w')action=()=>this.close(t);
      if(key==='l'||key==='k')action=()=>{this.window.webContents.focus();this.event('focusAddress')};
      if(key==='r')action=()=>this.nav(t,'reload');
      if(key==='d')action=()=>this.bookmark();
      if(key==='tab')action=()=>this.select(this.tabs[(this.tabs.indexOf(t)+(k.shift?-1:1)+this.tabs.length)%this.tabs.length]);
      if(/^[1-9]$/.test(key))action=()=>this.select(this.tabs[key==='9'?this.tabs.length-1:Number(key)-1]);
      if(['=','+','-','0'].includes(key))action=()=>this.zoom(key==='-'?-10:key==='0'?0:10);
      const panels={h:'history',j:'downloads',b:'bookmarks',i:k.shift?'chats':'assistant',f:'find',',':'settings'};
      if(panels[key])action=()=>{this.window.webContents.focus();this.event('panel',panels[key])};
      if(key==='p')action=()=>t?.view?.webContents.print();
    }else if(k.alt&&key==='arrowleft')action=()=>this.nav(t,'back');
    else if(k.alt&&key==='arrowright')action=()=>this.nav(t,'forward');
    else if(key==='f5')action=()=>this.nav(t,'reload');
    else if(key==='f11')action=()=>this.window.setFullScreen(!this.window.isFullScreen());
    else if(key==='escape'&&this.window.isFullScreen())action=()=>this.window.setFullScreen(false);
    if(t?.owner==='personal'&&t.view&&!t.editor){
      if(key==='f12'||ctrl&&k.shift&&key==='i')action=()=>pageMenu.inspect(this,t);
      if(ctrl&&key==='u'||k.alt&&k.shift&&key==='r')action=()=>pageMenu.readView(this,t,key==='u',prefs).catch(e=>this.event('toast',e.message));
    }
    if(action){e.preventDefault();try{action()}catch(err){this.event('toast',err.message)}}
  }
  restore(){if(this.closed.length)this.add(this.closed.shift());else this.event('toast','No recently closed tabs.')}
  bookmark(){
    const t=this.current;if(!t||!url(t.url))return;
    const b=this.data.bookmarks,i=b.findIndex(x=>x.url===t.url);
    if(i<0)b.unshift({title:t.title,url:t.url,time:Date.now()});else b.splice(i,1);
    this.save();this.broadcast();this.event('toast',i<0?'Bookmark saved':'Bookmark removed');
  }
  async confirm(message,detail,button='Continue'){
    if(!this.live||this.exiting)return false;
    const r=await dialog.showMessageBox(this.window,{type:'question',message,detail:cut(detail,2400),buttons:['Cancel',button],defaultId:0,cancelId:0,noLink:true});
    return r.response===1;
  }

  stop(){
    this.driver.stop();this.compiler?.close();this.epoch++;this.runController?.abort();
    for(const t of this.tabs){if(t.owner!=='personal'&&t.loading)this.nav(t,'stop');t.grant=null}
    this.log('Active tasks stopped');
  }
  async ready(t,epoch){
    const limit=Date.now()+12500;
    for(;;){
      const w=t?.view?.webContents;
      if(epoch!==this.epoch||!w||w.isDestroyed())throw Error('Stopped or closed.');
      if(t.error)throw Error('Page unavailable: '+t.error);
      if(!t.loading&&!w.isLoadingMainFrame())return;
      const left=limit-Date.now();
      if(left<=0)throw Error('Still loading. Read the tab again shortly.');
      // Wake on Chromium's events. The fallback also notices canceled tasks
      // when a shared personal page is loading and should not be interrupted.
      await new Promise(resolve=>{
        const events=['did-finish-load','did-stop-loading','did-fail-load','render-process-gone','destroyed'];
        const wake=()=>{
          clearTimeout(timer);
          for(const name of events)w.removeListener(name,wake);
          resolve();
        };
        const timer=setTimeout(wake,Math.min(left,300));
        for(const name of events)w.once(name,wake);
      });
    }
  }
  async inspect(t,request){
    if(t.editor||!t.view||t.error||!url(t.view.webContents.getURL()))throw Error('No loaded page available.');
    if(t.owner!=='personal'&&!agentURL(t.view.webContents.getURL()))throw Error('Unsupported site.');
    const code='('+page.toString()+')('+JSON.stringify(request)+')';
    let timer;
    try{
      const r=await Promise.race([t.view.webContents.executeJavaScriptInIsolatedWorld(101,[{code}],false),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Page is unresponsive. Check it before retrying.')),7500)})]);
      if(!r)throw Error('Missing result.');
      return r;
    }catch{throw Error('The page changed or did not respond. Check it before trying again.')}
    finally{clearTimeout(timer)}
  }
  compile(input){
    if(this.exiting)throw Error('U Browser is closing.');
    this.compiler??=Compiler.create(this.mcpPath,app.isPackaged);
    return this.compiler.run(input);
  }
  async tool(name,a,owner){
    const epoch=this.epoch,check=()=>{if(this.exiting||epoch!==this.epoch||owner==='mcp'&&!this.conn.active)throw Error('Stopped or disconnected.')};
    check();
    if(!methods.includes(name)||!['assistant','mcp'].includes(owner))throw Error('Unknown tool.');
    const owned=()=>this.tabs.filter(t=>this.canUse(t,owner));
    const summary=t=>({tab:t.id,title:t.title,shared:t.grant?true:undefined,url:t.grant?t.grant.origin:brief(t.url),loading:t.loading,error:t.error||undefined});
    if(name==='vey_tabs')return owned().map(summary);
    if(name==='vey_scan'){
      if(this.scanning)throw Error('Another scan is running. Wait for it to finish.');
      this.scanning=true;this.broadcast();
      try{return await parallel.scan(this,a,owner,check)}finally{this.scanning=false;this.broadcast()}
    }
    if(name==='vey_write_many')return parallel.writeMany(this,a.jobs,owner,check);
    if(name==='vey_read_many'){
      const ids=a.tabs;
      if(!Array.isArray(ids)||!ids.length||ids.length>24||new Set(ids).size!==ids.length||!ids.every(id=>owned().some(t=>t.id===id)))throw Error('Choose one to 24 different, accessible AI tabs.');
      const results=await parallel.pool(ids,async tab=>{
        try{return {tab,...await this.tool('vey_read',{tab,view:a.view||'headings',offset:a.offset,filter:a.filter},owner)}}
        catch(e){return {tab,error:cut(e.message)}}
      },check);
      check();return results;
    }
    if(name==='vey_open'||name==='vey_search'){
      if(name==='vey_search'&&(!a.query||typeof a.query!=='string'))throw Error('Enter search terms.');
      const urls=name==='vey_search'?[search(a.query,this.data.settings.engine)]:a.urls;
      if(!Array.isArray(urls)||!urls.length||urls.length>6||!urls.every(agentURL))throw Error('Provide one to six public HTTPS addresses without IP literals or custom ports.');
      if(owned().length+urls.length>96||this.tabs.length+urls.length>120)throw Error('Close unused tabs first.');
      const background=owner==='mcp';
      const tabs=urls.map((s,i)=>this.add(s,owner,!background&&i===0));
      this.log((background?'MCP':'Assistant')+' opened '+tabs.map(t=>siteName(t.url)).join(', '));
      return tabs.map(summary);
    }
    const t=owned().find(t=>t.id===a.tab);
    if(!t)throw Error('No matching assistant tab. Use vey_tabs to list accessible tabs.');
    if(t.grant&&['vey_close','vey_history'].includes(name))throw Error('Only you can close or navigate the history of a shared tab.');
    if(this.busy.has(t.id))throw Error('This tab is processing a previous command.');
    this.busy.add(t.id);
    try{
      if(name==='vey_close'){this.close(t);return {closed:true}}
      if(name==='vey_history'){
        if(!['back','forward','reload'].includes(a.direction)||a.direction!=='reload'&&!t[a.direction])throw Error('That navigation is unavailable.');
        this.nav(t,a.direction);return summary(t);
      }
      await this.ready(t,epoch);check();
      const rev=t.rev,grant=t.grant;
      const inspect=async request=>{
        const allowed=()=>{
          check();
          if(this.exiting||t.rev!==rev||!this.tabs.includes(t)||!this.canUse(t,owner)||grant!==t.grant)throw Error('Tab changed or sharing stopped.');
        };
        allowed();
        const result=await this.inspect(t,grant?{...request,sharedOrigin:grant.origin}:request);
        if(request.mode!=='apply')allowed();
        if(result?.protectedPage)throw Error('This tab shows a sign-in, private or payment form. Handle it yourself.');
        return result;
      };
      if(name==='vey_read'){
        const view=a.view||'full';
        if(!['compact','full','text','headings','controls'].includes(view))throw Error('Choose compact, full, text, headings or controls.');
        if(a.diff&&(view!=='full'||a.offset||a.filter))throw Error('Changes require a full, unfiltered read at offset zero.');
        if(a.offset!==undefined&&(!Number.isInteger(a.offset)||a.offset<0||a.offset>50000))throw Error('Read offset must be between 0 and 50000.');
        const data=await inspect({mode:'read',view,filter:cut(a.filter,250),offset:a.offset||0,diff:a.diff===true});
        check();if(t.rev!==rev)throw Error('Page changed. Read again.');
        this.log((owner==='mcp'?'MCP':'Assistant')+' read '+siteName(t.url));return data;
      }
      if(name==='vey_verify'){
        const text=cut(a.text,250);if(!text)throw Error('Enter the text to check.');
        const end=Date.now()+Math.min(10000,Math.max(0,Number(a.timeoutMs??3500)||0));
        for(;;){
          check();
          const waitMs=Math.min(300,Math.max(0,end-Date.now()));
          const r=await inspect({mode:'verify',text,waitMs});
          if(r.matched||Date.now()>=end)return r;
        }
      }
      let raw=a.actions;
      if(name==='vey_run'||name==='vey_steps'){
        const {steps}=name==='vey_run'?await this.compile({tab:t.id,code:a.code,targets:a.targets,values:a.values}):a;
        check();
        if(!Array.isArray(steps)||steps.length<1||steps.length>9||!steps.every(x=>x&&typeof x.label==='string'&&x.label.length<=140))throw Error('Invalid label sequence.');
        const resolved=await inspect({mode:'resolve',steps});
        if(resolved.error)throw Error(resolved.error);
        raw=resolved;
      }
      const actions=validateOps(raw);
      const plan=await inspect({mode:'plan',actions});
      if(plan.error)throw Error(plan.error);
      check();
      if(actions.some(a=>a.op!=='scroll')){
        if(this.reviewing)throw Error('Another action is waiting for review.');
        this.reviewing=true;
        try{
          this.select(t);
          const description=url(t.url)?.origin+'\n\n'+plan.join('\n');
          if(description.length>2350)throw Error('Split this batch into smaller groups for review.');
          if(!await this.confirm('Allow '+(owner==='mcp'?'the connected assistant':'U Browser')+' to interact with this page?',description,'Allow actions'))throw Error('User declined. Stop the task.');
        }finally{this.reviewing=false}
      }
      check();if(!t.view||rev!==t.rev)throw Error('Page changed during review. Read it again.');
      const result=await inspect({mode:'apply',actions});
      this.log((owner==='mcp'?'MCP':'Assistant')+' · '+result.applied.length+' actions on '+siteName(t.url));
      return result;
    }finally{this.busy.delete(t.id)}
  }
  async localTask(text){
    const q=cut(text,3500);if(!q)throw Error('Enter a task.');
    if(/^\/?(?:test|(?:test|check)(?: the)? (?:u )?browser(?: (?:automation|control|controls))?)[.!]?$/i.test(q))return require('./check.cjs').check(this,prefs);
    if(this.provider?.provider==='local'&&!this.provider.tools){
      if(this.runController)throw Error('Another task is running.');
      this.runController=new AbortController();this.broadcast();
      try{return await this.local.chat(this.provider.id,q,this.runController.signal,action=>this.event('progress',{action,step:1}))}
      finally{this.runController=null;this.broadcast()}
    }
    const t=this.current;
    if(/^\/?search\s/i.test(q)&&(!this.provider||q.startsWith('/'))){
      const term=q.replace(/^\/?search\s+/i,'');this.add(search(term,this.data.settings.engine),'assistant');
      return 'Opened search results in a separate AI tab.';
    }
    if(/^\/?open\s/i.test(q)&&(!this.provider||q.startsWith('/')||q.replace(/^open\s+/i,'').split(/[,\s]+/).filter(Boolean).every(p=>p.includes('.')))){
      const parts=q.replace(/^\/?open\s+/i,'').split(/[,\s]+/).filter(Boolean);
      if(parts.some(p=>!p.includes('.')))throw Error('Enter website names, e.g. open google.com, github.com');
      const data=await this.tool(parts.length>6?'vey_scan':'vey_open',{urls:parts.map(p=>address(p))},'assistant');
      return 'Opened '+data.length+' AI '+(data.length===1?'tab.':'tabs.');
    }
    if(/^\/?scan\s/i.test(q)){
      const urls=q.replace(/^\/?scan\s+/i,'').split(/[,\s]+/).filter(Boolean).map(p=>address(p));
      const rows=await this.tool('vey_scan',{urls,view:'headings'},'assistant');
      return rows.map(r=>r.error||r.url+'\n'+(r.headings.join('\n')||r.title)).join('\n\n');
    }
    if(/^\/?patterns\s/i.test(q)){
      const choices=await this.compile({find:q.replace(/^\/?patterns\s+/i,'')});
      return choices.map(o=>o.code+'  ·  '+o.steps.join(' → ')).join('\n');
    }
    if(/^\/do(?:\s|$)/i.test(q)){
      if(!t||!this.canUse(t,'assistant'))throw Error('Open the site in a built-in AI tab before running a form command.');
      const rev=t.rev,epoch=this.epoch;
      const steps=await this.compile({tab:t.id,line:q.slice(3).trim()});
      if(rev!==t.rev||this.epoch!==epoch||this.current!==t)throw Error('Stopped or changed tab.');
      const result=await this.tool('vey_steps',steps,'assistant');
      return result.applied.length+' actions applied. '+(result.stopped||'Check the page for the result.');
    }
    if(/^\/?(compare|headings)$/i.test(q)){
      const tabs=/compare/i.test(q)?this.tabs.filter(x=>this.canUse(x,'assistant')&&x.url).slice(0,24):[t];
      if(!tabs.length||!tabs[0]?.view)throw Error('Open a website in an AI tab first.');
      const epoch=this.epoch;
      const lines=await parallel.pool(tabs,async x=>{
        try{await this.ready(x,epoch);const data=await this.inspect(x,{mode:'read',view:'headings'});return data.url+'\n'+(data.headings.join('\n')||data.title||'No headings')}
        catch{return siteName(x.url)+' · unavailable'}
      },()=>{if(epoch!==this.epoch)throw Error('Stopped.')});
      if(epoch!==this.epoch)throw Error('Stopped.');
      return lines.join('\n\n');
    }
    if(/^\/?tabs$/i.test(q))return this.tabs.map((v,i)=>(i+1)+'. '+v.title+' · '+siteName(v.url)).join('\n');
    if(/^\/?(read|links|controls)$/i.test(q)){
      if(!t?.view)throw Error('Open a website first, then run this command again.');
      await this.ready(t,this.epoch);
      const r=await this.inspect(t,{mode:'read'});
      if(/read/i.test(q))return r.title+'\n\n'+(r.text||'No readable text in the main page.');
      if(/links/i.test(q))return r.controls.filter(v=>v.to).map(v=>(v.name||'Link')+'\n'+v.to).join('\n\n')||'No standard links in the first 75 page controls.';
      return r.controls.map(c=>c.role+' · '+(c.name||'(unlabelled)')).join('\n')||'No standard controls found.';
    }
    if(/^\/?help$/i.test(q))return 'Quick tools run locally. Try these commands\n\nopen google.com, github.com\nscan example.org, wikipedia.org\nsearch free developer tools\nread\nlinks\ncontrols\nheadings\ncompare\ntabs\n\nForms in AI tabs\npatterns fill choose press\n/do fill City = Delhi | press Search\n\nFor tasks in your own words, connect a model in Settings.';
    if(!this.provider)throw Error('Connect a model in Settings for natural-language tasks, or type help for local commands.');
    if(this.runController||this.portalBusy)throw Error('Another task is running.');
    this.runController=new AbortController();this.broadcast();
    try{
      const aim=t&&this.canUse(t,'assistant')?q+'\nCurrently selected AI tab ID: '+t.id:q;
      const progress=(action,step)=>this.event('progress',{action,step});
      const send=(n,a)=>this.tool(n,a,'assistant');
      if(this.runController.signal.aborted||!this.provider)throw Error('Stopped.');
      const answer=this.provider.provider==='codex'
        ?await this.codex.run(aim,send,this.runController.signal,progress)
        :await model.run(this.provider.provider==='local'?{...this.provider,complete:messages=>this.local.complete(this.provider.id,messages,this.runController.signal,action=>progress(action,1),true)}:this.provider,aim,send,this.runController.signal,progress);
      this.log('Assistant task finished');return answer;
    }finally{this.runController=null;this.broadcast()}
  }
  async command(cmd,a={}){
    const t=this.current,d=this.data,w=this.window;
    if(this.private&&['openChat','chatCommand','preparePlugin','codexConnect','clearChats','share','grant','model','offlineUse','offlineDownload','offlineRemove','task','saveTask'].includes(cmd))throw Error('Assistant connections and saved tasks are off in Incognito.');
    switch(cmd){
      case 'profile':return this.manager.command(a.op,a,this);
      case 'group':groupTabs(this,a);break;
      case 'testStart':
        if(this.private)throw Error('Open a normal profile for testing.');
        return this.driver.start(a.origin);
      case 'testURL':
        if(!this.driver.endpoint)throw Error('Start a local test session first.');
        clipboard.writeText(this.driver.endpoint);return;
      case 'testStop':this.driver.stop();return;
      case 'reading':return pageMenu.readView(this,t,!!a.source,prefs);
      case 'inspect':return pageMenu.inspect(this,t);
      case 'editor':return require('./editor.cjs').open(this,a.kind,prefs);
      case 'state':return this.state();
      case 'testBrowser':return require('./check.cjs').check(this,prefs);
      case 'speed':{
        if(this.speedBusy)throw Error('Speed test already running.');
        this.speedBusy=true;
        try{
          const start=performance.now(),res=await fetch('https://speed.cloudflare.com/__down?bytes=10000000',{cache:'no-store',redirect:'error',credentials:'omit',signal:AbortSignal.timeout(35000)});
          const first=performance.now();
          if(!res.ok)throw Error();
          let n=0;for await(const chunk of res.body){n+=chunk.length;if(n>10000000)throw Error()}
          if(n!==10000000)throw Error();
          return {mbps:Math.round(n*.08/(performance.now()-start))/10,first:Math.round(first-start)};
        }catch{throw Error('Could not measure speed. Check your connection and try again.')}
        finally{this.speedBusy=false}
      }
      case 'vpnProfiles':return vpn.profiles();
      case 'vpnAdd':return vpn.profiles(a);
      case 'vpnSettings':return shell.openExternal('ms-settings:network-vpn');
      case 'vpnDial':{
        const name=vpn.profileName(a.name);
        if(!await this.confirm(a.connect?'Connect Windows VPN?':'Disconnect Windows VPN?',name+' changes network routing for Windows, including other apps. Windows handles sign-in.',a.connect?'Connect':'Disconnect'))return vpn.profiles();
        return vpn.dial(name,!!a.connect);
      }
      case 'newChat':if(!this.runController)this.local.history=[];return;
      case 'offlineDownload':return this.library.start(a.id);
      case 'offlinePause':this.library?.pause();return;
      case 'offlineUse':
      case 'offlineRemove':{
        if(this.runController||this.codex.state==='preparing'||this.codex.state==='login')throw Error('Finish the current task first.');
        this.library.scan();
        const m=this.library.rows.find(x=>x.id===a.id);
        if(!m)throw Error('Choose a model.');
        if(cmd==='offlineRemove'){
          if(!await this.confirm('Remove '+m.title+'?', 'This deletes the downloaded model files for this profile.','Remove'))return;
          if(this.runController)throw Error('Finish the current task first.');
          if(this.provider?.id===a.id){this.provider=null;this.stop();await this.local.reset();this.event('resetChat')}
          this.library.remove(a.id);break;
        }
        if(!m.installed)throw Error('Download this model first.');
        for(const tab of this.tabs)if(tab.grant?.owner==='assistant')this.revoke(tab);
        if(this.codex.state!=='off')this.codex.close();
        this.provider=null;await this.local.reset();
        this.provider={provider:'local',model:m.title,id:m.id,tools:a.tools===true};
        this.event('resetChat');break;
      }
      case 'openChat':this.dock.open(a.id,a.custom);return;
      case 'dock':return this.dock.action(a.action);
      case 'chatCommand':return chats.runCommand(this,a);
      case 'chatGuide':clipboard.writeText(chats.instructions);return;
      case 'clientSetup':return chats.clientSetup(a.client,this.mcpPath);
      case 'preparePlugin':
        if(!this.conn.active)throw Error('Enable the local connector first.');
        return require('./plugin.cjs').preparePlugin(this.dir,this.mcpPath);
      case 'clearChats':
        if(await this.confirm('Clear chat website data?', 'Close the chat panel and remove its local site data and sign-ins. Your provider’s online history and Codex sign-in are separate.','Clear'))await this.dock.clear();
        return;
      case 'codexConnect':{
        if(this.runController||this.codex.state!=='off')throw Error('Finish or disconnect the current session first.');
        if(!fs.existsSync(path.join(this.codex.home,'codex-app-server-'+release+'.exe'))&&!await this.confirm('Connect ChatGPT through Codex?', 'U Browser downloads the verified OpenAI Codex app server from GitHub if needed (78 MB download, 314 MB on disk). OpenAI handles sign-in in your default browser. Codex keeps a separate local sign-in until you sign out. Your account limits apply. This replaces your current model.','Connect'))return false;
        if(this.runController||this.exiting)throw Error('Finish the current task first.');
        for(const tab of this.tabs)if(tab.grant?.owner==='assistant')this.revoke(tab);
        this.provider=null;await this.local.reset();this.event('resetChat');
        await this.codex.connect(s=>shell.openExternal(s));
        if(this.codex.connected){this.provider={provider:'codex',model:'ChatGPT via Codex'};this.broadcast();return true}
        return false;
      }
      case 'codexCancel':this.stop();this.codex.close();return;
      case 'codexLogout':
        if(this.runController)throw Error('Finish the current task first.');
        await this.codex.logout();this.event('toast','Signed out of ChatGPT in U Browser');return;
      case 'checkConnector':{
        if(!this.conn.active)throw Error('Enable the local connector first.');
        return new Promise((resolve,reject)=>{
          const child=require('node:child_process').execFile(this.mcpPath,[],{windowsHide:true,timeout:8000,maxBuffer:400000},(err,out)=>{
            try{
              const [tools,tabs]=out.trim().split('\n').map(s=>JSON.parse(s).result);
              if(err||tabs.isError||!Array.isArray(JSON.parse(tabs.content[0].text)))throw Error();
              resolve(tools.tools.length+' tools available. The local connection works.');
            }catch{reject(Error('Could not reach the browser through the connector. Restart U Browser and try again.'))}
          });
          child.stdin.on('error',()=>reject(Error('The local connector stopped.')));
          const row=(id,method,params)=>JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n';
          child.stdin.end(row(1,'tools/list',{})+row(2,'tools/call',{name:'vey_tabs',arguments:{}}));
        });
      }
      case 'layout':
        this.top=Math.min(170,Math.max(72,Math.ceil(a.top)));this.side=Math.min(480,Math.max(0,Math.round(a.side)));this.modal=!!a.modal;this.dock.position(a.dock||null);this.layout();return;
      case 'focus':w.webContents.focus();return;
      case 'new':this.add();return;
      case 'close':this.close(this.tabs.find(x=>x.id===a.id));return;
      case 'select':this.select(this.tabs.find(x=>x.id===a.id));return;
      case 'mute':{const x=this.tabs.find(x=>x.id===a.id);if(x?.view){x.muted=!x.muted;x.view.webContents.setAudioMuted(x.muted)}break}
      case 'reopen':this.restore();return;
      case 'visit':{
        const engine=['google','duck','bing','brave','ecosia','yahoo','wiki','u'].includes(a.engine)?a.engine:d.settings.engine;
        const target=a.query?search(a.text,engine):address(a.text,engine);
        if(engine==='u'&&target&&!url(a.text)&&target===search(a.text,engine)){
          require('./search.cjs').show(this,a.text,a.fresh);return;
        }
        if(!target)return;
        if(a.fresh||t.editor||t.owner!=='personal')this.add(target);
        else this.go(t,target);
        return;
      }
      case 'nav':this.nav(t,a.dir);return;
      case 'home':if(t.view||t.result)this.add();else this.event('focusHome');return;
      case 'bookmark':this.bookmark();return;
      case 'clearHistory':
        d.history=[];this.closed=[];break;
      case 'clearData':
        if(!await this.confirm('Clear browsing data?','Codex sign-in is separate. Use Sign out in the model panel to remove it. This closes browser tabs, leaves local file tabs open, signs you out of websites and removes cookies, saved sessions, cache, history, saved tasks and the download list. Bookmarks and files on disk are kept.','Clear data'))return;
        this.stop();this.conn.stop();d.settings.connector=false;
        await this.dock.clear();await this.local.reset();this.event('resetChat');
        for(const v of [...this.tabs])if(!v.editor)this.close(v);
        this.closed=[];d.history=[];d.session=[];d.downloads=[];d.saved=[];
        for(const ses of Object.values(this.partitions)){
          await ses.clearStorageData();await ses.clearCache();await ses.clearAuthCache();
        }
        this.event('toast','Browsing data cleared');break;
      case 'deleteBookmark':d.bookmarks=d.bookmarks.filter(x=>x.url!==a.url);break;
      case 'shortcut':
        if(a.remove)d.shortcuts=d.shortcuts.filter(x=>x.url!==a.url);
        else{
          const link=address(a.url);
          if(!url(link)||!cut(a.title,20)||d.shortcuts.length>=8||d.shortcuts.some(x=>x.url===link))throw Error('Use a name and a new web address. Up to 8 shortcuts.');
          d.shortcuts.push({title:cut(a.title,20),url:link});
        }break;
      case 'find':
        if(!t.view)return;
        if(!a.text)t.view.webContents.stopFindInPage('clearSelection');
        else t.view.webContents.findInPage(cut(a.text,300),{forward:a.forward!==false,findNext:!!a.next});
        return;
      case 'downloads':{
        if(a.action==='clear')d.downloads=d.downloads.filter(x=>this.files.has(x.id));
        const item=this.files.get(a.id),row=d.downloads.find(x=>x.id===a.id);
        if(a.action==='show'&&row?.path)shell.showItemInFolder(row.path);
        if(a.action==='cancel')item?.cancel();
        if(a.action==='pause')item?.pause();
        if(a.action==='resume'&&item?.canResume())item.resume();
        break;
      }
      case 'prefs':{
        for(const key of ['remember','history'])if(!this.private&&typeof a[key]==='boolean')d.settings[key]=a[key];
        for(const [key,allowed] of Object.entries({theme:['system','dark','light'],engine:['google','duck','bing','brave','ecosia','wiki','yahoo','u'],wall:['mist','ink','plain']}))if(allowed.includes(a[key]))d.settings[key]=a[key];
        if(a.connector===true&&!this.conn.active){await this.conn.start();d.settings.connector=true;this.log('MCP connector enabled')}
        if(a.connector===false){this.conn.stop();this.stop();d.settings.connector=false;this.log('MCP connector disabled')}
        break;
      }
      case 'grant':return this.grant(t,a.owner);
      case 'revoke':this.revoke(t);return;
      case 'share':{
        if(!t||t.owner!=='personal'||!agentURL(t.url))throw Error('Only public HTTPS pages can be opened as AI tabs.');
        const target=t.url;
        const owner=a.mcp?'mcp':'assistant';
        if(a.mcp&&!this.conn.active)throw Error('Enable the local connector first.');
        if(!await this.confirm('Open a copy in an AI tab?', 'U Browser will load the address in a separate session without your personal cookies. '+(a.mcp?'Connected clients can read it.':'Your chosen model can read it when you run a task.')+' Only share public URLs without private links or tokens.\n\n'+target,'Open copy'))return;
        if(t.url!==target||!this.tabs.includes(t))throw Error('The tab changed. Try again.');
        this.add(target,owner);return;
      }
      case 'saveTask':{
        const text=cut(a.text,3500);
        if(!text)throw Error('Type a command in the assistant first.');
        if(d.saved.some(x=>x.text===text))throw Error('This task is already saved.');
        if(d.saved.length>=30)throw Error('Remove an older saved task first.');
        if(!await this.confirm('Save this task on this PC?', 'Only your instruction will be saved, as plain text in the U Browser profile. Do not save private data or keys. Loading it will not run any commands.','Save task'))return;
        d.saved.unshift({id:id(),text,time:Date.now()});this.event('toast','Saved to Tasks');break;
      }
      case 'removeTask':d.saved=d.saved.filter(x=>x.id!==a.id);break;
      case 'task':return await this.localTask(a.text);
      case 'stop':this.stop();return;
      case 'model':
        if(this.runController)throw Error('Stop your current task before changing models.');
        const next=a.disconnect?null:model.settings(a.provider,cut(a.model,120),cut(a.key,600));
        for(const tab of this.tabs)if(tab.grant?.owner==='assistant')this.revoke(tab);
        if(this.codex.state!=='off')this.codex.close();
        this.provider=next;await this.local.reset();this.event('resetChat');
        this.event('toast',this.provider?'Model configured for this session':'Model disconnected');break;
      case 'copy':clipboard.writeText(String(a.text).slice(0,24000));return;
      case 'zoom':this.zoom(a.delta);return;
      case 'print':t.view?.webContents.print();return;
      case 'window':
        if(a.action==='min')w.minimize();
        if(a.action==='max')w.isMaximized()?w.unmaximize():w.maximize();
        if(a.action==='exit')w.close();
        return;
      default:throw Error('Unknown command.');
    }
    this.save();this.broadcast();
  }
}
module.exports={Vey,UI};
