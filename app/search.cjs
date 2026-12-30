'use strict';
// Small first-party index. Matching and ranking never upload history or bookmarks.
const {cut,url}=require('./policy.cjs');
const directory=[
  ['U Browser • UniqueOSS','github.com/uniqueopensource/Vey'],['UniqueOSS','uniqueoss.com'],['OpenAI ChatGPT','chatgpt.com'],['Claude by Anthropic','claude.ai'],
  ['Google Gemini','gemini.google.com'],['Microsoft Copilot','copilot.microsoft.com'],['Hugging Face • Models','huggingface.co/models'],['Wikipedia • Free encyclopedia','en.wikipedia.org'],
  ['Gmail • Google Mail','mail.google.com'],['YouTube • Videos','www.youtube.com'],['Google Drive','drive.google.com'],['Google Maps','maps.google.com'],['Google Docs','docs.google.com'],
  ['Google Sheets','sheets.google.com'],['Google Translate','translate.google.com'],['Google Scholar','scholar.google.com'],['GITAM University','www.gitam.edu'],['GitHub • Code','github.com'],
  ['Rust programming language','rust-lang.org'],['MDN Web Docs','developer.mozilla.org'],['Python','www.python.org'],['Stack Overflow','stackoverflow.com'],['npm packages','www.npmjs.com'],
  ['Windows support','support.microsoft.com/windows'],['Microsoft Office • Word and Excel','www.microsoft365.com'],['Outlook • Mail','outlook.live.com'],['LinkedIn • Jobs','www.linkedin.com'],
  ['Internet Archive','archive.org'],['OpenStreetMap • Maps','www.openstreetmap.org'],['BBC News','www.bbc.com/news'],['Reuters news','www.reuters.com'],['ISRO • Indian Space Research Organisation','www.isro.gov.in'],
  ['National Portal of India','www.india.gov.in'],['Indian Railways • Tickets','www.irctc.co.in'],['Wikimedia Commons • Images','commons.wikimedia.org'],['arXiv • Research papers','arxiv.org']
].map(([title,host])=>({title,url:new URL('https://'+host).href}));
const words=s=>String(s).normalize('NFKC').toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu)||[];
function rank(q,d){
  const keys=[...new Set(words(cut(q,300)))].slice(0,16),hits=new Map();
  if(!keys.length)return [];
  for(const [source,rows,weight] of [['Bookmarks',d.bookmarks,4],['Shortcuts',d.shortcuts,3],['History',d.history,2],['U directory',directory,1]]){
    for(const item of rows){
      const link=url(item.url);if(!link||hits.has(link.href))continue;
      const title=cut(item.title,140),tokens=words(title+' '+link.hostname+' '+link.pathname);
      const scores=keys.map(key=>tokens.includes(key)?5:tokens.some(t=>t.startsWith(key))?2:0);
      if(!scores.every(Boolean))continue;
      const score=scores.reduce((a,b)=>a+b,weight)+(title.toLowerCase().startsWith(q.toLowerCase())?4:0);
      hits.set(link.href,{title:title||link.hostname,url:link.href,score,source});
    }
  }
  return [...hits.values()].sort((a,b)=>b.score-a.score).slice(0,14);
}
async function articles(q,signal){
  const target='https://en.wikipedia.org/w/rest.php/v1/search/page?limit=6&q='+encodeURIComponent(cut(q,260));
  const r=await fetch(target,{headers:{'User-Agent':'UBrowser/0.3 (https://github.com/uniqueopensource/Vey)'},signal:AbortSignal.any([signal,AbortSignal.timeout(4500)]),redirect:'error',credentials:'omit'});
  if(!r.ok)throw Error('No response');
  return (await r.json()).pages.slice(0,6).map(x=>({source:'Wikipedia',title:cut(x.title,140),url:'https://en.wikipedia.org/wiki/'+encodeURIComponent(x.key)}));
}
function show(b,q,fresh){
  const current=b.current;
  const t=!fresh&&current.owner==='personal'&&!current.view?current:b.add();
  t.lookup?.abort();
  const ctl=t.lookup=new AbortController();
  const result=t.result={q:cut(q,300),rows:rank(q,b.data),loading:true};
  t.title=result.q+' · U Search';b.broadcast();
  return articles(q,ctl.signal).then(rows=>{
    const seen=new Set(result.rows.map(x=>x.url));result.rows.push(...rows.filter(x=>!seen.has(x.url)));
  }).catch(()=>{result.unavailable=true}).finally(()=>{
    result.loading=false;if(!ctl.signal.aborted)b.broadcast();
  });
}
module.exports={rank,articles,show};
