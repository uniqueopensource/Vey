'use strict';
const {agentURL,validateOps,cut,url}=require('./policy.cjs');
const limit=24,concurrency=6;
async function pool(items,job,check=()=>{},width=concurrency){
  let cursor=0;
  const results=Array(items.length);
  async function worker(){
    while(cursor<items.length){
      check();
      const i=cursor++;
      results[i]=await job(items[i],i);
    }
  }
  const done=await Promise.allSettled(Array.from({length:Math.min(width,items.length)},worker));
  const error=done.find(x=>x.status==='rejected');
  if(error)throw error.reason;
  return results;
}
async function scan(b,a,owner,check){
  const {urls,view='headings',keep=true}=a;
  if(!['headings','compact','text','controls'].includes(view)||typeof keep!=='boolean')throw Error('Choose headings, compact, controls or text, and a boolean keep option.');
  if(!Array.isArray(urls)||!urls.length||urls.length>limit||!urls.every(agentURL))throw Error('Choose 1–24 public HTTPS URLs.');
  const need=keep?urls.length:Math.min(urls.length,concurrency);
  if(b.tabs.length+need>120||b.tabs.filter(t=>t.owner===owner).length+need>96)throw Error('Close unused tabs or set keep to false to scan in temporary tabs.');
  const rows=await pool(urls,async(s,i)=>{
    const t=b.add(s,owner,owner==='assistant'&&i===0&&keep);
    try{
      const info=await b.tool('vey_read',{tab:t.id,view,filter:a.filter},owner);
      if(!keep&&info.controls)info.controls=info.controls.map(({ref,...v})=>v);
      if(!keep)delete info.more;
      return keep?{tab:t.id,...info}:info;
    }catch(e){return {tab:keep?t.id:undefined,error:cut(e.message)}}
    finally{if(!keep)b.close(t)}
  },check);
  check();return rows;
}
// Hold every target while resolving. No writes until the full plan is reviewed.
// A navigation or revocation invalidates the plan. Execution can partially succeed.
async function writeMany(b,jobs,owner,check){
  if(!Array.isArray(jobs)||!jobs.length||jobs.length>6||new Set(jobs.map(j=>j?.tab)).size!==jobs.length)throw Error('Use one command per tab, for 1–6 different tabs.');
  if(b.reviewing)throw Error('Another review is active.');
  const selected=jobs.map(j=>{
    const t=b.tabs.find(x=>x.id===j?.tab&&b.canUse(x,owner));
    if(!t||!t.view||t.loading||t.error||b.busy.has(t.id))throw Error('Choose loaded, accessible tabs that are idle.');
    return {t,rev:t.rev,grant:t.grant,url:t.url,j};
  });
  const valid=x=>{
    check();const t=x.t;
    if(t.grant!==x.grant||!b.tabs.includes(t)||!b.canUse(t,owner)||!t.view||t.rev!==x.rev||t.url!==x.url||t.view.webContents.getURL()!==x.url||t.loading||t.error)throw Error('A target changed. Read the tabs again.');
  };
  const inspect=async(x,req)=>{
    valid(x);
    const r=await b.inspect(x.t,x.grant?{...req,sharedOrigin:x.grant.origin}:req);
    if(r?.protectedPage)throw Error('A protected page needs your attention.');
    if(r?.error)throw Error(r.error);
    return r;
  };
  b.reviewing=true;
  for(const {t} of selected)b.busy.add(t.id);
  try{
    const lines=await pool(selected,async(x,i)=>{
      const {j,t}=x;
      const args=await b.compile({tab:t.id,code:j.code,targets:j.targets,values:j.values});
      x.actions=validateOps(await inspect(x,{mode:'resolve',steps:args.steps}));
      const plan=await inspect(x,{mode:'plan',actions:x.actions});
      x.plan=JSON.stringify(plan);
      return (i+1)+'. '+url(t.url).origin+' · '+cut(t.title,65)+'\n'+plan.join('\n');
    },check);
    selected.forEach(valid);
    const review=lines.join('\n\n');
    if(review.length>2200)throw Error('Shorten this batch so every change can be reviewed.');
    const approved=await b.confirm('Apply changes in '+selected.length+' tabs?',review+'\n\nChanges run in parallel. Some may succeed even if others fail.','Allow changes');
    if(!approved)throw Error('User declined. Stop the task.');
    await pool(selected,async x=>{
      const current=await inspect(x,{mode:'plan',actions:x.actions});
      if(JSON.stringify(current)!==x.plan)throw Error('A control changed. Review again.');
    },check);
    selected.forEach(valid);
    const results=await Promise.all(selected.map(async x=>{
      try{return {tab:x.t.id,...await inspect(x,{mode:'apply',actions:x.actions})}}
      catch(e){return {tab:x.t.id,stopped:cut(e.message)}}
    }));
    b.log('Reviewed batch · '+selected.length+' tabs');
    return {results,stopped:results.some(r=>r.stopped)?'Check each tab before retrying.':undefined};
  }finally{b.reviewing=false;for(const {t} of selected)b.busy.delete(t.id)}
}
module.exports={pool,scan,writeMany,limit,concurrency};
