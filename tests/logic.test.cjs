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
    assert.deepEqual(actions,['vey_tabs','vey_open','vey_read']);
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

const {destination,parseCommand,clientSetup}=require('../app/portals.cjs');
const {dispatch,Codex,trustedLogin,sessionParams}=require('../app/codex.cjs');
const {pool,scan,writeMany}=require('../app/parallel.cjs');
test('web chat homepage selection',()=>{
  assert.equal(destination('chatgpt'),'https://chatgpt.com/');
  assert.equal(destination('claude'),'https://claude.ai/new');
  assert.equal(destination('custom','https://chat.example.org'),'https://chat.example.org/');
  for(const bad of ['file:///x','http://example.org','https://example.org/secret?code=x','https://127.0.0.1'])assert.throws(()=>destination('custom',bad));
  assert.throws(()=>destination('constructor'));
});
test('commands never fall through to chat or arbitrary code',()=>{
  assert.deepEqual(parseCommand('/open https://example.org, https://example.net').urls,['https://example.org/','https://example.net/']);
  assert.equal(parseCommand('/do press Save').line,'press Save');
  for(const bad of ['/open http://test.org','/read\n/controls','/search a\u202Eb','select all','/do','/open https://x.local','/open file:///x','/open https://a.org|foo','/open https://a.org /do press Next'])assert.throws(()=>parseCommand(bad));
});
test('configuration quotes executable paths and rejects invisible input',()=>{
  const file="C:\\Users\\O'Neil $HOME\\U Browser\\vey-mcp.exe";
  assert.ok(clientSetup('codex',file).endsWith("'C:\\Users\\O''Neil $HOME\\U Browser\\vey-mcp.exe'"));
  assert.equal(JSON.parse(clientSetup('claude',file)).mcpServers['u-browser'].command,file);
  assert.ok(clientSetup('toml',file).includes(JSON.stringify(file)));
  assert.throws(()=>clientSetup('code',file+'\nhello'));
  assert.throws(()=>clientSetup('unknown',file));
});
test('only official HTTPS login origins may leave the app',()=>{
  assert.equal(trustedLogin('https://auth.openai.com/authorize?example=demo'),true);
  for(const s of ['file:///x','https://chatgpt.com.example.org','http://chatgpt.com','https://auth.openai.com:8443','https://someone@auth.openai.com'])assert.equal(trustedLogin(s),false);
});
test('dedicated Codex session has limited tools and no local execution environment',()=>{
  const cfg=sessionParams('/tmp/test');
  assert.equal(cfg.sandbox,'read-only');assert.equal(cfg.ephemeral,true);
  assert.deepEqual(cfg.environments,[]);assert.equal(cfg.config.features.shell_tool,false);
  assert.equal(cfg.dynamicTools.length,1);assert.equal(cfg.dynamicTools[0].name,'u_browser');
});
test('Codex tool router merges search and read and rejects other methods',async()=>{
  const list=[];
  const send=async(name,args)=>{list.push(name);return name==='vey_search'?[{tab:'xyz'}]:{text:'A',view:args.view}};
  const result=await dispatch({op:'search',query:'a'},send);
  assert.deepEqual(list,['vey_search','vey_read']);assert.equal(result.view,'compact');
  await assert.rejects(dispatch({op:'eval'},send));await assert.rejects(dispatch({op:'read',view:'full'},send));
});
test('Codex protocol forwards the expected turn and refuses unrelated requests',async()=>{
  const c=new Codex('/tmp/test');let sendCount=0;const replies=[];
  c.send=r=>replies.push(r);
  c.turn={signal:new AbortController().signal,thread:'t',turnId:'s',progress:()=>{},count:0,send:async n=>{sendCount++;return {n}}};
  const q={method:'item/tool/call',id:3,params:{threadId:'t',turnId:'s',tool:'u_browser',arguments:{op:'tabs'}}};
  await c.receive(q);assert.equal(replies[0].result.success,true);
  await c.receive({...q,params:{...q.params,threadId:'unknown'}});
  await c.receive({...q,method:'item/commandExecution/requestApproval'});
  assert.equal(sendCount,1);assert.ok(replies[1].error&&replies[2].error);
});
test('bounded worker queue keeps input order and peaks at six',async()=>{
  let active=0,peak=0;
  const rows=Array.from({length:57},(_,i)=>i);
  const out=await pool(rows,async n=>{peak=Math.max(peak,++active);await new Promise(r=>setTimeout(r,(n%5)*2));active--;return n});
  assert.deepEqual(out,rows);assert.equal(peak,6);
});
test('parallel operations reject invalid collections before opening or writing',async()=>{
  const b={tabs:[]};
  await assert.rejects(scan(b,{urls:Array(25).fill('https://example.org/')},'mcp',()=>{}));
  await assert.rejects(scan(b,{urls:['https://example.org/','http://unavailable']},'mcp',()=>{}));
  await assert.rejects(writeMany(b,[{tab:'t'},{tab:'t'}],'mcp',()=>{}));
});
test('stop prevents queued page loads',async()=>{
  let stopped=false,started=0;
  await assert.rejects(pool(Array(30).fill(0),async()=>{started++;stopped=true},()=>{if(stopped)throw Error('Stopped.')}));
  assert.equal(started,1);
});

const Compiler=require('../app/compiler.cjs');
function compilerStub(){
  const {PassThrough}=require('node:stream'),{EventEmitter}=require('node:events');
  const child=new EventEmitter();
  child.stdin=new PassThrough();child.stdout=new PassThrough();
  child.kill=()=>child.emit('close');
  return child;
}
test('reused command engine keeps replies aligned across failures and chunks',async()=>{
  const child=compilerStub(),queue=[];
  const c=new Compiler('fixture',()=>child);
  child.stdin.on('data',chunk=>queue.push(JSON.parse(chunk)));
  const jobs=[c.run({tab:1}),c.run({tab:2}),c.run({tab:3})];
  assert.deepEqual(queue,[{tab:1}]);
  child.stdout.write('{"steps":');child.stdout.write('[]}\r\n');
  assert.deepEqual(await jobs[0],{steps:[]});
  child.stdout.write('{"error":"bad label"}\n');
  await assert.rejects(jobs[1],/bad label/);
  child.stdout.write('{"tab":3}\n');
  assert.deepEqual(await jobs[2],{tab:3});
  assert.deepEqual(queue,[{tab:1},{tab:2},{tab:3}]);
  c.close();
});
test('corrupt response cancels queue, late replies are discarded, next request restarts',async()=>{
  const first=compilerStub(),next=compilerStub(),children=[first,next];
  const c=new Compiler('fixture',()=>children.shift());
  const batch=[c.run({tab:1}),c.run({tab:2})];
  first.stdout.write('bad\n');
  await Promise.all(batch.map(p=>assert.rejects(p,/stopped/)));
  const fresh=c.run({tab:3});
  first.stdout.write('{"tab":1}\n');next.stdout.write('{"tab":3}\n');
  assert.equal((await fresh).tab,3);
  await assert.rejects(c.run({value:'a'.repeat(256001)}),/too long/);
  c.close();
});
test('closing the compiler cancels outstanding requests without retry',async()=>{
  const c=new Compiler('fixture',compilerStub);
  const batch=Array.from({length:32},(_,i)=>c.run({i}));
  await assert.rejects(c.run({}),/queue is full/);
  c.close();
  await Promise.all(batch.map(p=>assert.rejects(p,/canceled/)));
});

test('Codex forwards referenced controls through the normal reviewed action tool',async()=>{
  let count=0;
  const args={tab:'abc',actions:[{op:'fill',ref:'abcd-1',value:'Example'},{op:'activate',ref:'abcd-2'}]};
  await dispatch({op:'act',...args},async(name,payload)=>{
    count++;
    assert.equal(name,'vey_act');
    assert.deepEqual(validateOps(payload.actions).map(v=>v.op),['fill','activate']);
    return {applied:payload.actions};
  });
  assert.equal(count,1);
});
test('model gets the inventory once and can request an updated list',async()=>{
  const sent=[];let lists=0;
  const account=settings('ollama','test','');
  const results=['{"tool":"read","args":{"tab":"one"}}','{"tool":"tabs","args":{}}','{"answer":"OK"}'];
  await run(account,'Check the page',async name=>name==='vey_tabs'?[{tab:'one',title:'Inventory '+(++lists)}]:{text:'Welcome'},new AbortController().signal,()=>{},async(_,request)=>{
    sent.push(JSON.parse(JSON.parse(request.body).messages[1].content));
    return Response.json(formats.ollama(results.shift()));
  });
  assert.equal(lists,2);assert.equal(sent[0].tabs[0].title,'Inventory 1');
  assert.equal(sent[1].tabs,undefined);
  assert.equal(sent[2].recent.at(-1).result[0].title,'Inventory 2');
});

test('VPN accepts provider hosts and keeps credentials and flags out of profile arguments',()=>{
  const {host,profileName}=require('../app/vpn.cjs');
  for(const h of ['vpn.example.org','2001:db8::1','192.0.2.123'])assert.equal(host(h),h);
  for(const h of ['example.com:443','u:pass@host.net','a.b/','-bad.net','host;exit','123.999.4.5'])assert.throws(()=>host(h));
  for(const n of ['Work','My VPN (IN)','Campus-2'])assert.equal(profileName(n),n);
  for(const n of ['-h','*','/disconnect','..','bad\narg'])assert.throws(()=>profileName(n));
});
test('U Search ranks local matches without sending profile data',()=>{
  const {rank}=require('../app/search.cjs');
  const d={history:[{url:'https://example.org',title:'Rust manual'}],shortcuts:[],bookmarks:[{url:'https://example.org',title:'Rust guide'}]};
  assert.equal(rank('rust',d)[0].source,'Bookmarks');
  assert.equal(rank('rust guide',d).length,1);
  assert.ok(rank('github',d).some(r=>r.url==='https://github.com/'));
});
test('Hugging Face rejects unexpected model IDs, foreign redirects and corrupt payloads',async()=>{
  const {get,validTarget,download}=require('../app/models.cjs'),fs=require('node:fs'),path=require('node:path');
  const home=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'U-model-'));
  const file=path.join(home,'test.gguf'),m={...get('qwen-small'),bytes:10};
  try{
    assert.throws(()=>get('../payload'));assert.ok(!validTarget('https://huggingface.co.bad.net/'));
    await assert.rejects(download(file,m,new AbortController().signal,()=>{},async()=>Response.redirect('https://bad.test/foo')),/Unexpected/);
    await assert.rejects(download(file,m,new AbortController().signal,()=>{},async()=>new Response('GGUF000000')),/checksum/);
    assert.equal(fs.existsSync(file)||fs.existsSync(file+'.part'),false);
  }finally{fs.rmSync(home,{recursive:true,force:true})}
});
test('Offline model task uses the same reviewed tools',async()=>{
  const model=require('../app/model.cjs');
  let i=0;
  const config={provider:'local',complete:async()=>++i===1?'{"tool":"tabs","args":{}}':'{"answer":"done"}'};
  const answer=await model.run(config,'test',async n=>{assert.equal(n,'vey_tabs');return []},new AbortController().signal,()=>{});
  assert.equal(answer,'done');assert.equal(i,2);
});
