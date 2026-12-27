'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {address,agentURL,url,validateOps}=require('../app/policy.cjs');
const {request,settings,run}=require('../app/model.cjs');
const defs=require('../bridge/tools.json');
test('web and search routing',()=>{
  assert.equal(address('example.com/path'),'https://example.com/path');
  assert.equal(address('a & b'),'https://www.google.com/search?q=a%20%26%20b');
  assert.match(address('popcorn','bing'),/bing\.com/);
  assert.match(address('Vey browser','duck'),/duckduckgo\.com/);
  assert.equal(address('localhost:5050'),'http://localhost:5050/');
  assert.equal(address('HTTP://Example.ORG'),'http://example.org/');
});
test('reject unsupported protocols and userinfo',()=>{
  for(const s of ['javascript:alert(0)','data:text/html,test','about:config','file:///x','http://login:example@example.org']){assert.equal(url(s),null);assert.throws(()=>address(s))}
});
test('assistant policy allows standard HTTPS destinations only',()=>{
  for(const s of ['https://192.168.1.1','https://[::1]','https://foo.local','https://localhost','http://example.com','https://example.com:8888','file:///example','https://foo.localhost/','https://printer'])assert.equal(agentURL(s),false);
  assert.equal(agentURL('https://docs.example.com/path?q=1'),true);
});
test('tool names and schemas',()=>{
  assert.equal(new Set(defs.map(d=>d.name)).size,13);
  for(const tool of defs){assert.equal(tool.inputSchema.type,'object');for(const key of tool.inputSchema.required)assert.ok(tool.inputSchema.properties[key])}
});
test('batch bounds, ordering and types',()=>{
  const fill={op:'fill',ref:'abcd-1',value:'Hello'},btn={op:'activate',ref:'abcd-2'};
  assert.equal(validateOps([fill,btn]).length,2);
  for(const a of [[],[btn,fill],[{op:'other'}],[{...fill,value:12}],[{...fill,ref:'anything'}],Array(25).fill(fill)])assert.throws(()=>validateOps(a));
});
test('only selected providers receive credentials',()=>{
  for(const p of ['openai','anthropic','gemini']){
    const data=request(settings(p,'example','test-only'),'question');
    assert.match(data.url,/^https:/);assert.ok(!data.url.includes('test-only'));assert.ok(!JSON.stringify(data.body).includes('test-only'));
    assert.throws(()=>settings(p,'example',''));
  }
  const local=settings('ollama','local:1b','ignored');assert.equal(local.key,'');
  assert.equal(request(local,'test').url,'http://127.0.0.1:11434/api/chat');
  assert.throws(()=>settings('other','fake','abc'));
  assert.throws(()=>settings('gemini','../../model','a'));
});
const formats={
 ollama:t=>({message:{content:t}}),
 openai:t=>({output:[{type:'message',content:[{type:'output_text',text:t}]}]}),
 gemini:t=>({candidates:[{content:{parts:[{text:t}]}}]}),
 anthropic:t=>({content:[{type:'text',text:t}]})
};
for(const p of Object.keys(formats)){
  test(p+' simulated task with open, read and answer',async()=>{
    const actions=[],seen=[];const tab='1234';
    const replies=[{tool:'open',args:{urls:['https://example.org/']}},{tool:'read',args:{tab}},{answer:'Example heading'}];
    const fake=async(dest,opts)=>{assert.equal(opts.redirect,'error');seen.push(opts.body);return Response.json(formats[p](JSON.stringify(replies.shift())))};
    const result=await run(settings(p,'model','test'), 'Get the heading',async name=>{
      actions.push(name);return name==='vey_read'?{text:'Example heading'}:[{tab}];
    },new AbortController().signal,()=>{},fake);
    assert.equal(result,'Example heading');assert.equal(seen.length,3);assert.match(seen.at(-1),/Example heading/);
    assert.deepEqual(actions,['vey_tabs','vey_open','vey_tabs','vey_read','vey_tabs']);
  });
}
test('malformed model response cannot invoke an action',async()=>{
  const actions=[];
  await assert.rejects(run(settings('ollama','model',''),'test',async n=>actions.push(n),new AbortController().signal,()=>{},async()=>Response.json(formats.ollama('not JSON'))),/invalid command/);
  assert.deepEqual(actions,['vey_tabs']);
});
test('declined action ends the model loop',async()=>{
  let n=0;
  await assert.rejects(run(settings('ollama','model',''),'task',async name=>{if(name==='vey_act')throw Error('User declined.');return []},new AbortController().signal,()=>{},async()=>{n++;return Response.json(formats.ollama('{"tool":"act","args":{}}'))}),/declined/);
  assert.equal(n,1);
});
test('stop before first request',async()=>{
  const c=new AbortController();c.abort();let calls=0;
  await assert.rejects(run(settings('ollama','model',''),'test',async()=>{calls++},c.signal,()=>{}));
  assert.equal(calls,0);
});
