'use strict';
const {spawn}=require('node:child_process');

// The bundled Rust helper has a line-based request/reply protocol. Keep one
// request in flight so a malformed or late reply can never reach another tab.
class Compiler{
  constructor(file,start=spawn){
    this.file=file;this.start=start;this.child=null;this.jobs=[];this.pending=false;
  }
  async run(input){
    if(this.jobs.length>=32)throw Error('Command queue is full. Try again shortly.');
    const line=JSON.stringify(input)+'\n';
    if(Buffer.byteLength(line)>256000)throw Error('Command is too long.');
    return new Promise((resolve,reject)=>{
      this.jobs.push({resolve,reject,line});
      this.pump();
    });
  }
  pump(){
    if(this.pending||!this.jobs.length)return;
    try{
      if(!this.child)this.open();
      this.pending=true;
      this.timer=setTimeout(()=>this.close('Rust command timed out.'),5000);
      this.child.stdin.write(this.jobs[0].line);
    }catch{this.close('Could not start the Rust command engine.')}
  }
  open(){
    const child=this.child=this.start(this.file,['--compile'],{stdio:['pipe','pipe','ignore'],windowsHide:true,shell:false});
    const fail=()=>{if(child===this.child)this.close('Rust command engine stopped.')};
    for(const stream of [child,child.stdin,child.stdout])stream.on('error',fail);
    child.once('close',fail);
    let buf='';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      if(child!==this.child)return;
      buf+=chunk;
      if(!this.pending||buf.length>256000)return fail();
      const end=buf.indexOf('\n');
      if(end<0)return;
      if(end!==buf.length-1)return fail();
      let out;
      try{out=JSON.parse(buf)}catch{return fail()}
      if(!out||typeof out!=='object')return fail();
      buf='';clearTimeout(this.timer);this.pending=false;
      const job=this.jobs.shift();
      if(out.error)job.reject(Error(out.error));else job.resolve(out);
      this.pump();
    });
  }
  close(reason='Command canceled.'){
    const child=this.child;
    this.child=null;this.pending=false;clearTimeout(this.timer);
    for(const job of this.jobs.splice(0))job.reject(Error(reason));
    if(child){child.stdin.destroy();child.kill()}
  }
}
module.exports=Compiler;
