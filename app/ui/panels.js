'use strict';
const engines={google:'Google',u:'U Search',bing:'Bing',duck:'DuckDuckGo',brave:'Brave',ecosia:'Ecosia',yahoo:'Yahoo',wiki:'Wikipedia'};
const views={testing:['terminal','Developer tools'],groups:['layers','Tab groups'],profiles:['globe','Profiles'],vpn:['shield-check','Windows VPN'],offline:['bot','Offline models'],searchOptions:['search','Search engine'],speed:['activity','Network'],files:['scan-text','File tools']};
const sizeLabel=n=>n>1e9?(n/1e9).toFixed(2)+' GB':(n/1e6).toFixed(1)+' MB';
let measured='',checkingSpeed=false,lastResult='',vpnPending=false,vpnRows=[],vpnMessage='',vpnTime=0;
const downloadRates=new Map();
function rate(){
  const now=performance.now();let mbps=0;
  if(state.library?.transfer)update('model',state.library.transfer.received);
  else downloadRates.delete('model');
  for(const r of state.downloads)if(r.state==='progressing')update(r.id,r.received);
  for(const [id,row] of downloadRates)if(now-row.time>5000)downloadRates.delete(id);
  function update(id,bytes){
    let row=downloadRates.get(id);
    if(!row||row.bytes>bytes){row={bytes,time:now,rate:0};downloadRates.set(id,row)}
    if(now-row.time>700){row.rate=(bytes-row.bytes)*.008/(now-row.time);row.bytes=bytes;row.time=now}
    mbps+=row.rate;
  }
  $('speedLabel').textContent=!navigator.onLine?'Offline':mbps>0?mbps.toFixed(1)+' Mbps':measured?measured.mbps+' Mbps':'';
}
setInterval(()=>{if(state)rate()},1000);
function featureState(s,active,initial){
  const priv=s.profile.private;
  document.body.classList.toggle('private',!!priv);
  $('profileSwitch').textContent=priv?'Incognito':Array.from(s.profile.name)[0].toUpperCase();
  $('profileSwitch').title=s.profile.name+' · Profiles';
  $('incognito').hidden=!priv;
  if(initial){
    $('engine').innerHTML=Object.entries(engines).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('');
    if(priv)which='';
  }
  $('engine').value=s.settings.engine;
  $('testingBadge').hidden=!s.testOrigin;
  const r=active.result;
  $('searchPage').hidden=!r;
  const key=JSON.stringify(r);
  if(lastResult!==key&&r){
    $('searchPage').innerHTML='<div class="resultHead"><img width="28" height="28" src="assets/mark.svg" alt=""><strong>U Search</strong>'+btn('settings-2','searchOptions','Change search engine')+'</div>'+
    '<form id="refine"><input aria-label="U Search terms" id="refineText" maxlength="300" value="'+esc(r.q)+'"><button class="primary">'+icon('search')+'Search</button></form>'+
    '<p>Search the web for this query</p><div class="spans">'+['google','bing','duck','brave'].map(id=>'<button class="plain" data-do="webResult" data-engine="'+id+'">'+engines[id]+'</button>').join('')+'</div>'+
    '<h3>Results</h3>'+r.rows.map((row,i)=>'<button data-do="result" data-i="'+i+'" class="hit"><small>'+esc(row.source)+' · '+esc(host(row.url))+'</small><strong>'+esc(row.title)+'</strong></button>').join('')+
    (r.loading?'<p>Checking Wikipedia…</p>':r.unavailable?'<p>Wikipedia unavailable. Local results still work.</p>':'')+
    (!r.loading&&!r.rows.length?'<p>No matches. Try a web provider above or change your search terms.</p>':'');
  }
  lastResult=key;rate();
}
function tabStrip(s,render){
  const seen=new Set();
  return s.tabs.map(t=>{
    const g=s.groups.find(x=>x.id===t.group);
    if(!g)return render(t);
    const lead=seen.has(g.id)?'':'<button class="tag '+g.color+'" data-id="'+g.id+'" data-do="fold" title="Collapse or expand group">'+icon(g.collapsed?'chevron-right':'chevron-down')+esc(g.name)+' <small>'+s.tabs.filter(x=>x.group===g.id).length+'</small></button>';
    seen.add(g.id);
    return lead+(g.collapsed&&s.chosen!==t.id?'':render(t).replace('class="tab','class="tab grouped '+g.color));
  }).join('');
}
function paintVPN(){
  if(which!=='vpn'||!$('vpnRows'))return;
  $('vpnRows').innerHTML=(vpnPending?'<p>Checking Windows…</p>':vpnMessage?'<p role="alert">'+esc(vpnMessage)+'</p>':vpnRows.length?'<p>Windows status at '+esc(time(vpnTime))+'</p>':'<p>No personal Windows VPN profiles found.</p>')+
    (vpnMessage?'':vpnRows.map((r,i)=>'<section class="card"><strong>'+esc(r.name)+'</strong><p>'+esc(r.protocol)+' · '+esc(r.server)+'<br>'+esc(r.status)+(r.split?' · Split tunnel':'')+'</p><button data-do="vpnDial" class="plain" data-i="'+i+'" '+(vpnPending||!['Connected','Disconnected'].includes(r.status)?'disabled':'')+'>'+(r.status==='Connected'?'Disconnect':'Connect')+'</button></section>').join(''));
}
async function vpnRequest(cmd,a){
  if(vpnPending)return;
  vpnPending=true;vpnMessage='';paintVPN();
  try{
    vpnRows=await invoke(cmd,a);vpnTime=Date.now();
    if(cmd==='vpnAdd'){$('newVPN')?.reset();toast('VPN profile created')}
  }catch(e){vpnMessage=e.message;vpnRows=[]}
  finally{vpnPending=false;paintVPN()}
}
setInterval(()=>{if(which==='vpn'&&document.hasFocus()&&!vpnPending&&Date.now()-vpnTime>12000)vpnRequest('vpnProfiles')},5000);
function extraPanel(key){
  if(key==='testing')return '<h2>Page tools</h2>'+group(item('scan-text','Inspect page','inspect','F12'),item('terminal','View page source','source','Ctrl+U'),item('book-marked','Reading mode','reader','Alt+Shift+R'))+
    (state.profile.private?'':'<h3>Selenium WebDriver</h3><p>Test one site in a clean window. Only share the local connection URL with your own test program. It expires after 15 minutes of inactivity.</p>'+
    (state.testOrigin?'<p class="ready break">'+esc(state.testOrigin)+'</p>'+block('Copy Selenium URL','testURL','primary')+block('Stop testing','testStop'):
      '<form id="startTesting"><label>Test site origin<input type="url" required id="testOrigin" placeholder="http://localhost:3000"></label><button class="primary">Start local testing</button></form>')+
    '<p>Works with Selenium Remote for navigation, CSS and XPath lookup, text entry, clicks, assertions and screenshots. Use a site you own or have permission to test.</p>');
  if(key==='searchOptions')return '<h2>Search your way</h2>'+group(select('Default engine','engine',engines))+'<p>U Search ranks your bookmarks, shortcuts, history and a small site directory on this PC. It sends submitted searches to Wikipedia for extra results. AI searches with this choice use Wikipedia only.</p>';
  if(key==='speed')return '<h2>'+(!navigator.onLine?'Offline':measured?measured.mbps+' Mbps':'Internet speed')+'</h2><p>The toolbar shows active file and model download speeds. When idle it shows your last test for this window.</p>'+(measured?'<p>First response in '+measured.first+' ms · '+time(measured.at)+'</p>':'')+
    '<button data-do="measure" class="primary" '+(checkingSpeed?'disabled':'')+'>'+(checkingSpeed?'Measuring…':'Test download speed')+'</button><p>Downloads 10 MB from Cloudflare. This is an estimate and uses your data connection.</p>'+item('shield-check','Windows VPN','vpn');
  if(key==='profiles')return (state.profile.private?'<h2>Incognito</h2><p>Cookies and browsing records stay in this window until it closes. Files you save remain on your computer.</p>'+block('Open Personal profile','normalWindow'):
    '<h2>'+esc(state.profile.name)+'</h2>'+block('Sign in on Google','googleLogin','primary')+'<p>Sign in to Google websites in this profile. Profiles keep separate cookies, bookmarks and browsing history on this device. Chrome Sync is unavailable.</p>'+
    group(...state.profiles.map(p=>'<button class="item" data-do="profileOpen" data-id="'+p.id+'">'+esc(p.name)+'<small>'+(p.id===state.profile.id?'Current':icon('arrow-up-right'))+'</small></button>'))+
    '<form id="newProfile"><label>Profile name<input id="profileName" required maxlength="30" placeholder="Work"></label><div class="spans"><button class="primary" value="create">Create profile</button><button class="plain" value="rename">Rename current</button></div></form>')+
    '<h3>Private browsing</h3>'+item('shield-check','New Incognito window','private','Ctrl+Shift+N');
  if(key==='groups')return '<form id="groupTabs"><label>Group name<input id="groupName" maxlength="28" placeholder="Research"></label><label>Color<select id="groupColor">'+['violet','blue','green','amber','rose'].map(c=>'<option>'+c+'</option>').join('')+'</select></label><p>Choose the tabs to move.</p><div class="groupList">'+state.tabs.map(t=>'<label><input name="tabs" type="checkbox" value="'+t.id+'" '+(t.id===active.id?'checked':'')+'>'+esc(t.title)+'</label>').join('')+'</div><div class="spans"><button class="primary">Create group</button><button type="button" data-do="detach" class="plain">Ungroup selected</button></div></form>'+
    state.groups.map(g=>'<section class="card '+g.color+'" data-id="'+g.id+'"><strong>'+esc(g.name)+'</strong><div class="spans">'+block('Move here','addGroup')+block('Rename','renameGroup')+block('Dissolve','dissolve')+'</div></section>').join('');
  if(key==='offline')return '<h2>Run AI on this PC</h2><p>Download once from Hugging Face. Chat works offline. Browser tasks can visit websites and require review for edits.</p>'+state.library.rows.map(m=>{
    const t=state.library.transfer?.id===m.id?state.library.transfer:null;
    const n=t?.received||m.pending;
    return '<section class="card" data-id="'+m.id+'"><strong>'+esc(m.title)+'</strong><p>'+esc(m.desc)+'<br>'+sizeLabel(m.bytes)+' · '+m.ram+' GB RAM suggested</p>'+
    (state.provider?.id===m.id?'<p class="ready">In use · '+(state.provider.tools?'Browser tasks':'Offline chat')+'</p>':'')+
    (state.library.errors[m.id]?'<p role="alert">'+esc(state.library.errors[m.id])+'</p>':'')+
    (n?'<progress max="'+m.bytes+'" value="'+n+'"></progress><small>'+esc(t?.phase||'Paused')+' · '+sizeLabel(n)+'</small>':'')+
    '<div class="spans">'+(m.installed?block('Chat offline','offlineUse','primary')+block('Browser tasks','offlineTasks'):t?block('Pause','offlinePause'):m.damaged?'<p>File needs replacement.</p>':block(n?'Resume':'Download','offlineDownload','primary'))+
    (m.installed||m.damaged||m.pending&&!t?block('Remove','offlineRemove'):'')+block('Model info','modelInfo')+'</div></section>';
  }).join('')+block('All providers','models');
  if(key==='vpn')return '<h2>Windows VPN</h2><p>Use your provider or workplace server. Windows handles sign-in. A connection can affect other apps and may stay on when U Browser closes.</p><div class="spans">'+block('Refresh','vpnRefresh')+block('Windows settings','vpnSettings')+'</div><div id="vpnRows"></div><h3>Add an IKEv2 profile</h3><form id="newVPN"><label>Name<input id="vpnName" required maxlength="100" placeholder="Work"></label><label>Server<input required maxlength="253" id="vpnHost" placeholder="vpn.example.org"></label><button class="primary">Add profile</button></form><p>Requires an IKEv2 server with EAP. No bundled VPN service or kill switch.</p>';
  if(key==='files')return '<h2>Work offline</h2><p>Open files from this PC. Editing and conversions run locally.</p>'+block('Open a file','openEditor','primary')+'<h3>Create</h3>'+group(item('scan-text','Word document','newDoc'),item('layout-grid','Spreadsheet','newSheet'),item('list-checks','PDF','newPDF'))+'<h3>Convert and organize</h3><p>Open a PDF to add text, split, merge or compress pages and export images. Documents and sheets can be saved as PDF.</p>';
  return '';
}
