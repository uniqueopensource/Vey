'use strict';
// Narrow, local OOXML readers and writers. No macros, external relationships,
// document scripts or formula programs are executed when a file is loaded.
const enc=s=>new TextEncoder().encode(s),dec=b=>new TextDecoder().decode(b);
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[<>&"']/g,x=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[x]));
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const types='application/vnd.openxmlformats-officedocument.';
const wordNS='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const sheetNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const headXML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
function rels(rows){
  return headXML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+rows.map(([kind,target],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/'+kind+'" Target="'+xml(target)+'"/>').join('')+'</Relationships>';
}
function pack(main,files,overrides){
  const meta=headXML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/>'+
    Object.entries(overrides).map(([key,type])=>'<Override PartName="/'+xml(key)+'" ContentType="'+types+type+'+xml"/>').join('')+'</Types>';
  const archive={'[Content_Types].xml':enc(meta),'_rels/.rels':enc(rels([['officeDocument',main]]))};
  for(const [key,value] of Object.entries(files))archive[key]=typeof value==='string'?enc(value):value;
  return fflate.zipSync(archive,{level:5});
}
function unpack(data){
  let size=0,count=0;
  const files=fflate.unzipSync(data,{filter:f=>{
    if(!/^(?:word\/document|xl\/(?:workbook|sharedStrings|worksheets\/sheet\d+)|ppt\/slides\/slide\d+)\.xml$|^xl\/_rels\/workbook\.xml\.rels$/.test(f.name))return false;
    if(++count>300||(size+=f.originalSize)>32000000||f.originalSize>16000000)throw Error('This document is too large for the editor.');
    return true;
  }});
  return key=>{
    if(!files[key])throw Error('Unsupported document structure.');
    const raw=dec(files[key]);if(/<!DOCTYPE|<!ENTITY/i.test(raw))throw Error('This file requires unsupported XML features.');
    const d=new DOMParser().parseFromString(raw,'application/xml');
    if(d.querySelector('parsererror'))throw Error('The document XML is damaged.');
    return d;
  };
}
const findTags=(d,tag)=>Array.from(d.getElementsByTagNameNS('*',tag));
const wordsIn=(p,tag='t')=>findTags(p,tag).map(t=>t.textContent).join('');
function readWord(data){
  return findTags(unpack(data)('word/document.xml'),'p').map(p=>findTags(p,'r').map(r=>({
    text:Array.from(r.children).map(t=>t.localName==='t'?t.textContent:t.localName==='br'?'\n':t.localName==='tab'?'\t':'').join(''),
    b:!!findTags(r,'b').length,i:!!findTags(r,'i').length,u:!!findTags(r,'u').length
  })));
}
function writeWord(paragraphs){
  const body=paragraphs.map(runs=>'<w:p>'+runs.map(r=>'<w:r><w:rPr>'+(r.b?'<w:b/>':'')+(r.i?'<w:i/>':'')+(r.u?'<w:u w:val="single"/>':'')+'</w:rPr>'+String(r.text).split('\n').map(line=>'<w:t xml:space="preserve">'+xml(line)+'</w:t>').join('<w:br/>')+'</w:r>').join('')+'</w:p>').join('');
  const doc=headXML+'<w:document xmlns:w="'+wordNS+'"><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1080" w:left="1080" w:bottom="1080" w:right="1080"/></w:sectPr></w:body></w:document>';
  return pack('word/document.xml',{'word/document.xml':doc},{'word/document.xml':'wordprocessingml.document.main'});
}
function col(n){let s='';for(++n;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s}
function indexOfCol(s){return [...s].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1}
function readSheets(data){
  const open=unpack(data),work=open('xl/workbook.xml'),refs=findTags(open('xl/_rels/workbook.xml.rels'),'Relationship');
  let shared=[];if(refs.some(x=>x.getAttribute('Type')?.endsWith('/sharedStrings')))shared=findTags(open('xl/sharedStrings.xml'),'si').map(x=>wordsIn(x));
  return findTags(work,'sheet').map(sheet=>{
    const target=refs.find(r=>r.getAttribute('Id')===sheet.getAttributeNS(office,'id'))?.getAttribute('Target');
    if(!target)throw Error('Worksheet unavailable.');
    const doc=open(target.startsWith('/')?target.slice(1):'xl/'+target);
    const rows=[];
    for(const c of findTags(doc,'c')){
      const [,letter,number]=/^([A-Z]+)(\d+)$/.exec(c.getAttribute('r'))||[];
      if(!letter)continue;
      const x=indexOfCol(letter),y=Number(number)-1;
      if(x>=256||y<0||y>=5000)throw Error('Sheets support up to 5,000 rows and 256 columns.');
      const val=wordsIn(c,'v'),kind=c.getAttribute('t'),formula=wordsIn(c,'f');
      (rows[y]??=[])[x]=formula?'='+formula:kind==='s'?shared[Number(val)]??'':kind==='inlineStr'?wordsIn(c):val;
    }
    return {name:sheet.getAttribute('name'),rows};
  });
}
function simpleFormula(value,rows){
  const match=/^=(SUM|AVERAGE|MIN|MAX)\(([A-Z]{1,2})(\d{1,4}):([A-Z]{1,2})(\d{1,4})\)$/i.exec(String(value).toUpperCase());
  if(!match)return null;
  const [,fn,a,b,c,d]=match,start=indexOfCol(a),end=indexOfCol(c),nums=[];
  if(Number(d)>5000||end>255||(+d-b+1)*(end-start+1)>50000)return null;
  for(let y=b-1;y<+d;y++)for(let x=start;x<=end;x++){
    const n=rows[y]?.[x];if(n!=null&&n!==''&&Number.isFinite(+n))nums.push(+n);
  }
  const total=nums.reduce((s,n)=>s+n,0);
  return !nums.length?0:fn==='SUM'?total:fn==='AVERAGE'?total/nums.length:fn==='MIN'?Math.min(...nums):Math.max(...nums);
}
function writeSheets(sheets){
  const main='xl/workbook.xml',parts={},content={[main]:'spreadsheetml.sheet.main'};
  const document=sheets.map((sh,i)=>{
    const file='xl/worksheets/sheet'+(i+1)+'.xml';content[file]='spreadsheetml.worksheet';
    const text=sh.rows.map((row,y)=>!row?'':'<row r="'+(y+1)+'">'+row.map((v,x)=>{
      if(v==null||v==='')return '';
      const tag='<c r="'+col(x)+(y+1)+'"';
      const calc=simpleFormula(v,sh.rows);
      if(calc!==null)return tag+'><f>'+xml(v.slice(1).toUpperCase())+'</f><v>'+calc+'</v></c>';
      if(/^-?(?:0|[1-9]\d{0,13})(?:\.\d+)?$/.test(v))return tag+'><v>'+v+'</v></c>';
      return tag+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
    }).join('')+'</row>').join('');
    parts[file]=headXML+'<worksheet xmlns="'+sheetNS+'"><sheetData>'+text+'</sheetData></worksheet>';
    return '<sheet name="'+xml(sh.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>';
  }).join('');
  parts[main]=headXML+'<workbook xmlns="'+sheetNS+'" xmlns:r="'+office+'"><sheets>'+document+'</sheets></workbook>';
  parts['xl/_rels/workbook.xml.rels']=rels(sheets.map((_,i)=>['worksheet','worksheets/sheet'+(i+1)+'.xml']));
  return pack(main,parts,content);
}
function csv(rows){
  return rows.map(row=>Array.from(row||[],value=>{
    const text=String(value??'');
    return '"'+(/^\s*[=+@\-\t\r]/.test(text)&&!Number.isFinite(Number(text))?"'":'')+text.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n');
}
function fromCsv(text){
  const rows=[];let row=[],field='',quote=false;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(ch==='"'){
      if(quote&&text[i+1]==='"'){field+='"';i++}else quote=!quote;
    }else if(!quote&&ch===','){row.push(field);field=''}
    else if(!quote&&(ch==='\r'||ch==='\n')){
      if(ch==='\r'&&text[i+1]==='\n')i++;
      row.push(field);rows.push(row);row=[];field='';
    }else field+=ch;
    if(rows.length>5000||row.length>255)throw Error('This CSV is too large for the editor.');
  }
  if(quote)throw Error('Incomplete CSV quoting.');
  if(field||row.length)rows.push([...row,field]);
  return rows;
}
function readSlides(data){
  const open=unpack(data),pages=[];
  for(let n=1;n<=250;n++){
    let d;try{d=open('ppt/slides/slide'+n+'.xml')}catch(e){if(!pages.length)throw e;break}
    pages.push(findTags(d,'p').map(p=>wordsIn(p)).join('\n'));
  }
  return pages;
}

function writeSlides(slides){
  const ns=' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="'+office+'"';
  const start='<p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
  const end='</p:spTree></p:cSld>';
  const main='ppt/presentation.xml',master='ppt/slideMasters/slideMaster1.xml',layout='ppt/slideLayouts/slideLayout1.xml';
  const width=9144000,height=Math.round(width*slides[0].h/slides[0].w);
  const files={},meta={[main]:'presentationml.presentation.main',[master]:'presentationml.slideMaster',[layout]:'presentationml.slideLayout'};
  files[master]=headXML+'<p:sldMaster'+ns+'>'+start+end+'<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>';
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=rels([['slideLayout','../slideLayouts/slideLayout1.xml']]);
  files[layout]=headXML+'<p:sldLayout'+ns+' type="blank">'+start+end+'</p:sldLayout>';
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=rels([['slideMaster','../slideMasters/slideMaster1.xml']]);
  files['ppt/_rels/presentation.xml.rels']=rels([['slideMaster','slideMasters/slideMaster1.xml'],...slides.map((_,i)=>['slide','slides/slide'+(i+1)+'.xml'])]);
  const list=slides.map(({bytes,w,h},i)=>{
    const n=i+1,scale=Math.min(width/w,height/h),cx=Math.round(w*scale),cy=Math.round(h*scale);
    const key='ppt/slides/slide'+n+'.xml';meta[key]='presentationml.slide';
    files['ppt/media/page'+n+'.jpg']=bytes;
    files['ppt/slides/_rels/slide'+n+'.xml.rels']=rels([['slideLayout','../slideLayouts/slideLayout1.xml'],['image','../media/page'+n+'.jpg']]);
    files[key]=headXML+'<p:sld'+ns+'>'+start+'<p:pic><p:nvPicPr><p:cNvPr id="2" name="Page '+n+'"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm><a:off x="'+Math.floor((width-cx)/2)+'" y="'+Math.floor((height-cy)/2)+'"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>'+end+'</p:sld>';
    return '<p:sldId id="'+(256+i)+'" r:id="rId'+(i+2)+'"/>';
  }).join('');
  files[main]=headXML+'<p:presentation'+ns+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+list+'</p:sldIdLst><p:sldSz cx="'+width+'" cy="'+height+'"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>';
  return pack(main,files,meta);
}

