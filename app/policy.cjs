'use strict';
const {isIP} = require('node:net');
const {randomBytes} = require('node:crypto');
const {URL} = require('node:url');
const id = () => randomBytes(9).toString('hex');
const cut = (x,n=256) => String(x??'').replace(/[\x00-\x08\x0B-\x1F\x7F\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,n);
function url(raw) {
  try {
    if(typeof raw!=='string'||raw.length>8192) return null;
    const u = new URL(raw);
    return /^(https?):$/.test(u.protocol) && !u.username && !u.password ? u : null;
  } catch {return null}
}
function address(q,engine='google'){
  q=cut(q,8192);
  if(!q) return '';
  if(url(q))return url(q).href;
  if(/^[a-z][a-z0-9+.-]*:/i.test(q)&&!/^[^/ :]+:\d+([/?#]|$)/.test(q))throw Error('Enter a web address starting with https:// or a search.');
  if(!/\s/.test(q)&&/^(localhost\b|\[[0-9a-f:]+\]|[^/]+\.[^/.]+|[^/]+:\d+\/?)/i.test(q)){
    const s=/^(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(q)?'http://':'https://';
    const site=url(s+q); if(site)return site.href;
  }
  return search(q,engine);
}
function search(q,e){
  const bases={google:'https://www.google.com/search?q=',bing:'https://www.bing.com/search?q=',duck:'https://duckduckgo.com/?q=',brave:'https://search.brave.com/search?q=',ecosia:'https://www.ecosia.org/search?q=',yahoo:'https://search.yahoo.com/search?p=',wiki:'https://en.wikipedia.org/w/index.php?search=',u:'https://en.wikipedia.org/w/index.php?search='};
  return (Object.hasOwn(bases,e)?bases[e]:bases.google)+encodeURIComponent(cut(q,1500));
}
function agentURL(s){
  const u=url(s);if(!u||u.protocol!=='https:'||u.port)return false;
  const h=u.hostname.toLowerCase().replace(/\.$/,'');
  return h.includes('.') && !isIP(h) && !/(\.localhost|\.local|\.internal|\.home\.arpa|\.lan|\.test|\.invalid|\.example|\.onion)$/.test(h);
}
function brief(s){const u=url(s);return u?u.origin+u.pathname.slice(0,600):''}
function siteName(s){return url(s)?.hostname||'New tab'}
function validateOps(a){
  if(!Array.isArray(a)||!a.length||a.length>24)throw Error('Provide 1 to 24 actions.');
  return a.map((v,i)=>{
    if(!v||!['fill','choose','toggle','activate','enter','scroll'].includes(v.op))throw Error('Unknown action.');
    if(v.op==='scroll'){if(!['up','down','top','bottom'].includes(v.value))throw Error('Expected up, down, top or bottom.')}
    else if(!/^[a-z0-9]{4,22}-\d{1,7}$/.test(v.ref))throw Error('Use a reference from a fresh read.');
    if(['activate','enter'].includes(v.op)&&i!==a.length-1)throw Error('Activation must be last. Read the page again after navigation.');
    if(['fill','choose'].includes(v.op)&&(typeof v.value!=='string'||v.value.length>5000))throw Error('Provide a value up to 5000 characters.');
    if(v.op==='toggle'&&!['true','false'].includes(v.value))throw Error('Choose true or false.');
    return {op:v.op,ref:v.ref,value:v.value};
  })
}
module.exports={id,cut,url,agentURL,address,search,brief,siteName,validateOps};
