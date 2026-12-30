// Cross-platform packer. Pass an unpacked official Windows x64 Electron directory,
// an empty staging location, and the compiled Windows stdio connector.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import * as asar from '@electron/asar';
import * as pe from 'resedit';
import {FuseVersion,FuseV1Options as F,flipFuses,getCurrentFuseWire} from '@electron/fuses';
const base=fileURLToPath(new URL('../',import.meta.url));
const [runtime,target,connector]=process.argv.slice(2).map(x=>path.resolve(x));
assert.ok(runtime&&target&&connector,'Arguments required: unpacked Electron, output directory, vey-mcp.exe');
assert.equal(fs.readFileSync(path.join(runtime,'version'),'utf8').trim(),'45.8.2');
if(fs.existsSync(target)&&fs.readdirSync(target).length)throw Error('Use an empty staging directory.');
fs.cpSync(runtime,target,{recursive:true});
const original=path.join(target,'electron.exe'),exe=path.join(target,'UBrowser.exe');
const resources=path.join(target,'resources'),archive=path.join(resources,'app.asar');
fs.rmSync(path.join(resources,'default_app.asar'),{force:true});
await asar.createPackage(path.join(base,'app'),archive);
fs.copyFileSync(connector,path.join(target,'vey-mcp.exe'));
fs.cpSync(path.join(path.dirname(connector),'llama'),path.join(target,'llama'),{recursive:true});
fs.copyFileSync(path.join(base,'LICENSE'),path.join(target,'LICENSE-U-Browser.txt'));
fs.copyFileSync(path.join(base,'START.txt'),path.join(target,'Start here.txt'));
fs.copyFileSync(path.join(base,'pack','Rust-LICENSES.txt'),path.join(target,'LICENSE-Rust.txt'));
const hash=crypto.createHash('sha256').update(asar.getRawHeader(archive).headerString).digest('hex');
const meta=[{file:'resources\\app.asar',alg:'SHA256',value:hash}];
const appInfo=JSON.parse(fs.readFileSync(path.join(base,'app/package.json'),'utf8'));
const bin=pe.NtExecutable.from(fs.readFileSync(original),{ignoreCert:true});
const r=pe.NtExecutableResource.from(bin);
const ico=pe.Data.IconFile.from(fs.readFileSync(path.join(base,'pack','Vey.ico')));
pe.Resource.IconGroupEntry.replaceIconsForResource(r.entries,1,1033,ico.icons.map(i=>i.data));
const version=pe.Resource.VersionInfo.fromEntries(r.entries)[0];
const lang={lang:1033,codepage:1200};
const nums=appInfo.version.split('.').map(Number);
version.setFileVersion(...nums,0,1033);version.setProductVersion(...nums,0,1033);
version.setStringValues(lang,{CompanyName:'UniqueOSS',ProductName:'U Browser',InternalName:'UBrowser',FileDescription:'U Browser',OriginalFilename:'UBrowser.exe',LegalCopyright:'Copyright © 2026 UniqueOSS and contributors'});
version.outputToResourceEntries(r.entries);
const data=Buffer.from(JSON.stringify(meta),'utf8');
r.entries.push({type:'INTEGRITY',id:'ELECTRONASAR',...lang,bin:data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)});
r.outputResource(bin);
fs.writeFileSync(exe,Buffer.from(bin.generate()));fs.unlinkSync(original);
const fuses={version:FuseVersion.V1,[F.RunAsNode]:false,[F.EnableCookieEncryption]:true,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,[F.EnableEmbeddedAsarIntegrityValidation]:true,[F.OnlyLoadAppFromAsar]:true,[F.GrantFileProtocolExtraPrivileges]:false};
await flipFuses(exe,fuses);
const actual=await getCurrentFuseWire(exe);
for(const [k,v] of Object.entries(fuses))if(k!=='version')assert.equal(actual[k],v?49:48,'Fuse '+k);
const dirs=[],files=[];
function list(dir){for(const info of fs.readdirSync(dir,{withFileTypes:true})){
 const abs=path.join(dir,info.name),rel=path.relative(target,abs).split(path.sep).join('\\');
 if(info.isDirectory()){dirs.push(rel);list(abs)}else{files.push(rel)}
}}
list(target);
const remove=files.map(rel=>'  Delete "$INSTDIR\\'+rel+'"').concat(dirs.reverse().map(rel=>'  RMDir "$INSTDIR\\'+rel+'"'));
fs.writeFileSync(path.join(path.dirname(target),'uninstall-files.nsh'),remove.join('\r\n')+'\r\n');
console.log('Built',files.length,'files. Verified hardware-independent Electron flags. App header SHA-256',hash);
