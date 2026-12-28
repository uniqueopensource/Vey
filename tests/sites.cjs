// Optional live smoke test. No sign-in, form edits, searches or user profiles.
'use strict';
const {app,Menu,ipcMain}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Vey}=require('../app/browser.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'vey-public-'));
app.setPath('userData',root);
app.whenReady().then(async()=>{
 Menu.setApplicationMenu(null);
 const browser=new Vey(root);
 ipcMain.handle('vey',async(e,cmd,a)=>{
   if(!browser.isShell(e))throw Error('Untrusted sender.');
   try{return {value:await browser.command(cmd,a)}}catch(e){return {error:e.message}}
 });
 try{
   await browser.start();
   const tool=(name,args)=>browser.tool('vey_'+name,args,'assistant');
   const urls=['https://example.com/','https://www.wikipedia.org/','https://www.google.com/'];
   const tabs=await tool('open',{urls});
   const result=await tool('read_many',{tabs:tabs.map(t=>t.tab),view:'compact'});
   const rows=result.map((x,i)=>({url:urls[i],loaded:!!x.title&&!!(x.text||x.controls?.length),title:x.title?.slice(0,80),controls:x.controls?.length,error:x.error}));
   for(const id of ['chatgpt','claude','codex','gemini']){
     try{
       browser.dock.open(id);
       const wc=browser.dock.view.webContents;
       const until=Date.now()+5500;
       while(wc.isLoadingMainFrame()&&Date.now()<until)await new Promise(r=>setTimeout(r,150));
       const info=browser.dock.info();
       const title=wc.getTitle().slice(0,80);
       const challenge=/just a moment|verify you are human|security check|attention required|access denied/i.test(title);
       rows.push({portal:id,origin:info.origin,title,challenge,pageLoaded:!!title&&!challenge&&!info.error&&!wc.isLoadingMainFrame()&&info.origin.startsWith('https://')});
     }catch{rows.push({portal:id,pageLoaded:false})}
     finally{browser.dock.close()}
   }
   if(process.env.VEY_SITES)fs.writeFileSync(process.env.VEY_SITES,JSON.stringify(rows,null,2)+'\n');
   console.log(rows);
   browser.shutdown();app.exit(rows.slice(0,3).every(x=>x.loaded)?0:2);
 }catch(e){console.error(e);browser.shutdown();app.exit(1)}
}).catch(e=>{console.error(e);app.exit(1)});
