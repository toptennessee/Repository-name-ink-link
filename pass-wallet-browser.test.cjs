const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium,webkit,devices}=require('playwright');
const root=__dirname,A='a'.repeat(64),B='b'.repeat(64),BAD='c'.repeat(64),RETRY='d'.repeat(64),BLOCKED='e'.repeat(64),LEGACY='ink-link-private-pass-v1';
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp'})[path.extname(file)]||'text/html');res.end(fs.readFileSync(file));
});
async function exercise(engine,opts,url){
 const browser=await engine.launch(engine===chromium&&process.env.INK_CHROMIUM_EXECUTABLE?{executablePath:process.env.INK_CHROMIUM_EXECUTABLE}:{}),ctx=await browser.newContext({...opts,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[],calls=[];let retryAttempts=0;
 page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
 try{
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'https://mock.example',key:'sb_publishable_synthetic'}"}));
 await ctx.route('https://mock.example/**',async r=>{
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'POST,OPTIONS'};
  if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
  const token=r.request().postDataJSON().p_token;calls.push(token);
  assert.equal(new URL(r.request().url()).pathname,'/rest/v1/rpc/studio_pass_view');
  if(token===RETRY&&retryAttempts++===0)return r.fulfill({status:503,headers,contentType:'application/json',body:JSON.stringify({message:'Temporary outage'})});
  const data=token===RETRY?{artist:'Recovered artist',decision:'pending',appointment:null}:token===BLOCKED?{artist:'Storage blocked artist',decision:'accepted',appointment:null}:token===A?{artist:'Pilot Ash',decision:'pending',appointment:null}:token===B?{artist:'Pilot Prism',decision:'accepted',appointment:null}:null;
  return r.fulfill({status:data?200:400,headers,contentType:'application/json',body:JSON.stringify(data||{message:'Unavailable'})});
 });
 await page.goto(url+'pass.html');await page.locator('#emptyPass').waitFor();assert.equal(await page.locator('#openSavedPass').isVisible(),false);assert(await page.getByRole('link',{name:'Start a tattoo request'}).isVisible());await page.evaluate(({k,t})=>localStorage.setItem(k,t),{k:LEGACY,t:A});
 await page.reload();await page.locator('#passList').getByText('Requested',{exact:true}).waitFor();assert.equal(await page.locator('#openSavedPass').isVisible(),false);await page.getByRole('button',{name:/Pilot Ash/}).click();await page.getByRole('heading',{name:'Pilot Ash',exact:true}).waitFor();
 assert.equal(new URL(page.url()).hash,'');
 await page.getByRole('button',{name:'Open a private pass link'}).click();await page.locator('#savedPassLink').fill(url+'pass.html#pass='+B);await page.getByRole('button',{name:'Open pass',exact:true}).click();await page.getByRole('heading',{name:'Pilot Prism',exact:true}).waitFor();
 assert.equal(await page.locator('#passList button').count(),2);
 assert.equal(new URL(page.url()).hash,'');
 const before=calls.length;await page.goto(url+'pass.html');await page.locator('#savedPasses').waitFor();
 assert.equal(await page.locator('#passCard').isVisible(),false);
 assert.equal(await page.locator('#passList button').count(),2);
 await page.locator('#passList').getByText('Requested',{exact:true}).waitFor();await page.locator('#passList').getByText('Approved',{exact:true}).waitFor();assert.deepEqual(new Set(calls.slice(before)),new Set([A,B]));assert.equal(await page.locator('#openSavedPass').isVisible(),false);
 const markup=await page.locator('#passList').innerHTML();assert(!markup.includes(A)&&!markup.includes(B));
 await page.getByRole('button',{name:/Pilot Ash/}).click();await page.getByRole('heading',{name:'Pilot Ash',exact:true}).waitFor();
 assert.equal(new URL(page.url()).hash,'');
 await page.getByRole('button',{name:/Pilot Prism/}).click();await page.getByRole('heading',{name:'Pilot Prism',exact:true}).waitFor();
 await page.goto('about:blank');await page.goto(url+'pass.html#pass='+BAD);await page.getByText('Unable to open this pass.',{exact:false}).waitFor();
 assert.equal(await page.locator('#passList button').count(),2);assert.equal(await page.evaluate(k=>localStorage.getItem(k),LEGACY),B);
 await page.getByRole('button',{name:/Pilot Ash/}).click();await page.getByRole('heading',{name:'Pilot Ash',exact:true}).waitFor();
 await page.getByRole('button',{name:'Forget on this device'}).click();await page.getByText('Pass forgotten on this device.').waitFor();
 assert.equal(await page.locator('#passList button').count(),1);
 await page.reload();await page.locator('#passList').getByText('Approved',{exact:true}).waitFor();await page.getByRole('button',{name:/Pilot Prism/}).click();await page.getByRole('heading',{name:'Pilot Prism',exact:true}).waitFor();
 assert.equal(await page.locator('#passList button').count(),1);
 // Fresh external pass must survive a failed first verification and reload.
 await page.goto(url+'pass.html#pass='+RETRY);await page.getByText('Unable to open this pass.',{exact:false}).waitFor();
 assert.equal(new URL(page.url()).hash,'#pass='+RETRY,'unverified token must survive a transient failure');
 assert.equal(await page.evaluate(t=>localStorage.getItem('ink-link-private-pass-v2:'+t),RETRY),null);
 await page.reload();await page.getByRole('heading',{name:'Recovered artist',exact:true}).waitFor();
 assert.equal(new URL(page.url()).hash,'');
 // A verified pass whose local storage write fails must retain its link.
 await ctx.addInitScript(t=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='ink-link-private-pass-v2:'+t)throw Error('Quota exceeded');return original.call(this,k,v)}},BLOCKED);
 await page.goto(url+'pass.html#pass='+BLOCKED);await page.getByRole('heading',{name:'Storage blocked artist',exact:true}).waitFor();
 await page.getByText('This pass could not be saved',{exact:false}).waitFor();assert.equal(new URL(page.url()).hash,'#pass='+BLOCKED);
 await page.reload();await page.getByRole('heading',{name:'Storage blocked artist',exact:true}).waitFor();assert.equal(new URL(page.url()).hash,'#pass='+BLOCKED);
 assert.deepEqual(errors,[]);
 console.log(engine.name()+': legacy recovery, two-owner pass selection, invalid token isolation, and selective forgetting passed (mock API)');
 }finally{await browser.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);if(!process.env.INK_CHROMIUM_ONLY)await exercise(webkit,devices['iPhone 13'],url)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
