'use strict';
const {PDFDocument,StandardFonts,rgb,degrees}=PDFLib;
let preview,num=1,pdfData,pdfUndo=[],pdfFuture=[];
const tasks=new WeakMap();
const binary=d=>new Uint8Array(d);
async function bitmap(canvas,kind='jpg',quality=.89){
  const mime=kind==='jpg'?'image/jpeg':'image/'+kind;
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,quality));
  if(!blob||blob.type!==mime)throw Error('Unable to encode this image.');
  return new Uint8Array(await blob.arrayBuffer());
}
async function imageCanvas(bytes,maxDimension=5200){
  const source=await createImageBitmap(new Blob([bytes]));
  const scale=Math.min(1,maxDimension/Math.max(source.width,source.height));
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(source.width*scale);canvas.height=Math.ceil(source.height*scale);
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(source,0,0,canvas.width,canvas.height);source.close();return canvas;
}
async function picturesPDF(pictures){
  const doc=await PDFDocument.create();
  for(const bytes of pictures){
    const canvas=await imageCanvas(bytes);
    const img=await doc.embedJpg(await bitmap(canvas));
    const k=Math.min(1,920/Math.max(img.width,img.height));
    const width=k*img.width,height=k*img.height;
    doc.addPage([width,height]).drawImage(img,{x:0,y:0,width,height});
  }
  return doc.save();
}
function range(spec,count){
  const nums=[];
  for(const part of spec.split(',')){
    const m=/^\s*(\d+)(?:\s*-\s*(\d+))?\s*$/.exec(part);
    if(!m)throw Error('Use page numbers, for example 1,3-5 or 5-1.');
    const a=+m[1],b=+(m[2]||a);
    if(Math.min(a,b)<1||Math.max(a,b)>count)throw Error('Page outside this document.');
    for(let i=a;;i+=a<=b?1:-1){
      nums.push(i-1);if(nums.length>500)throw Error('Process up to 500 pages.');
      if(i===b)break;
    }
  }
  return nums;
}
async function takePages(bytes,spec){
  const src=await PDFDocument.load(bytes),out=await PDFDocument.create();
  for(const page of await out.copyPages(src,range(spec,src.getPageCount())))out.addPage(page);
  return out.save();
}
async function parsePDF(bytes){
  const lib=await import('./vendor/pdf.mjs');
  lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/worker.mjs',location.href).href;
  const base=new URL('./vendor/',location.href).href;
  const task=lib.getDocument({data:bytes.slice(),isEvalSupported:false,stopAtErrors:false,maxImageSize:24000000,standardFontDataUrl:base+'standard_fonts/',cMapUrl:base+'cmaps/',cMapPacked:true,wasmUrl:base+'wasm/'});
  try{const doc=await task.promise;tasks.set(doc,task);return doc}catch(e){await task.destroy?.();throw Error(e.name==='PasswordException'?'Open an unencrypted copy.':'This PDF could not be opened.')}
}
async function pageImage(doc,index,zoom=1.65){
  const p=await doc.getPage(index),vp=p.getViewport({scale:1});
  const scale=Math.min(zoom,4800/Math.max(vp.width,vp.height),Math.sqrt(15000000/(vp.width*vp.height)));
  const viewport=p.getViewport({scale});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
  await p.render({canvasContext:canvas.getContext('2d'),viewport,background:'white'}).promise;
  p.cleanup();return {canvas,viewport};
}
async function drawPDF(){
  const doc=preview,at=num;
  const {canvas,viewport}=await pageImage(doc,at);
  if(doc!==preview||at!==num)return;
  canvas.className='page';canvas.title='Click to add text here';
  canvas.addEventListener('click',e=>{
    const bounds=canvas.getBoundingClientRect();
    const [x,y]=viewport.convertToPdfPoint((e.clientX-bounds.left)*canvas.width/bounds.width,(e.clientY-bounds.top)*canvas.height/bounds.height);
    perform(()=>editPDF('text',{x,y}));
  });
  el('stage').replaceChildren(canvas);
  el('tools').innerHTML=buttons([['prev','‹'],['next','›']])+'<span>'+num+' / '+preview.numPages+'</span>'+buttons([['text','Add text'],['draw','Draw / sign'],['blank','+ Page'],['merge','Merge'],['organize','Extract / reorder'],['delete','Delete'],['rotate','Rotate'],['crop','Crop'],['numbers','Number'],['watermark','Watermark'],['undo','Undo'],['redo','Redo']]);
  for(const [name,off] of [['prev',num===1],['next',num===preview.numPages],['undo',!pdfUndo.length],['redo',!pdfFuture.length]])el('tools').querySelector('[data-action="'+name+'"]').disabled=off;
}
async function setPDF(bytes,saveUndo=true){
  if(bytes.length>64000000)throw Error('PDF exceeds the 64 MB editing limit.');
  const next=await parsePDF(bytes);
  if(saveUndo&&pdfData){
    pdfUndo.push(pdfData);pdfFuture=[];
    while(pdfUndo.length>10||pdfUndo.length>1&&pdfUndo.reduce((a,r)=>a+r.byteLength,0)>64000000)pdfUndo.shift();
    changed();
  }
  if(preview)await tasks.get(preview)?.destroy?.();
  pdfData=bytes;preview=next;
  num=Math.min(Math.max(num,1),next.numPages);
  await drawPDF();
}
async function editPDF(action,point){
  if(action==='draw')return markup();
  if(action==='prev'||action==='next'){num+=action==='prev'?-1:1;await drawPDF();el('stage').scrollTop=0;return}
  if(action==='undo'||action==='redo'){
    const past=action==='undo'?pdfUndo:pdfFuture;
    if(past.length){(action==='undo'?pdfFuture:pdfUndo).push(pdfData);await setPDF(past.pop(),false);changed()}return;
  }
  if(action==='organize'){
    const r=await ask('Choose pages',[['pages','Pages in output order','1-'+preview.numPages]],'Use 3,1-2 to reorder, or 2-4 to keep only those pages. Save as to create an extract.');
    if(r)await setPDF(await takePages(pdfData,r.pages));return;
  }
  const doc=await PDFDocument.load(pdfData),p=doc.getPage(num-1);
  if(action==='text'||action==='watermark'){
    const watermark=action==='watermark';
    const r=await ask(watermark?'Watermark all pages':'Add text',[['text','Text', ''],['size','Font size (6–96)',watermark?'38':'15','number']],watermark?'Adds a light diagonal label.':'Click a spot on the page to position text precisely.');
    if(!r)return;
    const size=Math.max(6,Math.min(96,Number(r.size)||15));
    const font=await doc.embedFont(StandardFonts.Helvetica);
    for(const page of watermark?doc.getPages():[p]){
      const x=point?.x??page.getWidth()*.11,y=point?.y??page.getHeight()*(watermark?.40:.82);
      try{page.drawText(r.text,{x,y,font,size,opacity:watermark?.22:1,rotate:degrees(watermark?34:0),color:rgb(.09,.13,.22)})}
      catch{throw Error('Use text supported by the standard PDF Latin font.')}
    }
  }else if(action==='rotate')p.setRotation(degrees((p.getRotation().angle+90)%360));
  else if(action==='delete'){
    if(doc.getPageCount()===1)throw Error('Keep at least one page.');
    doc.removePage(num-1);
  }else if(action==='crop'){
    const r=await ask('Crop this page',[['margin','Trim each edge in points','18','number']],'Crops the visible page only. Hidden content can still be recovered.');
    if(!r)return;
    const m=Number(r.margin),b=p.getCropBox();
    if(m<1||2*m>=Math.min(b.width,b.height))throw Error('Choose a smaller positive margin.');
    p.setCropBox(b.x+m,b.y+m,b.width-2*m,b.height-2*m);
  }else if(action==='numbers'){
    for(const [i,page] of doc.getPages().entries())page.drawText(String(i+1),{size:10,x:page.getWidth()/2,y:18});
  }else if(action==='blank'){doc.insertPage(num,[595,842]);num++}
  else if(action==='merge'){
    const more=await request('attach');if(!more.length)return;
    for(const entry of more){
      const src=await PDFDocument.load(entry.data);
      if(src.getPageCount()+doc.getPageCount()>500)throw Error('Merge up to 500 pages.');
      for(const page of await doc.copyPages(src,src.getPageIndices()))doc.addPage(page);
    }
  }else throw Error('Unknown PDF operation.');
  await setPDF(await doc.save());
}
async function pdfText(doc){
  const pages=[];let n=0;
  for(let i=1;i<=doc.numPages;i++){
    const page=await doc.getPage(i),items=(await page.getTextContent()).items;
    const lines=[];let lastY,prevEnd;
    for(const t of items){
      if(!t.str)continue;
      const y=t.transform[5],x=t.transform[4];
      if(!lines.length||Math.abs(y-lastY)>3)lines.push('');
      else if(prevEnd&&x-prevEnd>12)lines[lines.length-1]+='\t';
      else if(prevEnd&&x-prevEnd>1)lines[lines.length-1]+=' ';
      lines[lines.length-1]+=t.str;lastY=y;prevEnd=x+t.width;
      if((n+=t.str.length)>2000000)throw Error('Extract fewer pages first.');
    }
    pages.push(lines.join('\n'));page.cleanup();
  }
  if(!pages.some(v=>v.trim()))throw Error('No selectable text. This document may need OCR.');
  return pages;
}
async function exportPDF(choice){
  if(choice==='pdf')return pdfData;
  if(choice==='ocr')return enc(await recognize((await pageImage(preview,num,2)).canvas));
  if(choice==='compare')return compareText();
  if(['docx','xlsx','txt','csv','md'].includes(choice)){
    const pages=await pdfText(preview),text=pages.join('\n\n');
    if(choice==='docx')return writeWord(text.split('\n').map(line=>[{text:line}]));
    const rows=text.split('\n').map(line=>line.split('\t'));
    if(choice==='xlsx')return writeSheets([{name:'Extract',rows}]);
    return enc(choice==='csv'?csv(rows):text);
  }
  if(['jpg','png','webp'].includes(choice))return bitmap((await pageImage(preview,num,2)).canvas,choice);
  if(preview.numPages>150)throw Error('Select up to 150 pages per batch.');
  const compressed=choice==='compress',result=await PDFDocument.create(),files={},slides=[];
  const source=choice==='split'?await PDFDocument.load(pdfData):null;
  let size=0;
  for(let i=1;i<=preview.numPages;i++){
    status('Processing page '+i+' of '+preview.numPages);
    const label='Page-'+String(i).padStart(3,'0');
    if(source){
      const doc=await PDFDocument.create();
      doc.addPage((await doc.copyPages(source,[i-1]))[0]);
      const bytes=files[label+'.pdf']=await doc.save();size+=bytes.length;
    }else{
      const {canvas}=await pageImage(preview,i,compressed?1.25:2);
      const bytes=await bitmap(canvas,choice==='pngs'?'png':'jpg',compressed?.63:.9);size+=bytes.length;
      if(compressed){
        const dim=(await preview.getPage(i)).getViewport({scale:1});
        const img=await result.embedJpg(bytes);
        result.addPage([dim.width,dim.height]).drawImage(img,{x:0,y:0,width:dim.width,height:dim.height});
      }else if(choice==='pptx')slides.push({bytes,w:canvas.width,h:canvas.height});
      else files[label+(choice==='pngs'?'.png':'.jpg')]=bytes;
      canvas.width=canvas.height=1;
    }
    if(size>112000000)throw Error('Export a smaller batch of pages.');
  }
  if(compressed){
    const bytes=await result.save();
    if(bytes.length>=pdfData.length)throw Error('The original is already smaller. No file changed.');
    return bytes;
  }
  if(choice==='pptx')return writeSlides(slides);
  return fflate.zipSync(files,{level:1});
}

async function recognize(image){
  const base=new URL('./vendor/',location.href).href;
  let worker,timer;
  status('Reading English text on this PC…');
  const process=async()=>{
    worker=await Tesseract.createWorker('eng',1,{
      workerPath:base+'ocr-worker.js',corePath:base+'ocr-core.js',langPath:base.replace(/\/$/,''),
      cacheMethod:'none',workerBlobURL:false,gzip:true
    });
    const result=await worker.recognize(image);
    const text=result.data.text.trim();
    if(!text)throw Error('No English text recognized. Try a clearer image.');
    return text;
  };
  try{return await Promise.race([process(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Local OCR timed out. Try a smaller page.')),70000)})])}
  finally{clearTimeout(timer);await worker?.terminate()}
}
async function markup(){
  const current=el('stage').querySelector('canvas');
  if(!current)return;
  const copy=document.createElement('canvas');
  copy.width=current.width;copy.height=current.height;copy.className='page';
  const ctx=copy.getContext('2d');ctx.drawImage(current,0,0);
  copy.style.touchAction='none';copy.style.cursor='crosshair';
  current.replaceWith(copy);
  const bar=el('tools');
  bar.innerHTML='<span>Draw on this page</span><select id="marktype"><option value="ink">Ink / signature</option><option value="highlight">Highlight</option><option value="block">Black rectangle</option></select><button id="commitInk" class="dark">Apply drawing</button><button id="cancelInk">Cancel</button>';
  status('This page becomes an image. A drawing has no digital certificate.');
  const pos=e=>{const r=copy.getBoundingClientRect();return [(e.clientX-r.left)*copy.width/r.width,(e.clientY-r.top)*copy.height/r.height]};
  let from,saved;
  copy.onpointerdown=e=>{
    from=pos(e);copy.setPointerCapture(e.pointerId);
    if(el('marktype').value!=='ink')saved=ctx.getImageData(0,0,copy.width,copy.height);
    ctx.beginPath();ctx.moveTo(...from);ctx.strokeStyle='#122763';ctx.lineWidth=3;ctx.lineCap='round';
  };
  copy.onpointermove=e=>{
    if(!from)return;
    const [x,y]=pos(e);
    if(saved){
      ctx.putImageData(saved,0,0);ctx.fillStyle=el('marktype').value==='block'?'#000':'rgba(255,222,35,.4)';
      ctx.fillRect(...from,x-from[0],y-from[1]);
    }else{ctx.lineTo(x,y);ctx.stroke()}
  };
  copy.onpointerup=copy.onpointercancel=()=>{from=null;saved=null};
  el('cancelInk').onclick=()=>perform(async()=>{await drawPDF();status(dirty?'Unsaved changes':'On this PC')});
  el('commitInk').onclick=()=>perform(async()=>{
    const input=await PDFDocument.load(pdfData),doc=await PDFDocument.create();
    const dim=(await preview.getPage(num)).getViewport({scale:1});
    for(let i=0;i<input.getPageCount();i++){
      if(i===num-1){
        const img=await doc.embedPng(await bitmap(copy,'png'));
        doc.addPage([dim.width,dim.height]).drawImage(img,{x:0,y:0,width:dim.width,height:dim.height});
      }else doc.addPage((await doc.copyPages(input,[i]))[0]);
    }
    await setPDF(await doc.save());
  });
}
async function compareText(){
  const [other]=await request('attach');
  if(!other)return;
  const doc=await parsePDF(other.data);
  try{
    const a=await pdfText(preview),b=await pdfText(doc),lines=[];
    for(let i=0;i<Math.max(a.length,b.length);i++){
      if(a[i]===b[i])continue;
      const before=(a[i]||'').split('\n'),after=(b[i]||'').split('\n');
      lines.push('Page '+(i+1));
      for(let j=0;j<Math.max(before.length,after.length);j++)if(before[j]!==after[j])lines.push('− '+(before[j]??''),'+ '+(after[j]??''));
    }
    return enc(lines.length?lines.join('\n'):'No differences in extracted text.');
  }finally{await tasks.get(doc)?.destroy?.()}
}
