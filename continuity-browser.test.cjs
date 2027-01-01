const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit,devices}=require('playwright');
const root=__dirname;
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.statusCode=404;return res.end()}
 res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp'})[path.extname(file)]||'text/html');res.end(fs.readFileSync(file));
});
async function test(engine,opts,url){
 const browser=await engine.launch(engine===chromium&&process.env.INK_CHROMIUM_EXECUTABLE?{executablePath:process.env.INK_CHROMIUM_EXECUTABLE}:{});
 try{
 const ctx=await browser.newContext({...opts,serviceWorkers:'block'}),page=await ctx.newPage(),errors=[];
 page.on('pageerror',err=>errors.push(err.message));page.on('dialog',dialog=>dialog.accept());
 let unblock,hit;const delayed=new Promise(r=>unblock=r),requested=new Promise(r=>hit=r);
 await page.route('**/artists/tennstabs/artist.json',async r=>{hit();await delayed;await r.continue()});
 const preview=url+'index.html?artist_v=1&artist=TENNSTABS&preview_artist=tennstabs&styles=blackwork%2Cillustrative&preview_flash=Ram+skull';
 await page.goto(preview,{waitUntil:'domcontentloaded'});await requested;
 assert(await page.locator('#flashEntryGate').isVisible());
 assert.equal(await page.locator('#requestCard').isVisible(),false);
 assert.equal(await page.locator('#formSteps').isVisible(),false);
 assert.equal(await page.locator('.site-access').isVisible(),false);
 assert.match(await page.locator('#flashEntryBack').getAttribute('href'),/studio\.html\?profile=tennstabs&preview=1/);
 unblock();await page.getByText('Selected artwork attached to this preview.',{exact:false}).waitFor();
 assert.equal(await page.locator('#flashEntryGate').isVisible(),false);
 assert.equal(await page.locator('#formSteps button').nth(1).getAttribute('aria-current'),'step');
 assert.equal(await page.locator('#idea').inputValue(),'Selected artist flash: Ram skull');
 assert(await page.locator('.selected-flash-card img').evaluate(e=>e.naturalWidth>0));assert.equal(await page.locator('#specIdea').innerText(),'Ram skull');assert(await page.locator('#specArt img').isVisible());assert.match(await page.locator('#specOpen').innerText(),/placement/);
 await page.unroute('**/artists/tennstabs/artist.json');
 let releaseArtist,artistHit;const holdArtist=new Promise(r=>releaseArtist=r),artistRequested=new Promise(r=>artistHit=r);
 await page.route('**/artists/tennstabs/artist.json',async r=>{artistHit();await holdArtist;await r.continue()});
 await page.goto(url+'studio.html?profile=tennstabs&preview=1',{waitUntil:'domcontentloaded'});await artistRequested;
 assert(await page.locator('#studioLoading').isVisible());assert.equal(await page.locator('header').isVisible(),false);assert.equal(await page.locator('#installAccess').isVisible(),false);
 releaseArtist();await page.getByRole('heading',{name:'TENNSTABS'}).waitFor();assert.equal(await page.locator('#studioLoading').isVisible(),false);assert.equal(await page.locator('#savedPassBanner').isVisible(),false);
 assert.equal(await page.locator('#publicProfile h1').evaluate(el=>getComputedStyle(el).fontFamily.includes('sans-serif')),true);
 await page.unroute('**/artists/tennstabs/artist.json');
 await page.goto(preview.replace('Ram+skull','Missing+design'));
 await page.getByText('Unable to open this flash').waitFor();
 assert.equal(await page.locator('#requestCard').isVisible(),false);
 assert(await page.locator('#flashEntryBack').isVisible());
 await page.goto(url+'index.html');
 assert(await page.locator('#requestCard').isVisible());assert(await page.locator('.planner-footer .site-access').isVisible());assert.equal(await page.locator('#artistFooterLink').innerText(),'For artists');assert.equal(await page.locator('#navPassLink,#navStudioLink').count(),0);assert.equal(await page.locator('header .site-access').count(),0);await page.locator('#idea').fill('Synthetic moon');assert.equal(await page.locator('#specIdea').innerText(),'Synthetic moon');await page.locator('#forward').click();assert.equal(await page.locator('#specIdea').innerText(),'Synthetic moon');await page.getByRole('button',{name:'Arm',exact:true}).click();await page.locator('.spot').selectOption('Forearm');await page.locator('.side').selectOption('Left');assert.match(await page.locator('#specDetails').innerText(),/Forearm.*Left/);assert.match(await page.locator('#specOpen').innerText(),/scale/);await page.locator('#forward').click();await page.locator('#sizeChoices button[data-size=small]').click();assert.match(await page.locator('#specDetails').innerText(),/2 × 3.5 in.*example/i);
 assert.deepEqual(errors,[]);
 console.log(engine.name()+': delayed selected-flash hydration, artwork identity, failed selection, and legacy planner verified');
 }finally{await browser.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';try{await test(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);if(!process.env.INK_CHROMIUM_ONLY)await test(webkit,devices['iPhone 13'],url)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
