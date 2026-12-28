'use strict';
const fs=require('node:fs'),path=require('node:path'),{id,cut}=require('./policy.cjs');
const primary={id:'default',name:'Personal'};
class Profiles{
  constructor(base,Browser){
    this.base=base;this.Browser=Browser;this.file=path.join(base,'profiles.json');this.windows=new Map();
    this.rows=[{...primary}];
    if(fs.existsSync(this.file)){
      const rows=JSON.parse(fs.readFileSync(this.file,'utf8'));
      this.rows=rows.filter(r=>/^(default|[a-f0-9]{18})$/.test(r.id)&&cut(r.name,30));
      if(!this.rows.some(p=>p.id===primary.id))this.rows.unshift({...primary});
    }
  }
  save(){
    fs.writeFileSync(this.file+'.tmp',JSON.stringify(this.rows),{mode:0o600});
    fs.renameSync(this.file+'.tmp',this.file);
    for(const b of this.windows.values())b.broadcast();
  }
  async command(op,a,current){
    if(op==='private')return this.open({id:'private-'+id(),name:'Incognito',private:true},current.data.settings.engine);
    if(op==='switch')return this.open(this.rows.find(r=>r.id===a.id));
    if(!['create','rename'].includes(op)||current.private)throw Error('Open a normal window to manage profiles.');
    const name=cut(a.name,30);
    if(!name||this.rows.some(p=>p.name.toLowerCase()===name.toLowerCase()&&(op==='create'||p.id!==current.profile.id)))throw Error('Choose a unique profile name.');
    if(op==='rename'){current.profile.name=name;this.save();return}
    const row={id:id(),name};this.rows.push(row);this.save();await this.open(row);
  }
  async open(row=this.rows[0],engine){
    if(!row?.id)throw Error('Profile unavailable.');
    const existing=this.windows.get(row.id);
    if(existing){
      if(existing.live){if(existing.window.isMinimized())existing.window.restore();existing.window.focus()}
      return;
    }
    const dir=row.id==='default'||row.private?this.base:path.join(this.base,'profiles',row.id);
    if(!row.private)fs.mkdirSync(dir,{recursive:true,mode:0o700});
    const b=new this.Browser(dir,{manager:this,profile:row,engine});
    this.windows.set(row.id,b);
    try{
      await b.start();
      b.window.once('closed',()=>this.windows.delete(row.id));
    }catch(e){
      this.windows.delete(row.id);
      if(!b.exiting)b.shutdown();
      if(b.live)b.window.destroy();
      throw e;
    }
  }
  owner(e){return [...this.windows.values()].find(b=>b.isShell(e))}
}
module.exports={Profiles,primary};
