'use strict';
// Same parser as the native connector. No external process is needed by the app.
const fs=require('node:fs'),path=require('node:path');
const Native=require('./compiler.cjs');
class Embedded{
  constructor(file){
    this.file=file;
    this.module=null;
  }
  async run(input){
    const bytes=Buffer.from(JSON.stringify(input));
    if(!bytes.length||bytes.length>256000)throw Error('Command is too long.');
    let answer;
    try{
      this.module??=new WebAssembly.Module(fs.readFileSync(this.file));
      this.instance??=new WebAssembly.Instance(this.module);
      const x=this.instance.exports,ptr=x.prepare(bytes.length);
      if(!ptr)throw Error('Bad input.');
      new Uint8Array(x.memory.buffer,ptr,bytes.length).set(bytes);
      const n=x.compile_command(),start=x.command_result();
      if(!n||n>256000)throw Error('Bad output.');
      answer=JSON.parse(Buffer.from(x.memory.buffer,start,n).toString('utf8'));
    }catch{
      this.close();
      throw Error('The embedded Rust engine failed its check. Try the browser check in Settings.');
    }
    if(answer.error)throw Error(answer.error);
    return answer;
  }
  close(){this.instance=null}
}
function create(file,packaged){
  const wasm=path.join(__dirname,'commands.wasm');
  if(fs.existsSync(wasm))return new Embedded(wasm);
  if(!packaged||fs.existsSync(file))return new Native(file);
  throw Error('The app files are incomplete. Install the full U Browser package.');
}
module.exports={Embedded,create};
