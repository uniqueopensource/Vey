import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as pe from 'resedit';
import * as asar from '@electron/asar';
import {getCurrentFuseWire} from '@electron/fuses';
const root=path.resolve(process.argv[2]),src=fileURLToPath(new URL('../app',import.meta.url));
const binary=path.join(root,'UBrowser.exe'),arc=path.join(root,'resources','app.asar');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.ok(WebAssembly.validate(asar.extractFile(arc,'commands.wasm')));
for(const file of ['llama/llama-server.exe','llama/llama-server-impl.dll','llama/llama-LICENSE.txt','UBrowser.exe','vey-mcp.exe','resources/app.asar','LICENSE','LICENSES.chromium.html','locales/en-US.pak','icudtl.dat','v8_context_snapshot.bin'])assert.ok(fs.existsSync(path.join(root,file)),file);
assert.equal(fs.existsSync(path.join(root,'resources','default_app.asar')),false);
for(const name of ['UBrowser.exe','vey-mcp.exe']){
 const b=fs.readFileSync(path.join(root,name));
 assert.equal(b.toString('ascii',0,2),'MZ');
 const pos=b.readUInt32LE(60);
 assert.equal(b.readUInt16LE(pos+4),0x8664);
 assert.equal(b.readUInt16LE(pos+24+68),name==='UBrowser.exe'?2:3);
}
const meta=pe.NtExecutableResource.from(pe.NtExecutable.from(fs.readFileSync(binary),{ignoreCert:true}));
const slot=meta.entries.find(i=>i.type==='INTEGRITY'&&i.id==='ELECTRONASAR');
const arr=JSON.parse(Buffer.from(slot.bin).toString('utf8'));
assert.deepEqual(arr,[{file:'resources\\app.asar',alg:'SHA256',value:hash(asar.getRawHeader(arc).headerString)}]);
const vi=pe.Resource.VersionInfo.fromEntries(meta.entries)[0];
assert.equal(vi.getStringValues(vi.getAvailableLanguages()[0]).ProductName,'U Browser');
const flags=await getCurrentFuseWire(binary);
for(const [k,v] of [[0,48],[1,49],[2,48],[3,48],[4,49],[5,49],[7,48]])assert.equal(flags[k],v);
// asar splits lookups on path.sep, so nested keys need native separators on Windows.
for(const key of ['editor-preload.cjs','ui/editor.html','ui/vendor/pdf.mjs','ui/vendor/pdf-lib.js','ui/vendor/worker.mjs','ui/vendor/zip.js'])assert.ok(asar.extractFile(arc,key.split('/').join(path.sep)).length>120,key);
let count=0;
for(const item of asar.listPackage(arc)){
  const key=item.replace(/^[/\\]/,'');
  const entry=asar.statFile(arc,key);
  if(entry.files)continue;
  const data=asar.extractFile(arc,key);
  assert.equal(hash(data),entry.integrity.hash,key+' integrity');
  assert.deepEqual(data,fs.readFileSync(path.join(src,key)),key+' source');
  count++;
}
assert.ok(count>=15);
console.log('PASS: x64 desktop + console binaries, manifest, Electron flags, archive integrity and '+count+' app files matched the source tree.');
