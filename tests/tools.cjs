'use strict';
const {Menu}=require('electron');
const http=require('node:http'),assert=require('node:assert/strict');
const {promisify}=require('node:util'),run=promisify(require('node:child_process').execFile);
const pageMenu=require('../app/page-menu.cjs');
module.exports=async function tools(b,ok){
  const t=b.current;
  const template=pageMenu.template(b,t,{isEditable:true,inputFieldType:'plainText',selectionText:'Test',editFlags:{}});
  const titles=Menu.buildFromTemplate(template).items.map(x=>x.label);
  ok(['Inspect','View page source','Paste as plain text','Writing direction','Spell check','Help me write','Ask ChatGPT','Emoji'].every(x=>titles.includes(x)),'right-click menu and editor commands');
  await b.command('inspect');
  for(let i=0;i<80&&!t.view.webContents.isDevToolsOpened();i++)await new Promise(r=>setTimeout(r,60));
  const opened=t.view.webContents.isDevToolsOpened();
  t.view.webContents.closeDevTools();
  b.window.webContents.openDevTools({mode:'right'});await new Promise(r=>setTimeout(r,180));
  global.log('DEV',opened,b.window.webContents.isDevToolsOpened(),JSON.stringify(t.view.webContents.getLastWebPreferences()),JSON.stringify(b.window.webContents.getLastWebPreferences()));b.window.webContents.closeDevTools();
  for(const source of [true,false]){
    await b.command('reading',{source});
    const tab=b.current;
    const text=await tab.view.webContents.executeJavaScript('new Promise(r=>{let n=0;let i=setInterval(()=>{const a=document.querySelector("article");if(++n===50||a){clearInterval(i);r(a?.textContent||"")}},40)})');
    ok(source?text.includes('<h1>Demo'):text.includes('Demo /private'),source?'inert HTML source':'reading view');
    b.close(tab);b.select(t);
  }
  if(process.env.RUNNER_ENVIRONMENT!=='github-hosted')return;
  const server=http.createServer((_req,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Test page</title><h1>Local form</h1><input id="product"><button onclick="document.querySelector(\'#result\').textContent=document.querySelector(\'input\').value">Test</button><div id="result"></div>')});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  try{
    await b.command('testStart',{origin});
    const endpoint=b.driver.endpoint;
    const denied=await fetch(endpoint+'/status',{headers:{origin}});
    assert.equal(denied.status,403);
    await run('python',['tests/selenium_test.py'],{timeout:50000,windowsHide:true,env:{...process.env,U_TEST_URL:endpoint,U_TEST_ORIGIN:origin}}).catch(e=>{throw Error(e.message.replaceAll(endpoint,'[test server]').slice(-1900))});
    ok(!b.driver.win&&b.current===t,'real Selenium Python client typed and clicked on isolated loopback test page');
  }finally{b.driver.stop();server.closeAllConnections();server.close()}
};
