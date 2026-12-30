'use strict';
// Exercise the real signed-out Codex app server against a deterministic
// local Responses API. No account, model provider or network service is used.
const {Codex}=require('../app/codex.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const assert=require('node:assert/strict');
async function turn(exe,send,flags=[]){
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'U Browser integration '));
  const c=new Codex(home);
  let count=0,problem;
  const server=http.createServer(async(req,res)=>{
    try{
      if(!req.url.endsWith('/responses')){res.writeHead(404);res.end();return}
      let raw='';req.setEncoding('utf8');for await(const b of req)raw+=b;
      const body=JSON.parse(raw);
      const tool=body.tools.find(t=>t.name==='u_browser');
      assert.ok(tool,'U Browser tool must be registered: '+body.tools.map(t=>t.name||t.type).join(', '));
      assert.equal(tool.type,'function');
      assert.ok(!body.tools.some(t=>['shell','exec_command'].includes(t.name)));
      const n=++count;
      const call={type:'function_call',id:'fc_'+n,call_id:'call_'+n,name:'u_browser',status:'completed'};
      const outputs=body.input.filter(t=>t.type==='function_call_output');
      if(n>1)assert.ok(outputs.length,'Browser result missing');
      let item;
      if(n===1){
        item={...call,arguments:JSON.stringify({op:'scan',urls:['https://fixture.org/route']})};
      }else if(n===2){
        const prev=outputs.at(-1).output;
        const result=JSON.parse(typeof prev==='string'?prev:prev[0].text);
        assert.equal(result[0].headings[0],'Demo /route');
        item={...call,arguments:JSON.stringify({op:'run',tab:result[0].tab,code:'fa',targets:['Product name','Save draft'],values:['Codex test']})};
      }else{
        assert.match(JSON.stringify(outputs.at(-1)),/applied/);
        item={type:'message',id:'msg_end',role:'assistant',status:'completed',content:[{type:'output_text',text:'Draft updated.',annotations:[]}]};
      }
      const response={id:'resp_'+n,object:'response',created_at:Math.floor(Date.now()/1000),model:body.model,status:'in_progress',output:[]};
      res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache'});
      const event=(type,data)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...data})+'\n\n');
      event('response.created',{response});
      event('response.output_item.added',{output_index:0,item:{...item,status:'in_progress',...(item.type==='message'?{content:[]}:{arguments:''})}});
      event('response.output_item.done',{output_index:0,item});
      event('response.completed',{response:{...response,status:'completed',output:[item],usage:{input_tokens:10,output_tokens:3,total_tokens:13}}});
      res.end();
    }catch(e){problem=e;res.writeHead(400);res.end('Bad fixture request')}
  });
  try{
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    fs.writeFileSync(path.join(home,'config.toml'),'model_provider = "u_fixture"\nmodel = "gpt-5.4"\n[model_providers.u_fixture]\nname = "U fixture"\nbase_url = "http://127.0.0.1:'+server.address().port+'/v1"\nwire_api = "responses"\nrequires_openai_auth = false\nrequest_max_retries = 0\nstream_max_retries = 0\n');
    const account=await c.start(exe,flags);
    assert.equal(account.account,null);
    c.connected=true;c.warm();assert.ok(c.prepared);
    const result=await c.run('Use the U Browser test form.',send,AbortSignal.timeout(50000),()=>{});
    assert.equal(result,'Draft updated.');
    assert.equal(count,3);
    return true;
  }catch(err){throw problem||err}finally{
    c.close();server.closeAllConnections();server.close();
    fs.rmSync(home,{recursive:true,force:true,maxRetries:10,retryDelay:200});
  }
}
module.exports={turn};
