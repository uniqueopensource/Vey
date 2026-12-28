'use strict';
const os=require('node:os'),path=require('node:path'),net=require('node:net'),crypto=require('node:crypto');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {get,verify}=require('./models.cjs');
async function port(){
  const s=net.createServer();
  s.listen({host:'127.0.0.1',port:0,exclusive:true});
  await once(s,'listening');
  const value=s.address().port;
  await new Promise(resolve=>s.close(resolve));
  return value;
}
function launchSpec(exe,file,m,p,key){
  const threads=String(Math.max(1,Math.min(8,os.availableParallelism()-1)));
  const args=['--model',file,'--host','127.0.0.1','--port',String(p),'--offline',
    '--alias',m.id,'--threads',threads,'--ctx-size','4096','--parallel','1','--n-gpu-layers','0',
    '--no-webui','--no-agent','--no-ui-mcp-proxy','--no-slots','--no-warmup',
    '--cors-origins','localhost','--no-cors-credentials','--log-disable'];
  if(m.id==='qwen-large')args.push('--reasoning','off','--chat-template-kwargs','{"enable_thinking":false}');
  const env={LLAMA_API_KEY:key};
  for(const [k,v] of Object.entries(process.env))if(/^(SYSTEMROOT|SYSTEMDRIVE|WINDIR|USERPROFILE|LOCALAPPDATA|TEMP|TMP|PROGRAMDATA|PROGRAMFILES)$/i.test(k))env[k]=v;
  return {exe,args,options:{env,cwd:path.dirname(exe),stdio:'ignore',windowsHide:true,shell:false}};
}
function conversation(history,prompt){
  const conversation=[{role:'user',content:prompt}];
  let remaining=6200-prompt.length;
  for(const pair of history.slice(-4).reverse()){
    remaining-=pair[0].content.length+pair[1].content.length;
    if(remaining<0)break;
    conversation.unshift(...pair);
  }
  return [{role:'system',content:'You are the offline assistant in U Browser. Answer the question directly. You have no internet access or browser controls in this chat.'},...conversation];
}
class LocalEngine{
  constructor(exe,library){
    this.exe=exe;this.library=library;this.server=null;this.history=[];
  }
  async unload(){
    const s=this.server;
    clearTimeout(this.idle);
    if(!s)return;
    this.server=null;
    if(!s.ended){
      s.child.kill();
      await Promise.race([s.closed,delay(2500,null,{ref:false})]);
    }
  }
  async reset(){this.history=[];await this.unload()}
  async start(id,signal,progress){
    const m=get(id);
    clearTimeout(this.idle);
    if(this.server?.id===id&&this.server.ready&&!this.server.ended)return this.server;
    await this.unload();
    progress('Checking model');
    const file=this.library.file(id);
    if(!await verify(file,m,signal))throw Error('Model missing or damaged. Remove this copy and download it again.');
    progress('Loading '+m.title);
    const p=await port(),key=crypto.randomBytes(32).toString('hex');
    signal.throwIfAborted();
    const spec=launchSpec(this.exe,file,m,p,key);
    const child=spawn(spec.exe,spec.args,spec.options);
    const s=this.server={child,id,key,url:'http://127.0.0.1:'+p,ready:false,ended:false};
    s.closed=new Promise(resolve=>{
      const done=()=>{s.ended=true;if(this.server===s)this.server=null;resolve()};
      child.once('error',done);child.once('close',done);
    });
    try{
      const deadline=Date.now()+90000;
      while(Date.now()<deadline){
        signal.throwIfAborted();
        if(s.ended||this.server!==s)throw Error('The model engine stopped. Check free RAM and your U Browser installation.');
        let response;
        try{
          response=await fetch(s.url+'/v1/models',{headers:{Authorization:'Bearer '+key},redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(1500)])});
        }catch{}
        if(response?.ok){
          const info=await response.json();
          if(!info.data?.some(x=>x.id===id))throw Error('Could not confirm the loaded model.');
          const check=await fetch(s.url+'/v1/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(3000)])});
          await check.body?.cancel();
          if(![401,403].includes(check.status))throw Error('Local model authentication was unavailable.');
          if(this.server!==s||s.ended)throw Error('Model stopped.');
          s.ready=true;return s;
        }
        await response?.body?.cancel();await delay(180,null,{signal});
      }
      throw Error('The model took too long to load. Try the smaller model.');
    }catch(e){if(this.server===s)await this.unload();throw e}
  }
  async complete(id,messages,signal,progress,structured=false){
    if(this.busy)throw Error('Another local request is running.');
    this.busy=true;
    try{
      const s=await this.start(id,signal,progress);signal.throwIfAborted();
      progress('Writing on this PC');
      const options={model:id,messages,temperature:structured?0:0.4,stream:false,max_tokens:structured?500:640};
      if(structured)options.response_format={type:'json_object'};
      const r=await fetch(s.url+'/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+s.key,'Content-Type':'application/json'},
        body:JSON.stringify(options),redirect:'error',signal:AbortSignal.any([signal,AbortSignal.timeout(240000)])});
      if(!r.ok){await r.body?.cancel();throw Error(r.status===400?'This request is too long for the model. Shorten it or start a new chat.':'The local model could not answer. Try restarting the model.')}
      const data=await r.json();signal.throwIfAborted();
      if(s!==this.server)throw Error('Stopped.');
      const answer=data.choices?.[0]?.message?.content?.trim();
      if(!answer)throw Error('No answer from the model. Try a shorter request.');
      return answer;
    }catch(e){
      await this.unload();
      if(signal.aborted)throw Error('Stopped.');
      if(e.name==='TimeoutError')throw Error('The model timed out. Try a smaller one.');
      if(e instanceof TypeError)throw Error('The local engine is unavailable. Try restarting it.');
      throw e;
    }finally{
      this.busy=false;
      if(this.server){this.idle=setTimeout(()=>this.unload(),600000);this.idle.unref()}
    }
  }
  async chat(id,text,signal,progress){
    const a=await this.complete(id,conversation(this.history,text),signal,progress);
    this.history.push([{role:'user',content:text},{role:'assistant',content:a}]);
    this.history=this.history.slice(-4);return a;
  }
}
module.exports={LocalEngine,launchSpec,conversation};
