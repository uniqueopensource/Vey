'use strict';
// Isolated Windows test. Only the weight download needs internet access.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {Library,get}=require('../app/models.cjs'),{LocalEngine}=require('../app/local.cjs');
const id=process.argv[2]||'qwen-small',model=get(id);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'U Browser Local '));
const library=new Library(dir,()=>{});
const file=path.resolve(process.argv[3]||'out/UBrowser/llama/llama-server.exe');
const engine=new LocalEngine(file,library);
const fetchReal=global.fetch,signal=AbortSignal.timeout(360000);
(async()=>{
  try{
    const time=Date.now();
    let paused=false;
    library.emit=()=>{
      const t=library.current;
      if(!paused&&t?.received>4*1024*1024){paused=true;library.pause()}
    };
    assert.equal(await library.start(id),false);
    const partial=library.info().rows.find(r=>r.id===id).pending;
    assert.ok(partial>0&&partial<model.bytes);
    assert.equal(await library.start(id),true);
    assert.ok(library.info().rows.find(r=>r.id===id).installed);
    console.log('PASS pause, resume and verified Hugging Face weights',model.title,model.bytes,Date.now()-time);
    global.fetch=async(url,opts)=>{
      assert.equal(new URL(url).hostname,'127.0.0.1');
      return fetchReal(url,opts);
    };
    const reply=await engine.chat(id,'Say hello using only two English words.',signal,phase=>console.log('INFERENCE',phase));
    assert.ok(reply.length>0);
    const pid=engine.server.child.pid;
    const answer=await engine.complete(id,[{role:'user',content:'Return only JSON with a key answer and value OK.'}],signal,()=>{},true);
    assert.ok(JSON.parse(answer)&&engine.server.child.pid===pid);
    console.log('PASS real local chat, authenticated loopback and structured output from one warm CPU process',id,reply.length);
    await engine.reset();
    assert.equal(engine.server,null);
    library.remove(id);assert.ok(!fs.existsSync(library.file(id)));
    console.log('PASS unload and delete local model');
  }finally{
    global.fetch=fetchReal;
    await engine.reset();
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:12,retryDelay:250});
  }
})().catch(e=>{console.error('SMOKE',e.message,e.stack?.split('\n')[1]);process.exitCode=1});
