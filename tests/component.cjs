// Exercise the optional official component on a clean, unsigned-in Windows machine.
'use strict';
const {install,Codex,sessionParams,validFile}=require('../app/codex.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
(async()=>{
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'ub-component-'));
  const c=new Codex(home);
  try{
    const file=await install(home,new AbortController().signal);
    assert.ok(await validFile(file));assert.equal(await install(home,new AbortController().signal),file);
    const a=await c.start(file);
    assert.equal(a.account,null);
    const t=await c.rpc('thread/start',sessionParams(c.cwd),45000);
    assert.ok(t.thread.id);assert.equal(t.sandbox.type,'readOnly');
    console.log('PASS official Codex download, verification, signed-out handshake and read-only thread with browser tool');
  }finally{c.close();fs.rmSync(home,{recursive:true,force:true,maxRetries:12,retryDelay:250})}
})().catch(e=>{console.error(e);process.exitCode=1});
