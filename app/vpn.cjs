'use strict';
// Windows owns the tunnel, credential prompt and credential storage.
const path=require('node:path'),{isIP}=require('node:net');
const {execFile}=require('node:child_process');
function profileName(name){
  if(typeof name!=='string'||!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _().-]{0,99}$/u.test(name)||name!==name.trim())throw Error('Use a VPN name with letters, numbers, dots, spaces or dashes.');
  return name;
}
function host(value){
  if(typeof value!=='string'||(!isIP(value)&&
    (value.length>253||!value.includes('.')||/^[\d.]+$/.test(value)||!value.split('.').every(p=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(p)))))
    throw Error('Enter your provider’s hostname or IP address, without a protocol or port.');
  return value;
}
const script=String.raw`
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$a = [Console]::In.ReadToEnd() | ConvertFrom-Json
if ($a.op -eq 'add') {
  if (Get-VpnConnection | Where-Object Name -eq $a.name) { throw 'Duplicate profile' }
  Add-VpnConnection -Name $a.name -ServerAddress $a.server -TunnelType Ikev2 -AuthenticationMethod Eap -EncryptionLevel Required -SplitTunneling:$false -Force | Out-Null
}
$rows = @(Get-VpnConnection | ForEach-Object { [pscustomobject]@{
  name=[string]$_.Name
  server=[string]$_.ServerAddress
  protocol=[string]$_.TunnelType
  status=[string]$_.ConnectionStatus
  split=[bool]$_.SplitTunneling
} })
ConvertTo-Json -InputObject $rows -Compress
`;
function run(file,args,input){
  if(process.platform!=='win32')throw Error('Windows VPN requires Windows.');
  return new Promise((resolve,reject)=>{
    const bin=path.join(process.env.SystemRoot,'System32',file);
    const child=execFile(bin,args,{windowsHide:true,shell:false,timeout:input?20000:240000,maxBuffer:512000},(err,stdout)=>{
      if(err)return reject(Error(input?'Windows could not read or create this VPN profile. Check for a duplicate name or open VPN settings.':'Windows did not complete the VPN request. Check your profile and try again.'));
      resolve(stdout);
    });
    child.stdin.on('error',()=>{});
    child.stdin.end(input?JSON.stringify(input):'');
  });
}
async function profiles(entry){
  const input=entry?{op:'add',name:profileName(entry.name),server:host(entry.server)}:{op:'list'};
  const result=await run('WindowsPowerShell/v1.0/powershell.exe',['-NoLogo','-NoProfile','-NonInteractive','-Command',script],input);
  const rows=JSON.parse(result.replace(/^\uFEFF/,''));
  if(!Array.isArray(rows))throw Error('Windows VPN status is unavailable.');
  return rows;
}
async function dial(name,connect){
  profileName(name);
  if(!(await profiles()).some(p=>p.name===name))throw Error('Refresh the VPN list first.');
  if(connect)await run('rasphone.exe',['-d',name]);
  else await run('rasdial.exe',[name,'/disconnect']);
  return profiles();
}
module.exports={profiles,dial,profileName,host};
