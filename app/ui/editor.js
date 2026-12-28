'use strict';
const request=window.localFiles.request,el=id=>document.getElementById(id);
const buttons=rows=>rows.map(([cmd,label])=>'<button data-action="'+cmd+'">'+label+'</button>').join('');
let record,mode,dirty=false,busy=false,sheets=[],sheet=0,sourceFrames=[];
function status(text,error=false){el('status').textContent=text;el('status').classList.toggle('error',error)}
function changed(){if(!dirty){dirty=true;request('dirty')}status('Unsaved changes')}
async function perform(fn){
  if(busy)return;busy=true;el('stage').inert=true;
  try{await fn()}catch(e){status(String(e.message||e).slice(0,190),true)}
  finally{busy=false;el('stage').inert=false}
}
async function ask(title,fields,note=''){
  const modal=el('modal');el('choiceTitle').textContent=title;
  el('choiceBody').innerHTML=fields.map(([key,label,start,type])=>'<label>'+xml(label)+'<input name="'+key+'" type="'+(type||'text')+'" required maxlength="480" value="'+xml(start)+'"></label>').join('')+'<p>'+xml(note)+'</p>';
  modal.returnValue='';modal.showModal();
  return new Promise(resolve=>modal.addEventListener('close',()=>resolve(modal.returnValue==='ok'?Object.fromEntries(new FormData(modal.querySelector('form'))):null),{once:true}));
}
function formats(options,hint){
  el('format').innerHTML=options.map(option=>{const [k,v]=option.split('|');return '<option value="'+k+'">'+xml(v||k.toUpperCase())+'</option>'}).join('');
  el('info').textContent=hint;
}
function wordArea(paras){
  mode='word';
  const paper=document.createElement('article');paper.id='paper';paper.contentEditable='true';paper.spellcheck=true;
  if(!paras.length)paras=[[]];
  for(const runs of paras){
    const p=document.createElement('p');paper.append(p);
    for(const run of runs){
      const span=document.createElement('span');span.textContent=run.text;
      if(run.b)span.style.fontWeight='bold';if(run.i)span.style.fontStyle='italic';if(run.u)span.style.textDecoration='underline';
      p.append(span);
    }
    if(!p.textContent)p.append(document.createElement('br'));
  }
  el('stage').replaceChildren(paper);
  el('tools').innerHTML=buttons([['bold','Bold'],['italic','Italic'],['underline','Underline'],['undo','Undo'],['redo','Redo'],['removeFormat','Clear formatting'],['print','Print']]);
  formats(['pdf','docx','txt','md'],'Basic text and emphasis. Office copies can lose layout, images and advanced features. PDF export reflows the text.');
}
function runs(){
  const rows=[];let current=[];
  function visit(n,style={}){
    if(n.nodeType===3){current.push({...style,text:n.nodeValue});return}
    if(n.nodeType!==1)return;
    const block=['DIV','P','LI','H1','H2','H3'].includes(n.tagName);
    if(block&&current.length){rows.push(current);current=[]}
    const st={b:style.b||['B','STRONG'].includes(n.tagName)||n.style.fontWeight==='bold',i:style.i||['I','EM'].includes(n.tagName)||n.style.fontStyle==='italic',u:style.u||n.tagName==='U'||n.style.textDecoration.includes('underline')};
    if(n.tagName==='BR'&&n.parentNode.childNodes.length>1){rows.push(current);current=[]}
    for(const child of n.childNodes)visit(child,st);
    if(block){rows.push(current);current=[]}
  }
  for(const child of el('paper').childNodes)visit(child);
  if(current.length||!rows.length)rows.push(current);return rows;
}
function renderSheet(){
  const rows=sheets[sheet].rows;
  const w=Math.max(10,...rows.filter(Boolean).map(r=>r.length)),h=Math.max(36,rows.length);
  if(w>256||h>5000||w*h>80000)throw Error('Use a smaller sheet, up to 80,000 displayed cells.');
  const cell=(x,y)=>{const raw=rows[y]?.[x]??'';return '<td data-x="'+x+'" data-y="'+y+'" contenteditable="plaintext-only" spellcheck="false">'+xml(simpleFormula(raw,rows)??raw)+'</td>'};
  el('stage').className='grid';
  el('stage').innerHTML='<table id="sheet"><thead><tr><th></th>'+Array.from({length:w},(_,x)=>'<th>'+col(x)+'</th>').join('')+'</tr></thead><tbody>'+Array.from({length:h},(_,y)=>'<tr><th>'+(y+1)+'</th>'+Array.from({length:w},(_,x)=>cell(x,y)).join('')+'</tr>').join('')+'</tbody></table>';
  el('tools').innerHTML='<select id="whichSheet" aria-label="Select sheet">'+sheets.map((s,i)=>'<option value="'+i+'" '+(i===sheet?'selected':'')+'>'+xml(s.name)+'</option>').join('')+'</select>'+buttons([['rows','+ Rows'],['column','+ Column'],['sheet','+ Sheet'],['recalc','Recalculate']])+'<span id="coord">A1</span>';
  el('whichSheet').onchange=e=>{sheet=+e.target.value;renderSheet()};
  const cells=el('sheet');
  cells.onfocusin=e=>{
    const c=e.target;if(c.tagName!=='TD')return;
    const {x,y}=c.dataset;c.textContent=rows[y]?.[x]??'';
    el('coord').textContent=col(+x)+(+y+1);
  };
  cells.oninput=e=>{const c=e.target,{x,y}=c.dataset;(rows[y]??=[])[x]=c.textContent};
  cells.onfocusout=e=>{const c=e.target;if(c.tagName!=='TD')return;const n=simpleFormula(c.textContent,rows);if(n!==null)c.textContent=n};
  cells.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();const {x,y}=e.target.dataset;cells.querySelector('[data-x="'+x+'"][data-y="'+(+y+1)+'"]')?.focus()}
  };
  cells.onpaste=e=>{
    const text=e.clipboardData.getData('text/plain');if(!/[\t\n]/.test(text))return;
    e.preventDefault();const {x,y}=e.target.dataset,lines=text.trimEnd().split(/\r?\n/).map(r=>r.split('\t'));
    if(lines.length+Number(y)>5000||lines.some(line=>line.length+Number(x)>256))return status('Paste a smaller range.',true);
    lines.forEach((line,i)=>line.forEach((v,j)=>{(rows[+y+i]??=[])[+x+j]=v}));
    changed();renderSheet();
  };
}
function sheetArea(data){
  mode='sheet';sheets=data;sheet=0;
  renderSheet();formats(['pdf','xlsx','csv','txt','docx'],'Use =SUM(A1:A5), MIN, MAX or AVERAGE. Other formulas become text. Recalculate after edits. CSV and text export the current sheet.');
}
async function textPDF(lines){
  const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);
  const page=()=>doc.addPage([595,842]);
  let p=page(),y=790;
  for(const line of lines){
    const text=String(line??'').replaceAll('\t','    '),chunks=text.match(/.{1,83}(?:\s+|$)|.{1,83}/gu)||[''];
    for(const part of chunks){
      if(y<46){p=page();y=790;if(doc.getPageCount()>400)throw Error('Choose a smaller document.')}
      try{p.drawText(part,{x:44,y,font,size:Math.min(11,505/Math.max(1,font.widthOfTextAtSize(part,1)))})}
      catch{
        const c=document.createElement('canvas');c.width=1540;c.height=60;
        const ctx=c.getContext('2d');ctx.font='33px sans-serif';ctx.fillText(part,0,42,1520);
        p.drawImage(await doc.embedPng(await bitmap(c,'png')),{x:44,y:y-6,width:513,height:20});
      }
      y-=16;
    }
  }
  return doc.save();
}
async function convert(format){
  if(mode==='pdf')return exportPDF(format);
  if(mode==='image'){
    if(format==='ocr')return enc(await recognize(el('picture')));
    if(format==='pdf')return picturesPDF(sourceFrames);
    return bitmap(el('picture'),format==='smaller'?'jpg':format,format==='smaller'?.62:.92);
  }
  let ps,lines;
  if(mode==='word'){
    ps=runs();lines=ps.map(row=>row.map(t=>t.text).join(''));
  }else{
    if(format==='xlsx')return writeSheets(sheets);
    if(format==='csv')return enc(csv(sheets[sheet].rows));
    const tableLines=s=>s.rows.map(row=>Array.from(row||[],v=>simpleFormula(v,s.rows)??v??'').join('\t'));
    lines=format==='pdf'?sheets.flatMap(s=>[s.name,'',...tableLines(s),'']):tableLines(sheets[sheet]);
    ps=Array.from(lines,line=>[{text:line??''}]);
  }
  if(format==='docx')return writeWord(ps);
  if(format==='pdf')return textPDF(lines);
  return enc(lines.join('\n'));
}
async function storeFile(action){
  const exporting=action==='export';
  const format=exporting?el('format').value:mode==='sheet'?(record.kind==='csv'&&sheets.length===1?'csv':'xlsx'):mode==='word'?(['txt','md'].includes(record.kind)?record.kind:'docx'):mode==='image'?'png':'pdf';
  if(format==='compress'&&!await ask('Compress a PDF',[],'Creates a smaller image-based copy if possible. Searchable text, links and interactive fields will be lost.'))return;
  const suffix=({ocr:'txt',compare:'txt',compress:'pdf',split:'zip',jpgs:'zip',pngs:'zip',smaller:'jpg'})[format]||format;
  const data=await convert(format);
  const filename=await request('save',{format:suffix,data,as:action!=='save',export:exporting});
  if(!filename)return status(dirty?'Unsaved changes':'Canceled');
  if(!exporting){
    dirty=false;record.name=filename;record.kind=suffix;el('name').textContent=filename;
  }
  status('Saved '+filename+' · '+Math.ceil(data.byteLength/1024)+' KB'+(dirty?' · Original unsaved':''));
}
async function action(name){
  if(el('commitInk'))throw Error('Apply or cancel your drawing first.');
  if(['save','saveAs','export'].includes(name))return storeFile(name);
  if(name==='print')return request('print');
  if(mode==='pdf')return editPDF(name);
  if(mode==='image'){
    const more=await request('attach',{images:true});if(more.length){
      sourceFrames.push(...more.map(x=>x.data));changed();status(sourceFrames.length+' images for PDF export');
    }
  }
  if(mode==='sheet'){
    const rows=sheets[sheet].rows;
    if(name==='rows')rows.length=Math.min(5000,el('sheet').rows.length+19);
    if(name==='column')(rows[0]??=[]).length=Math.min(256,el('sheet').rows[0].cells.length);
    if(name==='sheet'){
      let i=sheets.length+1;while(sheets.some(r=>r.name==='Sheet'+i))i++;
      sheet=sheets.length;sheets.push({name:'Sheet'+i,rows:[]});
    }
    if(name!=='recalc')changed();renderSheet();
  }
}
async function init(){
  record=await request('init');const {kind,data}=record;
  el('name').textContent=record.name;
  if(kind==='source'||kind==='reader'){
    const area=document.createElement('article');area.className='reader '+kind;area.textContent=record.text;
    el('stage').append(area);el('tools').remove();el('info').textContent=record.label;
    for(const child of document.querySelectorAll('header button,header select'))child.remove();
    return;
  }
  if(kind==='pdf'){
    mode='pdf';
    formats(['jpg|Current page · JPG','png|Current page · PNG','webp|Current page · WebP','jpgs|All pages · JPG ZIP','pngs|All pages · PNG ZIP','compress|Compress PDF','split|Split to PDFs · ZIP','docx|Word · text','xlsx|Excel · extracted cells','pptx|Slides · images','csv','txt','md|Markdown · text','ocr|English OCR · current page','compare|Compare PDF text'],'Click a page to type. Save as preserves your original. Office export uses selectable text or page images.');
    if(data)await setPDF(data,false);
    else{const doc=await PDFDocument.create();doc.addPage([595,842]);await setPDF(await doc.save(),false)}
  }else if(['png','jpg','jpeg','webp'].includes(kind)){
    mode='image';sourceFrames=[data];const canvas=await imageCanvas(data);canvas.id='picture';el('stage').append(canvas);
    formats(['pdf','png','jpg','webp','smaller|Compress to JPG','ocr|English OCR · text'],'Additional images are used in the PDF export. Images use a white background and up to 5,200 pixels per side.');
    el('tools').innerHTML=buttons([['attach','Add more images to PDF']]);
  }else if(['xlsx','csv'].includes(kind))sheetArea(kind==='xlsx'&&data?readSheets(data):[{name:'Sheet1',rows:data?fromCsv(dec(data)):[]}]);
  else if(kind==='docx')wordArea(data?readWord(data):[]);
  else{
    if(data.length>10000000)throw Error('Select a smaller text file.');
    let text=kind==='pptx'?readSlides(data).join('\n\n'):dec(data);
    if(kind==='html'){
      const t=document.createElement('template');t.innerHTML=text;t.content.querySelectorAll('script,style,noscript').forEach(x=>x.remove());
      for(const e of t.content.querySelectorAll('p,li,h1,h2,h3,br,div'))e.append('\n');
      text=t.content.textContent;
    }
    wordArea(text.split(/\r?\n/).map(text=>[{text}]));
  }
  status('On this PC');document.body.dataset.ready=mode;
}
document.addEventListener('drop',e=>e.preventDefault());
el('stage').addEventListener('input',changed);
el('stage').addEventListener('paste',e=>{
  if(mode==='word'){e.preventDefault();document.execCommand('insertText',false,e.clipboardData.getData('text/plain'))}
});
document.addEventListener('keydown',e=>{
  if(el('commitInk'))return;
  if(mode&&e.ctrlKey&&e.key.toLowerCase()==='s'){e.preventDefault();perform(()=>storeFile(e.shiftKey?'saveAs':'save'))}
});
document.addEventListener('mousedown',e=>{if(mode==='word'&&e.target.closest('nav button'))e.preventDefault()});
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-action]');if(!btn||!mode)return;
  const cmd=btn.dataset.action;
  if(mode==='word'&&['bold','italic','underline','undo','redo','removeFormat'].includes(cmd)){
    el('paper').focus();document.execCommand(cmd);return;
  }
  perform(()=>action(cmd));
});
perform(init);
