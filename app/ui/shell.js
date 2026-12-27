'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=(name,cls='')=>`<svg aria-hidden="true" class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.globe}</svg>`;
const btn=(name,doit,title,attrs='')=>`<button class="icon" type="button" data-do="${doit}" aria-label="${esc(title)}" title="${esc(title)}" ${attrs}>${icon(name)}</button>`;
const brand=(name,color='currentColor')=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${color}">${ICONS['brand-'+name]}</svg>`;
const google=`<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M23.5 12.3c0-.86-.08-1.6-.23-2.4H12v4.54h6.46a5.54 5.54 0 0 1-2.4 3.62v3h3.9c2.28-2.12 3.54-5.16 3.54-8.76Z"/><path fill="#34a853" d="M12 24c3.25 0 5.96-1.07 7.96-2.94l-3.9-3a7.23 7.23 0 0 1-4.06 1.12 7.23 7.23 0 0 1-6.8-5H1.16v3.12A12 12 0 0 0 12 24Z"/><path fill="#fbbc05" d="M5.2 14.18a7.2 7.2 0 0 1 0-4.36V6.7H1.16a12 12 0 0 0 0 10.6Z"/><path fill="#ea4335" d="M12 4.82c1.77 0 3.33.6 4.6 1.78l3.44-3.44A11.6 11.6 0 0 0 12 0C7.3 0 3.21 2.7 1.16 6.7L5.2 9.82a7.23 7.23 0 0 1 6.8-5Z"/></svg>`;
const drive=`<svg viewBox="0 0 24 24"><path fill="#0f9d58" d="m0 16 8-14 4 7-8 14z"/><path fill="#4285f4" d="M4 23 0 16h24l-4 7z"/><path fill="#fbbc04" d="M8 2h8l8 14h-8z"/><path fill="#188038" d="M0 16h8l-4 7z"/><path fill="#ea4335" d="M16 16h8l-4 7z"/><path fill="#1967d2" d="m8 2 4 7 4-7z"/></svg>`;
const gmail=`<svg viewBox="0 0 24 24"><path fill="#4285f4" d="M0 6h4.8v15H2a2 2 0 0 1-2-2Z"/><path fill="#34a853" d="M24 6h-4.8v15H22a2 2 0 0 0 2-2Z"/><path fill="#ea4335" d="M1 3.6c1-.8 2-.8 3-.1l8 6 8-6c2-1.5 4 .1 4 2.3v2.6l-12 9-12-9V5.8c0-1 .3-1.6 1-2.2Z"/><path fill="#fbbc04" d="M19.2 4.1l.8-.6c2-1.5 4 .1 4 2.3v2.6l-4.8 3.6Z"/><path fill="#c5221f" d="M4.8 4.1 4 3.5C2 2 0 3.6 0 5.8v2.6L4.8 12Z"/></svg>`;
const host=s=>{try{return new URL(s).hostname}catch{return ''}};
const logo=s=>({'www.google.com':google,'www.youtube.com':brand('youtube','#ff0033'),'github.com':brand('github'),'drive.google.com':drive,'mail.google.com':gmail}[host(s)]||icon('globe'));
const time=t=>new Date(t).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
const apps=[
 ['Search','https://www.google.com/'],['Gmail','https://mail.google.com/'],['Drive','https://drive.google.com/'],['YouTube','https://www.youtube.com/'],
 ['Maps','https://maps.google.com/'],['Calendar','https://calendar.google.com/'],['Docs','https://docs.google.com/'],['Sheets','https://sheets.google.com/'],['Slides','https://slides.google.com/'],['Meet','https://meet.google.com/'],['Photos','https://photos.google.com/'],['Translate','https://translate.google.com/'],['Keep','https://keep.google.com/'],['News','https://news.google.com/'],['Gemini','https://gemini.google.com/'],['Scholar','https://scholar.google.com/']
];
const titles={saved:['list-checks','Saved tasks'],apps:['layout-grid','Google apps'],assistant:['sparkles','Assistant'],history:['history','History'],bookmarks:['book-marked','Bookmarks'],downloads:['download','Downloads'],settings:['settings','Settings'],menu:['layout-grid','Vey'],connect:['plug','Connect assistants'],models:['bot','Choose a model'],activity:['activity','Activity'],appearance:['palette','Appearance']};
let state,active,which=innerWidth>=1110?'assistant':'',timer,tabKey,lastArt,shortKey,waiting=false,selected,layoutKey;
const darkMode=matchMedia('(prefers-color-scheme: dark)');
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,3700)}
async function invoke(cmd,arg){const result=await window.vey.send(cmd,arg);if(result.error)throw Error(result.error);return result.value}
const send=(cmd,arg)=>invoke(cmd,arg).catch(e=>toast(e.message));
function draw(){
  if(!state||$('home').hidden)return;
  const canvas=$('waves'),style=state.settings.wall,dark=document.documentElement.classList.contains('dark');
  const key=[style,dark,canvas.clientWidth,canvas.clientHeight,devicePixelRatio].join('|');
  if(lastArt!==key){lastArt=key;drawLandscape(canvas,style,dark)}
}
function size(){
  if(!state)return;
  const m={top:$('chrome').offsetHeight,side:$('side').offsetWidth,modal:$('dialog').open};
  if(JSON.stringify(m)!==layoutKey){layoutKey=JSON.stringify(m);send('layout',m)}
  draw();
}
function show(p,force=false){
  if(p==='find'){
    if(!active.url)return toast('Open a page to find text.');
    $('find').hidden=false;size();$('needle').focus();$('needle').select();return;
  }
  which=p===which&&!force?'':p;
  $('side').hidden=!which;$('assistant').hidden=which!=='assistant';$('panel').hidden=which==='assistant';
  $('aiToggle').classList.toggle('on',which==='assistant');
  if(which){
    const [name,title]=titles[which];
    $('sideTitle').innerHTML=icon(name)+esc(title);
    const configure=(k,desc)=>{
      const el=$(k);el.hidden=!desc;if(!desc)return;
      const [symbol,action,title]=desc;
      el.title=title;el.setAttribute('aria-label',title);el.dataset.do=action;el.innerHTML=icon(symbol);
    };
    configure('aux1',which==='assistant'?['plus','clearChat','New conversation']:null);
    configure('aux2',which==='assistant'?['settings-2','settings','Assistant settings']:['settings','connect','models','appearance','activity'].includes(which)?['arrow-left',which==='settings'?'menu':'settings','Back']:['settings','settings','Settings']);
    renderPanel();$('panel').scrollTop=0;
  }
  size();
}
function refresh(s){
  if(!s?.tabs?.length)return;
  state=s;active=state.tabs.find(t=>t.id===s.chosen)||state.tabs[0];
  const initial=selected===undefined,changed=selected!==active.id,st=s.settings;
  selected=active.id;
  document.documentElement.classList.toggle('dark',st.theme==='dark'||st.theme==='system'&&darkMode.matches);
  document.title=active.title+' — Vey';
  const key=JSON.stringify([s.chosen,s.tabs]);
  if(key!==tabKey){
    tabKey=key;
    $('tabs').innerHTML=s.tabs.map(t=>`<div class="tab${t.id===s.chosen?' chosen':''}${t.owner!=='personal'?' ai':''}" data-do="select" data-id="${t.id}" role="tab" aria-selected="${t.id===s.chosen}" title="${esc(t.owner==='personal'?t.title:(t.owner==='mcp'?'MCP':'AI')+' · '+t.title)}">
    ${t.loading?icon('refresh-cw','spin'):t.owner!=='personal'?icon('sparkles'):t.url?logo(t.url):icon('globe')}
    <span dir="auto">${esc(t.title)}</span>${t.audio||t.muted?btn(t.muted?'volume-x':'volume-2','mute',t.muted?'Unmute':'Mute'):''}${btn('x','close','Close tab · Ctrl+W')}</div>`).join('');
    if(changed)$('tabs').querySelector('.chosen')?.scrollIntoView({inline:'nearest'});
  }
  if(changed&&!initial)closeFind(false);
  if(changed||document.activeElement!==$('url'))$('url').value=active.url;
  $('back').disabled=!active.back;$('forward').disabled=!active.forward;
  $('reload').disabled=!active.url;$('reload').innerHTML=icon(active.loading?'x':'rotate-cw');$('reload').title=active.loading?'Stop loading':'Reload · Ctrl+R';
  $('star').disabled=!active.url;$('star').classList.toggle('saved',s.bookmarks.some(b=>b.url===active.url));
  $('scale').hidden=active.zoom===100;$('scale').textContent=active.zoom+'%';
  $('origin').innerHTML=icon(active.owner!=='personal'?'sparkles':!active.url?'search':active.url.startsWith('https:')&&!active.error?'lock-keyhole':'triangle-alert');
  $('origin').title=active.owner!=='personal'?'Shared with '+(active.owner==='mcp'?'connected assistants':'the in-app model'):'Address and search';
  $('maximize').innerHTML=icon(s.maximized?'copy':'square');$('maximize').title=s.maximized?'Restore':'Maximize';
  $('home').hidden=!!active.url;$('home').classList.toggle('plain',st.wall==='plain');
  $('error').hidden=!active.error;$('reason').textContent=host(active.url)+' · '+String(active.error||'');
  $('ownership').hidden=active.owner==='personal';$('ownership').textContent=active.owner==='mcp'?'MCP tab':'AI tab';
  $('panic').hidden=!(s.connector||s.running);
  $('shareRow').hidden=!(active.url.startsWith('https:')&&active.owner==='personal'&&(s.connector||s.provider));
  $('shareMcp').hidden=!s.connector;
  $('bridgeBadge').hidden=!s.connector;$('download').classList.toggle('running',s.downloads.some(x=>['progressing','paused','starting'].includes(x.state)));
  const engine={google:'Google',bing:'Bing',duck:'DuckDuckGo'}[st.engine];
  $('searchSymbol').innerHTML=st.engine==='google'?google:icon('search');$('query').placeholder='Search '+engine+' or enter an address';
  if(JSON.stringify(s.shortcuts)!==shortKey){
    shortKey=JSON.stringify(s.shortcuts);
    $('shortcuts').innerHTML=s.shortcuts.map((x,i)=>`<div class="pin"><button data-do="shortcut" data-i="${i}" title="${esc(x.url)}"><span class="tile">${logo(x.url)}</span><span class="name">${esc(x.title)}</span></button><button title="Remove ${esc(x.title)}" data-i="${i}" data-do="removePin" class="remove">${icon('x')}</button></div>`).join('')+(s.shortcuts.length<8?`<div class="pin"><button data-do="addPin" title="Add shortcut"><span class="tile add">${icon('plus')}</span><span class="name">Add</span></button></div>`:'');
  }
  $('modelButton').innerHTML=icon(s.provider?'bot':'zap')+'<span>'+esc(s.provider?.model||'Quick tools')+'</span>'+icon('chevron-down');
  $('helper').textContent=s.provider?'Give me a task. I’ll work in separate tabs and ask before changing a page.':'Read a page, compare tabs or fill a form. Type help for local commands.';
  $('privacy').textContent=s.provider?'Review actions before they run':'Quick tools run on this device';
  $('prompt').placeholder=s.provider?'Describe a task…':'Enter a command…';
  $('connect').innerHTML=(s.connector?'<i class="online"></i>':icon('plug'))+(s.connector?'MCP enabled':'Connect Claude or Codex')+icon('arrow-up-right');
  $('send').innerHTML=icon(s.running?'square':'arrow-up');$('send').title=s.running?'Stop task':'Run command';
  const tips=active.url?[['scan-text','Read this page','read'],['link-2','List page links','links'],['list-checks','Show page controls','controls'],['layers','Compare AI tabs','compare']]:[['layers','Open multiple sites','open '],['search','Search the web','search '],['terminal','Explore quick commands','help']];
  $('quick').innerHTML=tips.map(([n,title,q])=>`<button data-do="quick" data-q="${q}">${icon(n)}${title}${icon('arrow-up-right')}</button>`).join('');
  if(initial)show(which,true);
  else if(['activity','downloads','bookmarks','history','menu','connect','saved'].includes(which)&&document.activeElement?.id!=='filter')renderPanel();
  size();
}
function item(i,name,action,k=''){return `<button class="item" data-do="${action}">${icon(i)}${name}<small>${k||icon('chevron-right')}</small></button>`}
function select(label,key,options){
  return `<label class="pref">${label}<select data-pref="${key}">${Object.entries(options).map(([k,v])=>`<option value="${k}" ${state.settings[key]===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
}
function toggle(label,key){return `<label class="pref">${label}<input type="checkbox" data-pref="${key}" ${state.settings[key]?'checked':''}></label>`}
const group=(...items)=>'<div class="group">'+items.join('')+'</div>';
const empty=(symbol,body)=>'<div class="empty">'+icon(symbol)+body+'</div>';
const block=(text,action,cls='plain')=>`<button data-do="${action}" class="${cls}">${text}</button>`;
const config=()=>JSON.stringify({mcpServers:{vey:{command:state.mcpPath,args:[]}}},null,2);
function records(){
  const filter=($('filter')?.value||'').trim().toLowerCase(),content=state[which].map((x,i)=>{
    if(!(x.title+' '+x.url).toLowerCase().includes(filter))return '';
    const down=which==='downloads',human=n=>n>1048576?(n/1048576).toFixed(1)+' MB':Math.round(n/1024)+' KB';
    const subtitle=down?x.state+' · '+human(x.received)+(x.total?' / '+human(x.total):''):host(x.url)+(x.time?' · '+new Date(x.time).toLocaleDateString():'');
    const attr='data-i="'+i+'"';
    const actions=down?(x.state==='completed'?btn('folder-open','showFile','Show in folder',attr):['paused','progressing','starting'].includes(x.state)?(x.state==='paused'?btn('play','resume','Resume',attr):btn('pause','pause','Pause',attr))+btn('x','cancelFile','Cancel download',attr):''):which==='bookmarks'?btn('trash-2','removeBookmark','Remove bookmark',attr):'';
    return `<div class="record">${down?icon('file-text'):logo(x.url)}<${down?'div':'button data-do="record"'} class="entry" ${attr} title="${esc(x.url)}"><span>${esc(x.title)}</span><small>${esc(subtitle)}</small></${down?'div':'button'}>${actions}</div>`;
  }).join('');
  $('records').innerHTML=content||empty(titles[which][0],filter?'No matches.':'No '+which+' yet.');
}
function renderPanel(){
  const p=$('panel');p.hidden=which==='assistant';if(p.hidden)return;
  let html='';
  if(which==='menu'){
    html=group(item('plus','New tab','new','Ctrl+T'),item('rotate-ccw','Reopen closed tab','reopen','Ctrl+Shift+T'),item('scan-text','Find on page','find','Ctrl+F'),item('printer','Print page','print','Ctrl+P'))+
      group(`<div class="pref">Zoom<div class="row">${btn('minus','zoomOut','Zoom out')}<button class="plain" data-do="resetZoom">${active.zoom}%</button>${btn('plus','zoomIn','Zoom in')}</div></div>`)+
      group(item('history','History','history','Ctrl+H'),item('bookmark','Bookmarks','bookmarks','Ctrl+B'),item('download','Downloads','downloads','Ctrl+J'))+group(item('sparkles','Assistant','assistant','Ctrl+I'),item('list-checks','Saved tasks','saved'),item('layout-grid','Google apps','apps'),item('activity','Activity','activity'),item('settings','Settings','settings','Ctrl+,'));
  }
  if(which==='saved'){
    html='<p>Pick a saved instruction to edit and run. Vey only saves the text, not completed steps. Check prior results before repeating a task.</p>';
    if(!state.saved.length)html+=empty('bookmark','Type a command and use the bookmark beside the Run button to save it.');
    else html+=state.saved.map((x,i)=>'<div class="record"><button data-do="loadTask" data-i="'+i+'" class="entry taskEntry">'+esc(x.text)+'</button>'+btn('trash-2','removeTask','Remove saved task','data-i="'+i+'"')+'</div>').join('');
    html+=block('Back to assistant','assistant');
  }
  if(which==='apps'){
    html='<p>Open a Google service in a personal tab. Some services may require a supported browser for sign-in.</p><div class="appGrid">'+apps.map(([label,url],i)=>'<button data-do="googleApp" data-i="'+i+'">'+(i<4?logo(url):'<span class="initial">'+label[0]+'</span>')+label+'</button>').join('')+'</div>';
  }
  if(which==='settings'){
    html='<h3>Assistant</h3>'+group(item('bot','Choose a model','models',state.provider?'Set up':'Quick tools'),item('plug','Connect assistants','connect',state.connector?'On':'Off'),item('activity','Activity','activity'))+
      '<h3>Browser</h3>'+group(select('Search engine','engine',{google:'Google',bing:'Bing',duck:'DuckDuckGo'}),item('palette','Appearance','appearance'),toggle('Restore personal tabs','remember'),toggle('Save browsing history','history'))+
      '<p>Restore up to 12 personal tabs. AI tabs use separate, temporary profiles.</p>'+block('Clear browsing data','clearData')+
      '<h3>About</h3><p>Vey '+esc(state.version)+' · UniqueOSS<br>Windows x64 · Chromium via Electron</p>';
  }
  if(which==='appearance'){
    html='<h3>Window</h3>'+group(select('Theme','theme',{light:'Light',dark:'Dark',system:'System'}),select('Wallpaper','wall',{mist:'Iris',ink:'Graphite',plain:'Plain'}))+'<p>Use the + tile on a new tab to add shortcuts. Hover over a shortcut to remove it.</p>';
  }
  if(which==='connect'){
    html='<h2>Use your own assistant</h2><p>Connect a trusted MCP client. It can open and read websites in separate MCP tabs and request actions for you to review.</p>'+group(toggle('Enable local connector','connector'))+
      '<p>While enabled, local apps running as you can use these tools. All connected clients share the same temporary MCP tabs. Keep sensitive data out of them.</p>'+
      '<h3>1. Add this server in your client</h3><p>Merge this entry into your MCP configuration, or copy the command path into your client’s local server settings.</p><code>'+esc(config())+'</code>'+block('Copy configuration','copyMCP')+block('Copy command path','copyPath')+
      '<h3>2. Restart the client</h3><p>Keep Vey open. Try asking your assistant to list Vey tabs or open a public website.</p>'+block('View activity','activity');
  }
  if(which==='models'){
    html='<h2>Bring your own model</h2><p>Connect a local Ollama model or use your own provider account. Vey keeps this configuration in memory until you disconnect or close the app.</p>'+
    (state.provider?'<p class="break">Configured · '+esc(state.provider.model)+'</p>'+block('Disconnect model','disconnect'):'')+
    '<form id="model"><label>Provider<select id="provider"><option value="ollama">Ollama on this PC</option><option value="anthropic">Anthropic</option><option value="openai">OpenAI</option><option value="gemini">Google Gemini</option></select></label><label>Model ID<input required id="modelID" autocomplete="off" maxlength="120" placeholder="Installed model ID"></label><label id="secretLabel" hidden>Provider API key<input id="secret" type="password" maxlength="600" autocomplete="off"></label><p id="providerHint">Start Ollama on this PC with a model that can return JSON. Choose an installed local model for offline inference.</p><button class="primary">Use model</button></form><p>Cloud providers receive your prompt and content from the built-in AI tabs. Usage fees may apply. Quick tools need no provider account.</p>'+block('Back to assistant','assistant');
  }
  if(which==='activity'){
    html=block('Stop current tasks','stop')+'<p>Turn off the connector in Settings to prevent new MCP requests. This log resets on exit.</p>'+state.activity.map(x=>'<div class="log"><time>'+time(x.time)+'</time>'+esc(x.text)+'</div>').join('');
    if(!state.activity.length)html+=empty('activity','No activity yet.');
  }
  if(['history','downloads','bookmarks'].includes(which)){
    const q=$('filter')?.value||'';
    html='<input type="search" aria-label="Filter" placeholder="Filter '+which+'" id="filter" value="'+esc(q)+'"><div id="records"></div>'+(which==='history'&&state.history.length?block('Clear history','clearHistory'):which==='downloads'&&state.downloads.length?block('Clear finished downloads','clearDownloads'):'');
  }
  p.innerHTML=html;
  if($('records'))records();
}

function closeFind(clear=true){
  if($('find').hidden)return;
  $('find').hidden=true;$('needle').value='';$('matches').textContent='';
  if(clear)send('find',{text:''});size();
}
function find(next,forward=true){send('find',{text:$('needle').value,forward,next})}
function message(body,user=false,error=false){
  $('intro').hidden=true;
  const el=document.createElement('div');el.className=user?'bubble':error?'reply fail':'reply';
  if(!user){
    el.innerHTML=`<div class="row">${icon('sparkles')} Vey<span class="grow"></span>${btn('copy','copyMessage','Copy text')}</div>`;
  }
  const str=document.createElement('span');str.textContent=body;el.append(str);$('messages').append(el);$('thread').scrollTop=$('thread').scrollHeight;
}
async function task(q){
  if(state.running){await send('stop');return}
  if(waiting||!q.trim())return;
  waiting=true;message(q,true);$('prompt').value='';
  try{message(await invoke('task',{text:q}))}catch(e){message(e.message,false,true)}
  finally{$('progress').hidden=true;waiting=false}
}
function focus(id){$(id).focus();$(id).select()}
async function command(b){
  const d=b.dataset,act=d.do,i=Number(d.i),id=b.closest('[data-id]')?.dataset.id;
  if(titles[act])return show(act);
  switch(act){
    case 'hide':return show('');
    case 'halt':return state.connector?send('prefs',{connector:false}):send('stop');
    case 'share':case 'shareMcp':return send('share',{mcp:act==='shareMcp'});
    case 'close':case 'select':case 'mute':return send(act,{id});
    case 'back':case 'forward':case 'reload':return send('nav',{dir:act==='reload'&&active.loading?'stop':act});
    case 'min':case 'max':case 'exit':return send('window',{action:act});
    case 'new':case 'home':case 'reopen':if(which==='menu')show('');return send(act);
    case 'resetZoom':case 'zoomIn':case 'zoomOut':return send('zoom',{delta:act==='zoomIn'?10:act==='zoomOut'?-10:0});
    case 'bookmark':case 'print':case 'clearHistory':case 'clearData':case 'stop':return send(act);
    case 'find':show('');return show('find');
    case 'prev':return find(true,false);
    case 'closeFind':return closeFind();
    case 'saveTask':return send('saveTask',{text:$('prompt').value});
    case 'removeTask':return send('removeTask',{id:state.saved[i].id});
    case 'loadTask':{
      const text=state.saved[i].text;show('assistant',true);$('prompt').value=text;$('prompt').focus();return;
    }
    case 'googleApp':show('');return send('visit',{text:apps[i][1],fresh:!!active.url});
    case 'shortcut':return send('visit',{text:state.shortcuts[i].url});
    case 'addPin':$('edit').reset();$('dialog').showModal();size();return $('newName').focus();
    case 'cancel':return $('dialog').close();
    case 'removePin':return send('shortcut',{remove:true,url:state.shortcuts[i].url});
    case 'record':return send('visit',{text:state[which][i].url,fresh:true});
    case 'removeBookmark':return send('deleteBookmark',{url:state.bookmarks[i].url});
    case 'showFile':case 'cancelFile':case 'pause':case 'resume':return send('downloads',{action:act.replace('File',''),id:state.downloads[i].id});
    case 'clearDownloads':return send('downloads',{action:'clear'});
    case 'disconnect':await send('model',{disconnect:true});show('assistant',true);return;
    case 'clearChat':if(!waiting){$('messages').innerHTML='';$('intro').hidden=false;$('prompt').value=''}return;
    case 'copyMessage':case 'copyPath':case 'copyMCP':
      await send('copy',{text:act==='copyMessage'?b.closest('.reply').lastElementChild.textContent:act==='copyPath'?state.mcpPath:config()});return toast('Copied');
    case 'quick':
      if(d.q.endsWith(' ')){$('prompt').value=(state.provider?'/':'')+d.q;$('prompt').focus();$('prompt').placeholder=d.q==='open '?'open google.com, github.com':'Enter a search';return}
      return task(d.q);
  }
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)command(b).catch(err=>toast(err.message))});
document.addEventListener('input',e=>{if(e.target.id==='filter')records();if(e.target.id==='needle')find(false)});
document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.dataset.pref){
    try{await invoke('prefs',{[el.dataset.pref]:el.type==='checkbox'?el.checked:el.value})}
    catch(e){toast(e.message);renderPanel()}
  }else if(el.id==='provider'){
    const remote=el.value!=='ollama';
    $('secret').value='';$('secret').required=remote;$('secretLabel').hidden=!remote;$('modelID').value='';
    $('modelID').placeholder=remote?'Model ID from your provider':'Installed model ID';
    $('providerHint').textContent=remote?'Use an API key and a model ID from this provider. A chat subscription alone may not include API access.':'Start Ollama on this PC and choose an installed model that supports JSON.';
  }
});
document.addEventListener('submit',async e=>{
  e.preventDefault();
  try{
    switch(e.target.id){
      case 'location':case 'search':{
        const el=e.target.id==='search'?$('query'):$('url');
        const text=el.value;el.blur();await invoke('visit',{text});$('query').value='';break;
      }
      case 'task':return task($('prompt').value);
      case 'find':return find(true);
      case 'model':await invoke('model',{provider:$('provider').value,model:$('modelID').value,key:$('secret').value});$('secret').value='';show('assistant',true);break;
      case 'edit':await invoke('shortcut',{title:$('newName').value,url:$('newURL').value});$('dialog').close();break;
    }
  }catch(err){if($('dialog').open){$('newURL').setCustomValidity(err.message);$('newURL').reportValidity()}else toast(err.message)}
});
$('newURL').oninput=()=>$('newURL').setCustomValidity('');
$('dialog').addEventListener('close',()=>{$('newURL').setCustomValidity('');size()});
$('prompt').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter'&&!e.shiftKey){e.preventDefault();task($('prompt').value)}};
$('url').onfocus=()=>$('url').select();
$('tabs').onauxclick=e=>{const el=e.target.closest('.tab');if(el&&e.button===1)send('close',{id:el.dataset.id})};
$('tabs').onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX))$('tabs').scrollLeft+=e.deltaY};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!$('dialog').open){
    if(!$('find').hidden)closeFind();
    else if(document.activeElement===$('url')){$('url').value=active.url;$('url').blur()}
    else if(which)show('');
  }
});
function clock(){
  const now=new Date();$('clock').textContent=time(now);$('date').textContent=now.toLocaleDateString(undefined,{weekday:'long',month:'short',day:'numeric'});
}
for(const el of document.querySelectorAll('[data-icon]')){el.innerHTML=icon(el.dataset.icon);if(el.title)el.setAttribute('aria-label',el.title)}
window.vey.listen(({type,value})=>{
  if(type==='state')refresh(value);
  if(type==='toast')toast(value);
  if(type==='focusAddress')focus('url');
  if(type==='focusHome'&&!active?.url)$('query').focus();
  if(type==='found')$('matches').textContent=value.index+' / '+value.count;
  if(type==='panel')show(value);
  if(type==='progress'){$('progress').hidden=false;$('progress').textContent='Step '+value.step+' · '+value.action+'…'}
});
clock();setInterval(clock,15000);window.addEventListener('resize',size);
darkMode.onchange=()=>{if(state)refresh(state)};
const observer=new ResizeObserver(size);observer.observe($('content'));observer.observe($('chrome'));
invoke('state').then(refresh).catch(e=>toast(e.message));
