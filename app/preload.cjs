const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('vey',{
  send:(cmd,arg)=>ipcRenderer.invoke('vey',cmd,arg),
  listen:callback=>ipcRenderer.on('update',(_,msg)=>callback(msg))
});
