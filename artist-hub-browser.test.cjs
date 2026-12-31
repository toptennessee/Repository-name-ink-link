const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium,webkit,devices}=require('playwright');
const base=path.resolve(__dirname),pilot=JSON.parse(fs.readFileSync(path.join(base,'artists/tennstabs/artist.json')));
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname.slice(1);
 if(name==='artists/second.artist/artist.json'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({...pilot,handle:'second.artist',displayName:'Second artist',portfolio:[{image:'work.png',title:'Practice design',type:'practice'}],priceGuide:[{label:'Small work',detail:'Ask for quote'}]}))}
 if(name==='artists/second.artist/work.png'){res.setHeader('Content-Type','image/png');return res.end(fs.readFileSync(path.join(base,'icon-192.png')))}
 const file=path.resolve(base,name);if(!file.startsWith(base+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png'})[path.extname(file)]||'text/html');res.end(fs.readFileSync(file));
});
async function run(engine,opts,url){
 const browser=await engine.launch(process.env.INK_CHROMIUM_EXECUTABLE&&engine===chromium?{executablePath:process.env.INK_CHROMIUM_EXECUTABLE}:{}),ctx=await browser.newContext({...opts,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 let apiCalls=0, mode='published';
 const aid='00000000-0000-4000-8000-000000000001';
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'https://mock.example',key:'sb_publishable_synthetic'}"}));
 await ctx.route('https://mock.example/**',async r=>{const u=new URL(r.request().url());apiCalls++;const a={id:aid,handle:mode==='mismatch'?'other':'second.artist',display_name:'Verified Artist',bio:'Verified bio',styles:['blackwork'],palette:'black_gray',coverup_policy:'case',currency:'USD',minimum_amount:75,published:true};await r.fulfill({headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,OPTIONS'},contentType:'application/json',body:JSON.stringify(u.pathname.endsWith('studio_artists')?(mode==='missing'?[]:[a]):[])})});
 try{
  await page.goto(url+'studio.html?profile=tennstabs&preview=1');await page.getByRole('heading',{name:'TENNSTABS'}).waitFor();assert.equal(apiCalls,0);assert.equal(await page.locator('#publicFlashHeading').isVisible(),false);assert.equal(await page.getByRole('link',{name:'Plan a custom tattoo'}).count(),0);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),await page.evaluate(()=>innerWidth));
  await page.goto(url+'studio.html?profile=second.artist&preview=1');await page.getByRole('heading',{name:'Second artist'}).waitFor();assert.equal(apiCalls,0);await page.getByRole('img',{name:'Practice design'}).waitFor();await page.waitForFunction(()=>document.querySelector('.hub-gallery img').naturalWidth>0);assert(await page.getByText('Ask for quote').isVisible());
  await page.goto(url+'studio.html?profile=second.artist');await page.getByRole('heading',{name:'Verified Artist'}).waitFor();await page.getByRole('heading',{name:'Portfolio'}).waitFor();const href=await page.getByRole('link',{name:'Plan a custom tattoo'}).getAttribute('href');const query=new URL(href).searchParams;assert.equal(query.get('studio_profile'),'second.artist');assert.equal(query.get('artist'),'Verified Artist');assert.equal(query.get('min'),'75');await page.getByText('No designs in this view.').waitFor();
  mode='missing';await page.goto(url+'studio.html?profile=second.artist');await page.getByRole('heading',{name:'Artist page unavailable'}).waitFor();assert.equal(await page.getByRole('heading',{name:'Portfolio'}).count(),0);assert.equal(await page.getByRole('link',{name:'Plan a custom tattoo'}).count(),0);
  mode='mismatch';await page.goto(url+'studio.html?profile=second.artist');await page.getByRole('heading',{name:'Artist page unavailable'}).waitFor();assert.equal(await page.getByRole('link',{name:'Plan a custom tattoo'}).count(),0);
  await page.goto(url+'studio.html?profile=unknown&preview=1');await page.getByRole('heading',{name:'Artist preview unavailable'}).waitFor();assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';try{await run(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);console.log('Artist hub Chromium passed');if(!process.env.INK_CHROMIUM_ONLY){await run(webkit,devices['iPhone 13'],url);console.log('Artist hub WebKit passed')}}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
