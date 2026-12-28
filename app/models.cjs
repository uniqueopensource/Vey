'use strict';
// The renderer selects a catalog ID. It cannot supply a URL, executable or path.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pipeline}=require('node:stream/promises');
const catalog=require('./catalog.json');
const reserve=128*1024*1024;
function get(id){
  const m=catalog.find(x=>x.id===id);
  if(!m)throw Error('Unknown offline model.');
  return m;
}
function validTarget(raw){
  const u=new URL(raw);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
    (u.hostname==='huggingface.co'||u.hostname.endsWith('.huggingface.co')||u.hostname.endsWith('.hf.co'));
}
function size(file){
  try{
    const f=fs.lstatSync(file);
    if(!f.isFile())throw Error('Invalid model path.');
    return f.size;
  }catch(e){if(e.code==='ENOENT')return 0;throw e}
}
async function verify(file,m,signal){
  if(size(file)!==m.bytes)return false;
  const hash=crypto.createHash('sha256');
  let prefix=false;
  for await(const chunk of fs.createReadStream(file,{signal})){
    if(!prefix){if(chunk.toString('ascii',0,4)!=='GGUF')return false;prefix=true}
    hash.update(chunk);
  }
  return prefix&&hash.digest('hex')===m.sha256;
}
async function source(m,offset,signal,transport){
  let url='https://huggingface.co/'+m.repo+'/resolve/'+m.revision+'/'+m.file;
  for(let i=0;i<6;i++){
    if(!validTarget(url))throw Error('Unexpected model host.');
    const headers={'accept-encoding':'identity'};
    if(offset)headers.range='bytes='+offset+'-';
    const r=await transport(url,{signal,headers,redirect:'manual',credentials:'omit'});
    if([301,302,303,307,308].includes(r.status)){
      await r.body?.cancel();
      const to=r.headers.get('location');
      if(!to)throw Error('Missing download location.');
      url=new URL(to,url).href;
      continue;
    }
    const start=r.status===206?offset:0,len=r.headers.get('content-length');
    if(![200,206].includes(r.status)||!r.body||
       (r.status===206&&r.headers.get('content-range')!=='bytes '+start+'-'+(m.bytes-1)+'/'+m.bytes)||
       (len!==null&&Number(len)!==m.bytes-start)){
      await r.body?.cancel();throw Error('Model transfer rejected.');
    }
    return {body:r.body,start};
  }
  throw Error('Too many download redirects.');
}
async function download(file,m,signal,progress,transport=fetch){
  const part=file+'.part';let n=size(part);
  if(n>m.bytes){await fs.promises.unlink(part);n=0}
  const free=async needed=>{
    const v=await fs.promises.statfs(path.dirname(file));
    if(v.bavail*v.bsize<needed+reserve)throw Error('space');
  };
  await free(m.bytes-n);
  if(n<m.bytes){
    const idle=new AbortController(),combined=AbortSignal.any([signal,idle.signal]);
    let timer;
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>idle.abort(),75000)};
    try{
      reset();
      const {body,start}=await source(m,n,combined,transport);
      if(start!==n)await free(m.bytes-start);
      n=start;progress(n,'downloading');
      await pipeline(body,async function*(stream){
        for await(const chunk of stream){
          n+=chunk.byteLength;if(n>m.bytes)throw Error('Model exceeds expected size.');
          reset();progress(n,'downloading');yield chunk;
        }
      },fs.createWriteStream(part,{flags:start?'a':'w',mode:0o600}),{signal:combined});
    }finally{clearTimeout(timer);idle.abort()}
  }
  signal.throwIfAborted();
  if(n!==m.bytes)throw Error('Incomplete model.');
  progress(n,'checking');
  if(!await verify(part,m,signal)){
    await fs.promises.unlink(part);throw Error('checksum');
  }
  signal.throwIfAborted();
  await fs.promises.rename(part,file);
}
class Library{
  constructor(dir,emit){
    this.dir=dir;this.emit=emit;this.current=null;this.errors={};
    this.scan();
  }
  file(id){return path.join(this.dir,get(id).id+'.gguf')}
  scan(){
    this.rows=catalog.map(m=>{
      const file=this.file(m.id);
      let installed=false,pending=0,damaged=false;
      try{
        const amount=size(file);
        installed=amount===m.bytes;damaged=amount>0&&!installed;
        pending=size(file+'.part');
      }catch{damaged=true}
      return {...m,installed,pending,damaged};
    });
  }
  info(){
    const t=this.current;
    return {rows:this.rows,errors:this.errors,transfer:t?{id:t.id,phase:t.phase,received:t.received}:null};
  }
  pause(){this.current?.ctl.abort()}
  async start(id){
    const m=get(id),file=this.file(id);
    if(this.current)throw Error('Pause the current download first.');
    if(size(file))throw Error('Remove this copy before downloading again.');
    fs.mkdirSync(this.dir,{recursive:true,mode:0o700});
    const t=this.current={ctl:new AbortController(),id,phase:'connecting',received:size(file+'.part')};
    delete this.errors[id];this.emit();
    let last=0;
    try{
      await download(file,m,t.ctl.signal,(n,phase)=>{
        t.received=n;
        if(phase!==t.phase||Date.now()-last>240){t.phase=phase;last=Date.now();this.emit()}
      });
      return true;
    }catch(e){
      if(t.ctl.signal.aborted)return false;
      this.errors[id]=e.code==='ENOSPC'||e.message==='space'?'Free up disk space and try again.':e.message==='checksum'?'File failed verification and was removed. Download again.':'Download interrupted. Check your connection and resume.';
      throw Error(this.errors[id]);
    }finally{this.current=null;this.scan();this.emit()}
  }
  remove(id){
    if(this.current?.id===id)throw Error('Pause this download first.');
    const file=this.file(id);
    for(const f of [file,file+'.part'])fs.rmSync(f,{force:true});
    delete this.errors[id];this.scan();this.emit();
  }
}
module.exports={Library,get,verify,validTarget,download};
