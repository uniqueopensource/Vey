'use strict';
const {WebContentsView,session}=require('electron'),page=require('./page.cjs');
const {validateOps}=require('./policy.cjs'),{dispatch}=require('./codex.cjs');
async function check(b,prefs){
  if(b.checking)throw Error('A browser check is running.');
  const start=performance.now();
  const v=new WebContentsView({webPreferences:{...prefs,session:session.fromPartition('u-self-test')}});
  const w=v.webContents;b.checking=true;
  try{
    v.setBounds({x:0,y:0,width:540,height:300});
    const tabs=await dispatch({op:'tabs'},(n,a)=>b.tool(n,a,'assistant'));
    if(!Array.isArray(tabs))throw Error('Cannot list AI tabs.');
    await w.loadURL('data:text/html;charset=utf-8,'+encodeURIComponent('<h1>Browser check</h1><label>Product <input></label><button onclick="this.innerText=document.querySelector(\'input\').value">Try</button>'));
    const read=opts=>w.executeJavaScriptInIsolatedWorld(101,[{code:'('+page.toString()+')('+JSON.stringify(opts)+')'}]);
    const r=await read({mode:'read',view:'headings'});
    if(r.headings[0]!=='Browser check')throw Error('Heading read failed.');
    const {steps}=await b.compile({tab:'check',code:'fa',targets:['Product','Try'],values:['Verified']});
    const actions=validateOps(await read({mode:'resolve',steps}));
    const plan=await read({mode:'plan',actions});
    if(plan.error)throw Error(plan.error);
    const x=await read({mode:'apply',actions});
    if(x.applied?.length!==2||!await w.executeJavaScript('document.querySelector("button").textContent==="Verified"'))throw Error('Fill or click failed.');
    return 'Browser check passed in '+Math.ceil(performance.now()-start)+' ms. Tab listing, reading, typing and clicking worked on a local test page. No model request was sent.';
  }finally{b.checking=false;if(!w.isDestroyed())w.close({waitForBeforeUnload:false})}
}
module.exports={check};
