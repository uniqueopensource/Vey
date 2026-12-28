'use strict';
const {dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
module.exports=async function editTests(v,root,ok){
  const save=dialog.showSaveDialog,open=dialog.showOpenDialog;
  let dest,reader;
  try{
    dialog.showSaveDialog=async()=>({filePath:dest});
    dialog.showOpenDialog=async()=>({filePaths:[reader]});
    async function launch(kind,expected){
      await v.command('editor',{kind});
      const tab=v.current;assert.ok(tab.editor);
      const w=tab.view.webContents;
      const js=code=>w.executeJavaScript(code);
      for(let i=0;i<65;i++){
        const info=await js('[document.body.dataset.ready,document.getElementById("status")?.textContent]');
        if(info[0]===expected)return js;
        if(i===64)throw Error('Opening '+expected+' failed: '+info.join(' '));
        await sleep(110);
      }
    }
    async function shot(name){
      if(!process.env.VEY_SHOTS)return;
      await sleep(160);
      const picture=await v.current.view.webContents.capturePage();
      fs.writeFileSync(path.join(process.env.VEY_SHOTS,name+'.png'),picture.toPNG());
    }
    let js=await launch('newDoc','word');
    dest=path.join(root,'record.docx');
    await js('el("paper").innerHTML="<p><b>Green</b> blue</p><p>Second line</p>";changed();storeFile("save")');
    ok(fs.existsSync(dest)&&!v.current.dirty,'new Word document saved with native picker');
    await js('el("paper").firstChild.append(" and yellow");changed();storeFile("save")');
    v.close(v.current);reader=dest;js=await launch('openEditor','word');
    ok(await js('el("paper").innerText.includes("and yellow") && runs()[0][0].b'),'Word file reopened with saved changes and emphasis');
    dest=path.join(root,'report.pdf');
    await js('el("format").value="pdf";storeFile("export")');
    ok(fs.readFileSync(dest).subarray(0,4).toString()==='%PDF','Word to PDF export created a PDF');
    v.close(v.current);reader=dest;
    js=await launch('openEditor','pdf');
    ok(await js('pdfText(preview).then(p=>p[0].includes("and yellow"))'),'PDF.js reopened Word export with selectable text');
    await js('editPDF("blank")');await js('editPDF("numbers")');
    ok(await js('preview.numPages===2 && pdfUndo.length===2'),'PDF add page and numbering');
    await js('editPDF("undo")');await js('editPDF("redo")');await js('editPDF("prev")');
    await shot('pdf');
    await js('window.addText=editPDF("text",{x:40,y:340});void 0');
    await js('document.querySelector("#choiceBody input").value="Local edits";document.getElementById("modal").close("ok");window.addText');
    ok(await js('pdfText(preview).then(p=>p[0].includes("Local edits"))'),'PDF text added at requested point');
    dest=path.join(root,'edited.pdf');await js('storeFile("saveAs")');
    ok(fs.existsSync(dest)&&!v.current.dirty,'PDF Save as keeps original file');
    const tests=await js('(async()=>{const results={};for(const kind of ["jpg","png","webp","jpgs","pngs","docx","txt","csv","xlsx","pptx","split","md"]){const data=await convert(kind);results[kind]=data?.length||0}return results})()');
    ok(Object.values(tests).every(n=>n>0),'PDF to images, image ZIP, documents, slides, text and individual page PDFs');
    ok(await js('(async()=>{const jpg=await convert("jpg");const doc=await PDFDocument.load(await picturesPDF([jpg,jpg]));return doc.getPageCount()===2})()'),'multiple pictures to one PDF');
    const ocr=await js('(async()=>{const c=document.createElement("canvas");c.width=700;c.height=130;const x=c.getContext("2d");x.fillStyle="white";x.fillRect(0,0,700,130);x.fillStyle="black";x.font="64px Arial";x.fillText("LOCAL TEST",32,88);return recognize(c)})()');
    ok(ocr.includes('LOCAL')&&ocr.includes('TEST'),'English OCR from bundled data');
    v.close(v.current);reader=dest;js=await launch('openEditor','pdf');
    ok(await js('pdfText(preview).then(p=>p.length===2&&p[0].includes("Local edits"))'),'reopen edited PDF after Save as');
    ok(await js('(async()=>{const src=await takePages(pdfData,"2,1");return (await PDFDocument.load(src)).getPageCount()===2})()'),'reorder PDF pages by range');
    ok(await js('(async()=>{const c=document.createElement("canvas");c.width=1200;c.height=1000;const x=c.getContext("2d"),pixels=x.createImageData(c.width,c.height);for(let i=0;i<pixels.data.length;i+=4){pixels.data[i]=(i*17)%241;pixels.data[i+1]=(i>>6)%255;pixels.data[i+2]=Math.floor(256*Math.random());pixels.data[i+3]=255}x.putImageData(pixels,0,0);const doc=await PDFDocument.create(),img=await doc.embedPng(await bitmap(c,"png"));doc.addPage([600,500]).drawImage(img,{x:0,y:0,width:600,height:500});await setPDF(await doc.save(),false);const reduced=await convert("compress");return reduced.length<pdfData.length&&(await PDFDocument.load(reduced)).getPageCount()===1})()'),'compression reduced image-heavy PDF and output reopened');
    v.close(v.current);
    js=await launch('newSheet','sheet');
    dest=path.join(root,'numbers.xlsx');
    await js('sheets[0].rows=[["Units","Price"],["12","4"],["7","3"],["=SUM(A2:A3)"]];changed();storeFile("save")');
    v.close(v.current);reader=dest;js=await launch('openEditor','sheet');
    ok(await js('sheets[0].rows[3][0]==="=SUM(A2:A3)"&&document.querySelector("[data-y=\\"3\\"][data-x=\\"0\\"]").textContent==="19"'),'spreadsheet cell and SUM formula survive save and reopen');
    await shot('sheet');
    ok(await js('(async()=>fromCsv(dec(await convert("csv")))[0][0]==="Units"&&(await PDFDocument.load(await convert("pdf"))).getPageCount()===1)()'),'Excel to CSV and PDF');
    v.close(v.current);
    const {save:saveLocal}=require('../app/editor.cjs');
    await assert.rejects(saveLocal(dest,Buffer.from('abc'),'stale'),/changed/);
    ok(fs.statSync(dest).size>3,'external modification protection');
  }finally{dialog.showSaveDialog=save;dialog.showOpenDialog=open}
};
