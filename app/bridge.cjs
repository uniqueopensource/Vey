'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
module.exports=function createBridge(dir,dispatch){
  const file=path.join(dir,'bridge.json');let server=null,epoch=0;
  function stop(){
    epoch++;
    try{fs.unlinkSync(file)}catch{}
    if(server){server.close();server.closeAllConnections();server=null}
  }
  function start(){
    if(server)return Promise.resolve();
    const here=++epoch,token=crypto.randomBytes(32).toString('hex');
    return new Promise((ok,fail)=>{
      let count=0;
      const local=http.createServer({requestTimeout:12000,headersTimeout:6000,maxHeaderSize:4096},async(req,res)=>{
        function send(status,obj){
          if(!res.destroyed&&!res.headersSent){const body=JSON.stringify(obj);res.writeHead(status,{'Content-Length':Buffer.byteLength(body),'Content-Type':'application/json','Cache-Control':'no-store','Connection':'close'});res.end(body)}
        }
        const auth=Buffer.from(req.headers.authorization||''),expected=Buffer.from('Bearer '+token);
        if(epoch!==here||req.method!=='POST'||req.url!=='/tools'||req.headers.origin||req.headers['sec-fetch-site']||req.headers.host!=='127.0.0.1:'+local.address().port||req.headers['content-type']!=='application/json'||auth.length!==expected.length||!crypto.timingSafeEqual(auth,expected))return send(403,{error:'Not authorized.'});
        if(count>=6)return send(429,{error:'Too many pending actions.'});
        count++;
        try{
          let txt='';req.setEncoding('utf8');
          for await(const part of req){txt+=part;if(txt.length>128000)throw Error('Request too large.')}
          const data=JSON.parse(txt);
          if(!data||typeof data.name!=='string'||!data.args||typeof data.args!=='object'||Array.isArray(data.args))throw Error('Invalid request.');
          if(epoch!==here)throw Error('Disconnected.');
          send(200,await dispatch(data.name,data.args));
        }catch(e){send(400,{error:String(e.message).slice(0,300)})}finally{count--}
      });
      server=local;
      local.on('error',e=>{if(server===local)stop();fail(e)});
      local.listen(0,'127.0.0.1',()=>{
        if(here!==epoch){local.close();return fail(Error('Canceled.'))}
        try{fs.writeFileSync(file,JSON.stringify({port:local.address().port,token}),{mode:0o600});ok()}
        catch(e){stop();fail(e)}
      });
    })
  }
  return {start,stop,get active(){return Boolean(server?.listening)}};
};
