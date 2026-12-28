'use strict';
const {Vey}=require('./app/browser.cjs');
const {app,Menu,session,ipcMain}=require('electron'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'U-quick-'));
app.setPath('userData',dir);
const log=(...args)=>fs.appendFileSync('qa.log',args.join(' ')+'\n');
global.log=log;
const ok=(c,name)=>{log(c?'PASS':'FAIL',name);if(!c)throw Error(name)};
app.on('web-contents-created',(_,wc)=>wc.on('console-message',e=>log('LOG',e.level,e.message.slice(0,200))));
app.whenReady().then(async()=>{
  const b=new Vey(dir);
  ipcMain.handle('vey',async(e,c,a)=>{if(!b.isShell(e))throw Error('Blocked');return {value:await b.command(c,a)}});
  session.fromPartition('persist:vey-web').protocol.handle('https',()=>new Response('<!doctype html><h1>Demo /private</h1>',{headers:{'content-type':'text/html'}}));
  await b.start();b.go(b.current,'https://fixture.org/private');await b.ready(b.current,b.epoch);
  let failed=0;
  for(const tool of ['tools','edit'])try{
    if(tool==='tools')await require('./tests/tools.cjs')(b,ok);
    else await require('./tests/edit.cjs')(b,dir,ok);
  }catch(e){failed=1;log('ERROR',e.stack)}
  b.shutdown();app.exit(failed);
}).catch(e=>{log('ERROR',e.stack);app.exit(1)});
