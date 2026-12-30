'use strict';
const {app,ipcMain,Menu}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const {Vey}=require('./browser.cjs');
app.setName('U Browser');app.setAppUserModelId('UniqueOSS.Vey');
const dir=path.join(app.getPath('appData'),'Vey');
fs.mkdirSync(dir,{recursive:true,mode:0o700});app.setPath('userData',dir);
if(process.platform==='win32'&&!app.requestSingleInstanceLock())app.quit();
else{
  const profiles=new (require('./profiles.cjs').Profiles)(dir,Vey);
  app.on('second-instance',()=>profiles.open().catch(()=>{}));
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',()=>{for(const b of profiles.windows.values())if(!b.live&&!b.exiting)b.shutdown()});
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(null);
    ipcMain.handle('vey',async(e,cmd,a)=>{
      const browser=profiles.owner(e);
      if(!browser)throw Error('Untrusted sender.');
      try{return {value:await browser.command(cmd,a)}}catch(err){return {error:String(err.message||err).slice(0,400)}}
    });
    await profiles.open();
  }).catch(err=>{require('electron').dialog.showErrorBox('U Browser could not start',String(err.message));app.exit(1)});
}
