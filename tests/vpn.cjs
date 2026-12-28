'use strict';
const assert=require('node:assert/strict'),vpn=require('../app/vpn.cjs');
if(process.platform!=='win32'||process.env.GITHUB_ACTIONS!=='true'||process.env.RUNNER_ENVIRONMENT!=='github-hosted')throw Error('Requires a disposable Windows runner.');
(async()=>{
  const name='U Test '+require('node:crypto').randomUUID();
  try{
    const rows=await vpn.profiles({name,server:'vpn.example.org'});
    const p=rows.find(x=>x.name===name);
    assert.ok(p);assert.equal(p.server,'vpn.example.org');assert.equal(p.split,false);
    assert.match(p.protocol,/ikev2/i);assert.equal(p.status,'Disconnected');
    assert.ok((await vpn.profiles()).some(x=>x.name===name));
    console.log('PASS Windows created and enumerated a disconnected IKEv2 profile');
  }finally{
    require('node:child_process').execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',"Remove-VpnConnection -Name '"+name+"' -Force -ErrorAction Stop"]);
  }
})().catch(e=>{console.error(e);process.exitCode=1});
