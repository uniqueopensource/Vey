'use strict';
const {app,BrowserWindow,session}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {getEncoding}=require('../pack/node_modules/js-tiktoken');
const old=require('./page-baseline.cjs'),now=require('../app/page.cjs');
const rounds=41,median=xs=>[...xs].sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const clean=n=>Math.round(n*1000)/1000;
app.setPath('userData',fs.mkdtempSync(path.join(require('node:os').tmpdir(),'vey-bench-')));
const fixture=n=>'<!doctype html><title>Project directory</title><main><h1>Projects awaiting review</h1><p>Review the current project list below.</p><h2>Design and engineering</h2>'+
 Array.from({length:n},(_,i)=>'<div><a href="https://fixture.org/project/'+i+'">Project '+i+' documentation</a></div>').join('')+'</main>';
(async()=>{
 await app.whenReady();
 const enc=getEncoding('o200k_base');
 const v=new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,backgroundThrottling:false}});
 session.defaultSession.protocol.handle('https',r=>new Response(fixture(Number(new URL(r.url).pathname.slice(1))),{headers:{'content-type':'text/html'}}));
 const rows=[];
 for(const n of [12,150,600]){
   await v.loadURL('https://fixture.org/'+n);
   const call=async(fn,options)=>{
     const t=performance.now();
     const result=await v.webContents.executeJavaScriptInIsolatedWorld(fn===old?112:113,[{code:'('+fn.toString()+')('+JSON.stringify({mode:'read',...options})+')'}]);
     const response=JSON.stringify(result);
     return {result,response,ms:performance.now()-t};
   };
   for(const [task,before,after] of [['full',{},{}],['headings',{},{view:'headings'}],['unchanged',{diff:true},{diff:true}]]){
     await call(old,{});await call(now,{});
     const times=[[],[]];let pair=[];
     for(let i=-5;i<rounds;i++){
       for(const j of i%2===0?[0,1]:[1,0]){
         const entry=await call(j?now:old,j?after:before);
         if(i>=0)times[j].push(entry.ms);
         pair[j]=entry;
       }
       const a=pair[0].result,b=pair[1].result;
       if(task==='headings'){
         assert.deepEqual(b.headings,['Projects awaiting review','Design and engineering']);
         assert.ok(b.headings.every(h=>a.text.includes(h)));
       }else if(task==='full'){
         const strip=o=>o.controls.map(({ref,...x})=>x);
         assert.deepEqual(strip(a),strip(b));assert.equal(a.text,b.text);assert.equal(a.more,b.more);
       }else{
         assert.equal(a.diff,true);assert.equal(b.diff,true);assert.equal(b.text,'');assert.equal(b.controls.length,0);
       }
     }
     const [oldMs,newMs]=times.map(median),[oldTokens,newTokens]=pair.map(x=>enc.encode(x.response).length);
     rows.push({links:n,task,beforeMs:clean(oldMs),afterMs:clean(newMs),speedup:clean(oldMs/newMs),beforeTokens:oldTokens,afterTokens:newTokens,tokenRatio:clean(oldTokens/newTokens)});
   }
 }
 const report={baseline:'0.1.0',build:require('../app/package.json').version,platform:process.platform,arch:process.arch,electron:process.versions.electron,rounds,encoding:'o200k_base',scope:'Median local Chromium read including renderer IPC and JSON serialization, with token counts on returned JSON. Excludes page loads, network, inference, MCP framing and approvals.',rows};
 console.table(rows);if(process.env.VEY_BENCH)fs.writeFileSync(process.env.VEY_BENCH,JSON.stringify(report,null,2)+'\n');
 v.destroy();app.exit(0);
})().catch(e=>{console.error(e);if(process.env.VEY_BENCH)fs.writeFileSync(process.env.VEY_BENCH,JSON.stringify({error:String(e.stack||e)}));app.exit(1)});
