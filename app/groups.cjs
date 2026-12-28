'use strict';
const {id,cut}=require('./policy.cjs');
const colors=['violet','blue','green','amber','rose'];
function validGroup(g){
  return g&&/^[0-9a-f]{18}$/.test(g.id)&&colors.includes(g.color)&&cut(g.name,28)
    ?{id:g.id,color:g.color,name:cut(g.name,28),collapsed:!!g.collapsed}:null;
}
function groupsFor(tabs){
  const groups=new Map();
  for(const t of tabs)if(t.group)groups.set(t.group.id,t.group);
  return [...groups.values()];
}
function groupTabs(b,a){
  const all=groupsFor(b.tabs),tabs=b.tabs.filter(t=>Array.isArray(a.tabs)&&a.tabs.includes(t.id));
  let g=all.find(x=>x.id===a.id);
  if(a.op!=='create'&&a.op!=='detach'&&!g)throw Error('Select a tab group first.');
  if(a.op==='create'||a.op==='rename'){
    const name=cut(a.name,28);if(!name)throw Error('Enter a group name.');
    if(a.op==='create')g={id:id(),color:colors[all.length%colors.length],collapsed:false};
    g.name=name;if(colors.includes(a.color))g.color=a.color;
    if(a.op==='rename')return;
  }
  if(a.op==='collapse'){g.collapsed=!g.collapsed;return}
  if(a.op==='dissolve'){for(const t of b.tabs)if(t.group===g)delete t.group;return}
  if(!tabs.length||!['detach','create','add'].includes(a.op))throw Error('Choose at least one tab.');
  const rest=b.tabs.filter(t=>!tabs.includes(t));
  let pos=rest.findLastIndex(t=>g&&t.group===g);
  if(g)g.collapsed=false;
  for(const t of tabs)t.group=a.op==='detach'?null:g;
  rest.splice(pos<0?rest.length:pos+1,0,...tabs);
  b.tabs=rest;
}
module.exports={groupTabs,groupsFor,validGroup};
