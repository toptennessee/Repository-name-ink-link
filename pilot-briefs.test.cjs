// Offline mock client briefs. Never contact any real artist or competitor.
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{webkit,devices}=require('playwright');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64');
const cases=[
 {id:'A',idea:'Blackwork botanical dagger, left inner forearm, 3 × 5 inches, maximum $300 for the piece. No existing tattoo. Flexible timing.',body:'Arm',spot:'Forearm',side:'Left',face:'Inner',size:[3,5],style:'blackwork',color:'blackwork',detail:'moderate',cover:'none',budget:300},
 {id:'B',idea:'Illustrative moth on right upper side ribs. Size, color, detail and budget are undecided. No existing tattoo. Flexible timing.',body:'Ribs',spot:'Upper side ribs',side:'Right',style:'illustrative',cover:'none'},
 {id:'C',idea:'Cover an existing tattoo on left forearm with a custom black and grey illustrative raven. Size and detail need assessment. Maximum $600 for the piece. Flexible timing; existing ink image attached.',body:'Arm',spot:'Forearm',side:'Left',style:'illustrative',color:'black_gray',cover:'review',budget:600,reference:true}
];
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1);if(!/^[a-z0-9-]+\.(html|js|css|png|webmanifest)$/.test(name)||!fs.existsSync(path.join(__dirname,name))){res.statusCode=404;return res.end()}res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(path.join(__dirname,name)))});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port+'/',browser=await webkit.launch();try{
for(const c of cases){
 const ctx=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});try{
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return u.hostname==='127.0.0.1'||['blob:','data:'].includes(u.protocol)?r.fallback():r.abort()});
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'',key:''}"}));
 const p=await ctx.newPage();p.setDefaultTimeout(12000);await p.goto(base+'index.html');await p.locator('#idea').fill(c.idea);
 if(c.reference){await p.locator('#referenceFiles').setInputFiles({name:'synthetic-existing-ink.png',mimeType:'image/png',buffer:png});await p.waitForFunction(()=>!referenceState.loading);await p.locator('#referenceList select').selectOption('coverup')}
 await p.locator('#forward').click();await p.getByRole('button',{name:c.body,exact:true}).click();await p.locator('.spot').selectOption(c.spot);await p.locator('.side').selectOption(c.side);if(c.face)await p.locator('.face').selectOption(c.face);
 await p.locator('#forward').click();if(c.size){await p.locator('#sizeChoices button[data-size=medium]').click();await p.locator('#measureWidth').fill(String(c.size[0]));await p.locator('#measureHeight').fill(String(c.size[1]))}
 await p.locator('#style').selectOption(c.style);if(c.color)await p.locator('#colorMode').selectOption(c.color);if(c.detail)await p.locator('#detail').selectOption(c.detail);await p.locator('#coverUp').selectOption(c.cover);
 await p.getByText('Design & timing',{exact:true}).click();await p.locator('#designSource').selectOption('custom');
 if(c.budget){await p.locator('#hasBudget').check();await p.locator('#budgetAmount').fill(String(c.budget));await p.locator('#hardBudget').check()}
 await p.locator('#forward').click();await p.locator('#packetText .ticket-header').waitFor();const brief=await p.evaluate(()=>({message:currentMessageText,header:document.querySelector('#packetText .ticket-header').textContent,review:[...document.querySelectorAll('#packetText .ticket-open li')].map(x=>x.textContent)}));
 assert(brief.message.includes(c.idea));assert(brief.header.includes(c.spot));if(c.budget)assert(brief.header.includes('$'+c.budget+' USD · maximum'));assert(brief.review.length);
 console.log('PILOT_BRIEF '+JSON.stringify({id:c.id,...brief}));
 }finally{await ctx.close()}
}
}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
