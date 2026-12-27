'use strict';
const {app,ipcMain,Menu}=require('electron');
const path=require('node:path'),fs=require('node:fs');
const {Vey}=require('./browser.cjs');
app.setName('U Browser');app.setAppUserModelId('UniqueOSS.Vey');
const dir=path.join(app.getPath('appData'),'Vey');
fs.mkdirSync(dir,{recursive:true,mode:0o700});app.setPath('userData',dir);
if(process.platform==='win32'&&!app.requestSingleInstanceLock())app.quit();
else{
  const browser=new Vey(dir);
  app.on('second-instance',()=>{if(browser.live){if(browser.window.isMinimized())browser.window.restore();browser.window.focus()}});
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',()=>{if(!browser.live&&!browser.exiting)browser.shutdown()});
  app.whenReady().then(async()=>{
    Menu.setApplicationMenu(null);
    ipcMain.handle('vey',async(e,cmd,a)=>{
      if(!browser.isShell(e))throw Error('Untrusted sender.');
      try{return {value:await browser.command(cmd,a)}}catch(err){return {error:String(err.message||err).slice(0,400)}}
    });
    await browser.start();
  }).catch(err=>{require('electron').dialog.showErrorBox('U Browser could not start',String(err.message));app.exit(1)});
}
