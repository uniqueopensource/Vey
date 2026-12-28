'use strict';
const {session,WebContentsView,Menu,shell}=require('electron');
const {agentURL,url}=require('./policy.cjs');
const {destination}=require('./portals.cjs');
// A top-level chat view outside all tab collections. No preload, tools or DOM access.
class Dock{
  constructor(browser,prefs){
    this.browser=browser;this.prefs=prefs;
    this.session=session.fromPartition(browser.partition('persist:ub-chat'));
    this.session.setPermissionCheckHandler(()=>false);
    this.session.setPermissionRequestHandler((_wc,_p,cb)=>cb(false));
    this.session.setDevicePermissionHandler(()=>false);
    this.blockDownload=e=>e.preventDefault();this.session.on('will-download',this.blockDownload);
    this.session.webRequest.onBeforeRequest((d,cb)=>{
      const block=(d.resourceType==='mainFrame'||/^https?:/i.test(d.url))&&!agentURL(d.url);
      cb({cancel:block});
    });
  }
  dispose(){
    this.close();
    this.session.removeListener('will-download',this.blockDownload);
    if(this.browser.private)this.session.clearData().catch(()=>{});
  }
  info(){
    return this.view?{id:this.id,origin:this.origin,loading:this.loading,error:this.error,back:!!this.view.webContents.navigationHistory.canGoBack()}:null;
  }
  position(rect){
    this.rect=rect;
    if(!this.view)return;
    const [w,h]=this.browser.window.getContentSize();
    const visible=rect&&!this.error&&!this.browser.modal&&rect.width>200&&rect.height>90&&rect.x>=w-this.browser.side-1&&rect.y>=this.browser.top+40&&rect.x+rect.width<=w+1&&rect.y+rect.height<=h-48;
    if(visible)this.view.setBounds(rect);
    this.view.setVisible(!!visible);
  }
  close(){
    if(!this.view)return;
    const view=this.view;this.view=null;
    if(this.browser.live)this.browser.window.contentView.removeChildView(view);
    if(!view.webContents.isDestroyed())view.webContents.close({waitForBeforeUnload:false});
  }
  open(id,custom){
    const target=destination(id,custom);
    if(this.view&&this.start===target)return;
    this.close();
    const b=this.browser;
    this.id=id;this.start=target;this.loading=true;this.error='';this.origin='Connecting…';
    const view=this.view=new WebContentsView({webPreferences:{...this.prefs,session:this.session}});
    view.setVisible(false);b.window.contentView.addChildView(view);
    const wc=view.webContents,live=()=>this.view===view&&!wc.isDestroyed()&&b.live&&!b.exiting;
    const update=()=>{if(live()){this.position(this.rect);b.broadcast()}};
    const fail=()=>{if(live()){this.error='This chat could not load. Retry or open the provider in your default browser.';this.loading=false;this.origin='Disconnected';update()}};
    wc.setWindowOpenHandler(()=>{
      if(live())b.event('toast','Pop-up blocked. Use the external browser button for sign-in if needed.');
      return {action:'deny'};
    });
    wc.on('will-attach-webview',e=>e.preventDefault());
    for(const evt of ['will-navigate','will-redirect'])wc.on(evt,(e,s,_,main)=>{if(main!==false&&!agentURL(s))e.preventDefault()});
    wc.on('did-start-navigation',(_,s,inPlace,main)=>{
      if(main&&!inPlace&&live()){this.loading=true;this.error='';this.origin='Connecting…';update()}
    });
    wc.on('did-navigate',(_,s)=>{if(live()){this.origin=agentURL(s)?url(s).origin:'Unavailable';update()}});
    wc.on('did-stop-loading',()=>{if(live()){this.loading=false;update()}});
    wc.on('did-fail-load',(_,code,desc,s,main)=>{if(main&&code!==-3)fail()});
    wc.on('render-process-gone',fail);
    wc.on('before-input-event',(e,k)=>{
      if(k.type==='keyDown'&&k.control&&['i','l','t','tab'].includes(k.key.toLowerCase()))b.keyboard(e,k);
    });
    wc.on('context-menu',(_e,p)=>{
      if(!live())return;
      const items=p.isEditable?['undo','redo','cut','copy','paste','selectAll'].map(role=>({role})):[{role:'copy'}];
      if(p.selectionText&&!p.isEditable&&p.selectionText.length<=1800)items.unshift({label:'Review in U Browser',click:()=>{
        if(live()){b.window.webContents.focus();b.event('selectedCommand',p.selectionText)}
      }});
      Menu.buildFromTemplate(items).popup({window:b.window});
    });
    update();wc.loadURL(target).catch(e=>{if(e.errno!==-3)fail()});
  }
  async action(name){
    if(!this.view)return;
    const wc=this.view.webContents;
    if(name==='back'&&wc.navigationHistory.canGoBack())wc.navigationHistory.goBack();
    if(name==='reload'){const id=this.id,start=this.start;this.close();this.open(id,start)}
    if(name==='external'){
      // Only the public launch URL, never a redirect, conversation or auth URL.
      const target=destination(this.id,this.start);
      if(await this.browser.confirm('Open in your default browser?',target+'\nSign-in stays in that browser.','Open'))await shell.openExternal(target);
    }
    if(name==='close'){this.close();this.browser.broadcast()}
  }
  async clear(){
    this.close();await this.session.clearStorageData();await this.session.clearCache();await this.session.clearAuthCache();
    this.browser.event('clearDock');this.browser.broadcast();
  }
}
module.exports=Dock;
