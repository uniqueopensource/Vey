'use strict';
// Generate packages from the same verified, native Windows bridge.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {zipSync,unzipSync}=require('fflate');
const {spawnSync}=require('node:child_process');
const {version}=require('../app/package.json');
const repo='https://github.com/uniqueopensource/Vey';
const description="Local MCP connector for U Browser. Windows x64 only. Install U Browser, start it and enable Connect assistants in Settings.";
const readme='# U Browser for Windows\n\n'+description+'\n\n[Download the desktop app]('+repo+'/releases/latest). The included executable speaks MCP over stdio. Only use trusted desktop clients. Only share tabs you trust with all local MCP clients. Review each form action. Turn off the connector to prevent new requests. This build is unsigned.\n';
const out=path.resolve('out'),work=path.join(out,'work'),exe=fs.readFileSync(path.join(out,'vey-mcp.exe'));
const license=Buffer.concat([fs.readFileSync('LICENSE'),Buffer.from('\n'),fs.readFileSync('pack/Rust-LICENSES.txt')]);
const emit=(name,x)=>fs.writeFileSync(path.join(out,name),typeof x==='string'||ArrayBuffer.isView(x)?x:JSON.stringify(x,null,2)+'\n');
const check=(file,args=[])=>{
 const input=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})+'\n';
 const res=spawnSync(file,args,{input,encoding:'utf8',timeout:8000,windowsHide:true});
 assert.equal(res.status,0,res.stderr||res.error?.message);
 assert.deepEqual(JSON.parse(res.stdout).result.tools,require('../bridge/tools.json'));
};
check(path.join(out,'vey-mcp.exe'));
const manifest=require('./manifest.json');
assert.equal(manifest.version,version);
const bundle=zipSync({'manifest.json':Buffer.from(JSON.stringify(manifest,null,2)),'server/vey-mcp.exe':exe,'LICENSE.txt':license,'README.md':Buffer.from(readme)});
const zip=unzipSync(bundle);
const entry=JSON.parse(Buffer.from(zip['manifest.json'])).server;
assert.equal(entry.mcp_config.command,'${__dirname}/'+entry.entry_point);
assert.deepEqual(Buffer.from(zip[entry.entry_point]),exe);
emit('U-Browser.mcpb',bundle);
const npm='work/npm/';
fs.mkdirSync(path.join(out,npm),{recursive:true});
emit(npm+'package.json',{name:'@uniqueopensource/vey-mcp',version,description,author:'UniqueOSS',license:'MIT',repository:{type:'git',url:'git+'+repo+'.git'},os:['win32'],cpu:['x64'],bin:{'vey-mcp':'./cli.cjs'},files:['cli.cjs','vey-mcp.exe','README.md','LICENSE.txt'],publishConfig:{registry:'https://npm.pkg.github.com'}});
emit(npm+'vey-mcp.exe',exe);
if(process.platform!=='win32')fs.chmodSync(path.join(out,npm,'vey-mcp.exe'),0o755);
emit(npm+'README.md',readme);
emit(npm+'LICENSE.txt',license);
emit(npm+'cli.cjs',`#!/usr/bin/env node
'use strict';
const child=require('node:child_process').spawn(require('node:path').join(__dirname,'vey-mcp.exe'),[],{stdio:'inherit',windowsHide:true});
child.once('error',()=>{console.error('Unable to start U Browser on this PC.');process.exitCode=1});
child.once('exit',code=>process.exitCode=code??1);
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>child.kill());
`);
check(process.execPath,[path.join(work,'npm','cli.cjs')]);
emit('work/UniqueOSS.Vey.Mcp.nuspec',`<?xml version="1.0"?>
<package><metadata>
<id>UniqueOSS.Vey.Mcp</id><version>${version}</version><authors>UniqueOSS</authors>
<license type="expression">MIT</license><projectUrl>${repo}</projectUrl>
<repository type="git" url="${repo}" />
<description>${description}</description>
<tags>vey browser mcp windows x64</tags>
</metadata><files>
<file src="npm/vey-mcp.exe" target="tools" />
<file src="npm/LICENSE.txt" target="" />
<file src="npm/README.md" target="" />
</files></package>`);
const hash=crypto.createHash('sha256').update(fs.readFileSync(path.join(out,'U-Browser-Portable.zip'))).digest('hex');
emit('u-browser.json',{version,description:'Browser with a Rust command engine and separate AI tabs.',homepage:repo,license:'MIT',architecture:{'64bit':{url:repo+'/releases/download/v'+version+'/U-Browser-Portable.zip',hash}},extract_dir:'UBrowser',bin:'vey-mcp.exe',shortcuts:[['UBrowser.exe','U Browser']]});
console.log('PASS MCPB archive, native connector and npm command');

