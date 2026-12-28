'use strict';
const fs=require('node:fs'),path=require('node:path');
const {version}=require('./package.json');
const homepage='https://uniqueopensource.github.io/Vey/';
const marketplace={
  name:'uniqueoss-browser',interface:{displayName:'UniqueOSS'},
  plugins:[{name:'u-browser',source:{source:'local',path:'./plugins/u-browser'},
    policy:{installation:'AVAILABLE',authentication:'ON_INSTALL'},category:'Productivity'}]
};
const plugin={
  name:'u-browser',version,description:'Read tabs and review form edits with U Browser on Windows x64. Requires a running browser and the local connector.',
  author:{name:'UniqueOSS',url:'https://uniqueoss.com'},homepage,repository:'https://github.com/uniqueopensource/Vey',
  license:'MIT',keywords:['browser','automation','windows'],
  mcpServers:'./.mcp.json',requires_local_executor:true,interface:{
    displayName:'U Browser',developerName:'UniqueOSS',category:'Productivity',
    shortDescription:'Read tabs and review changes in U Browser.',
    longDescription:'Connect to U Browser on Windows x64. Scan pages in parallel, read text, and fill forms with your approval. Choose which personal tabs to share. Enable the local connector in the running browser.',
    capabilities:['Read','Write'],websiteURL:homepage,brandColor:'#000000',logo:'./assets/mark.svg',
    defaultPrompt:['Use U Browser to open example.com and read its heading.','Compare the headings in my shared U Browser tabs.']
  }
};
// Generate a local marketplace at the user's request. The older Codex
// manifest also works on clients without portable MCP path substitution.
function preparePlugin(profile,exe){
  const root=path.join(profile,'u-browser-plugin');
  if(!path.isAbsolute(exe)||!path.isAbsolute(root)||!fs.statSync(exe).isFile())throw Error('Connector unavailable.');
  if(/[\x00-\x1f\u0085\u2028\u2029\u202a-\u202e\u2066-\u2069‘’“”]/.test(root+exe))throw Error('Unsupported setup path.');
  const mcp={mcpServers:{'u-browser':{command:exe,args:[]}}};
  const json=x=>JSON.stringify(x,null,2)+'\n';
  const files={
    '.agents/plugins/marketplace.json':json(marketplace),
    'plugins/u-browser/.codex-plugin/plugin.json':json(plugin),
    'plugins/u-browser/.mcp.json':json(mcp),
    'plugins/u-browser/assets/mark.svg':fs.readFileSync(path.join(__dirname,'ui/assets/mark.svg'))
  };
  for(const [key,data] of Object.entries(files)){
    const file=path.join(root,key);
    fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
    const temp=file+'.'+require('node:crypto').randomUUID()+'.tmp';
    try{
      fs.writeFileSync(temp,data,{flag:'wx',mode:0o600});
      fs.renameSync(temp,file);
    }finally{try{fs.unlinkSync(temp)}catch{}}
  }
  const cmd="codex plugin marketplace add '"+root.replaceAll("'","''")+"'\ncodex plugin add u-browser@uniqueoss-browser";
  return {root,cmd};
}
module.exports={preparePlugin};
