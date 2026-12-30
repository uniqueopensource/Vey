'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('localFiles',{request:(op,arg)=>ipcRenderer.invoke('u-editor',op,arg)});
