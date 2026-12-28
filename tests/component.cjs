// Exercise the optional official component on a clean, unsigned-in Windows machine.
'use strict';
const {install,Codex,sessionParams,validFile}=require('../app/codex.cjs');
const {preparePlugin}=require('../app/plugin.cjs');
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
    // Register only in this disposable, unsigned-in test profile.
    const root=preparePlugin(path.join(home,"Plugin test's folder"),path.resolve('out/vey-mcp.exe')).root;
    const params={marketplacePath:path.join(root,'.agents/plugins/marketplace.json'),pluginName:'u-browser'};
    const info=await c.rpc('plugin/read',params);
    assert.ok(info.plugin.mcpServers.includes('u-browser'));
    await c.rpc('plugin/install',params);
    const status=await c.rpc('mcpServerStatus/list',{},30000);
    const found=status.data.find(s=>s.name==='u-browser');
    assert.ok(found,'U Browser plugin must register the MCP server');
    assert.ok(!found.toolsError,found.toolsError);
    assert.deepEqual(Object.keys(found.tools).sort(),require('../bridge/tools.json').map(t=>t.name).sort());
    console.log('PASS isolated local Codex plugin installation and all 13 native U Browser tools discovered');
  }finally{c.close();fs.rmSync(home,{recursive:true,force:true,maxRetries:12,retryDelay:250})}
})().catch(e=>{console.error(e);process.exitCode=1});
