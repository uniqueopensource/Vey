'use strict';
const {ipcMain,dialog,WebContentsView,app}=require('electron');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {cut}=require('./policy.cjs');
const editorURL='vey://shell/editor.html',handles=new WeakMap();
const inputs=['pdf','docx','xlsx','pptx','txt','md','html','csv','jpg','jpeg','png','webp'];
const outputs=['pdf','docx','xlsx','pptx','txt','md','csv','jpg','png','webp','zip'];
const max=64*1024*1024;
const ext=file=>path.extname(file).slice(1).toLowerCase();
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function read(file){
  const info=await fs.promises.lstat(file);
  if(!info.isFile()||info.size>max||!inputs.includes(ext(file)))throw Error('Select a supported local file up to 64 MB.');
  const data=await fs.promises.readFile(file);
  return {kind:ext(file),name:path.basename(file),data:new Uint8Array(data)};
}
async function save(file,bytes,expected){
  if(!outputs.includes(ext(file))||!(bytes instanceof Uint8Array)||!bytes.length||bytes.length>max*2)throw Error('Invalid output or larger than 128 MB.');
  const temp=path.join(path.dirname(file),'.u-'+crypto.randomUUID()+'.tmp');
  try{
    await fs.promises.writeFile(temp,bytes,{flag:'wx',mode:0o600});
    if(expected&&(!fs.existsSync(file)||expected!==sha((await read(file)).data)))throw Error('The original changed on disk. Use Save as to keep both versions.');
    await fs.promises.rename(temp,file);
    return sha(bytes);
  }finally{await fs.promises.rm(temp,{force:true}).catch(()=>{})}
}
async function pick(win,formats=inputs,multiple=false){
  const answer=await dialog.showOpenDialog(win,{properties:multiple?['openFile','multiSelections']:['openFile'],filters:[{name:'Supported files',extensions:formats}]});
  if(answer.canceled)return [];
  if(answer.filePaths.length>24||answer.filePaths.some(file=>!formats.includes(ext(file))))throw Error('Choose up to 24 supported files.');
  return answer.filePaths;
}
ipcMain.handle('u-editor',async(e,op,a={})=>{
  const h=handles.get(e.sender);
  if(!h||e.senderFrame!==e.sender.mainFrame||e.senderFrame.url!==editorURL||!h.b.live||h.b.exiting)throw Error('Untrusted editor.');
  const {b,t}=h;
  if(op==='init')return h.initial;
  if(op==='dirty'){t.dirty=true;b.broadcast();return}
  if(h.busy||t!==b.current||h.viewer)throw Error('Return to the active document first.');
  h.busy=true;
  try{
    if(op==='attach'){
      const files=await pick(b.window,a.images?['png','jpg','jpeg','webp']:['pdf'],true);
      let size=0;const rows=[];
      for(const file of files){const r=await read(file);if((size+=r.data.length)>max)throw Error('Combined inputs exceed 64 MB.');rows.push(r)}
      return rows;
    }
    if(op==='print'){e.sender.print();return}
    if(op!=='save'||!outputs.includes(a.format))throw Error('Choose an export format.');
    const same=!a.export;
    let dest=!a.as&&same&&h.allowSave?h.file:null;
    if(!dest){
      const leaf=path.parse(h.initial.name).name+(same&&!h.allowSave&&h.file?' - edited':'')+'.'+a.format;
      const choice=await dialog.showSaveDialog(b.window,{defaultPath:path.join(app.getPath('documents'),leaf),filters:[{name:a.format.toUpperCase(),extensions:[a.format]}]});
      if(choice.canceled)return null;
      dest=choice.filePath;
      if(ext(dest)!==a.format)throw Error('Save the file with the selected extension.');
    }
    if(!b.live||b.exiting||!b.tabs.includes(t))throw Error('Document closed.');
    const hash=await save(dest,Buffer.from(a.data),dest===h.file?h.hash:null);
    if(same){
      h.allowSave=true;h.file=dest;h.hash=hash;
      h.initial.kind=a.format;t.title=h.initial.name=path.basename(dest);h.initial.data=a.data;t.dirty=false;b.broadcast();
    }
    return path.basename(dest);
  }finally{h.busy=false}
});
async function open(b,kind,prefs,viewer){
  let file,initial;
  if(viewer)initial=viewer;
  else if(kind==='openEditor'){
    [file]=await pick(b.window);if(!file)return;
    initial=await read(file);
  }else{
    const format={newDoc:'docx',newSheet:'xlsx',newPDF:'pdf'}[kind];
    if(!format)throw Error('Choose a file type.');
    initial={kind:format,name:'Untitled.'+format};
  }
  if(!b.live||b.exiting)return;
  const t=b.add();t.editor=true;t.title=cut(initial.name,128);
  const view=t.view=new WebContentsView({webPreferences:{...prefs,spellcheck:false,preload:path.join(__dirname,'editor-preload.cjs')}});
  view.setVisible(false);b.window.contentView.addChildView(view);
  const w=view.webContents;
  handles.set(w,{b,t,initial,viewer:!!viewer,file,allowSave:!file||['pdf','txt','md'].includes(initial.kind),hash:file?sha(initial.data):null});
  w.setWindowOpenHandler(()=>({action:'deny'}));
  w.on('will-navigate',e=>e.preventDefault());
  w.on('before-input-event',(e,k)=>{
    if(k.type==='keyDown'&&k.control&&['w','l','t','tab'].includes(k.key.toLowerCase()))b.keyboard(e,k);
  });
  w.on('render-process-gone',()=>{t.dirty=false;b.close(t);b.event('toast','File view closed unexpectedly. Unsaved edits may be lost.')});
  b.layout();b.broadcast();
  try{await w.loadURL(editorURL);if(b.current===t)w.focus()}catch{b.close(t);throw Error('Could not open the file editor.')}
}
module.exports={open,read,save};
