// Install Playwright and Chromium, then run with Node.
const pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{const browser=await pw.chromium.launch({});try{
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(2500);let errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>{Object.defineProperty(navigator,'share',{value:async data=>window.shared={text:data.text,files:(data.files||[]).map(f=>f.name)}});Object.defineProperty(navigator,'canShare',{value:({files})=>!!files.length})})
await p.goto(require('node:url').pathToFileURL(__dirname+'/index.html').href)
const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64')
const add=async(name,buffer=png)=>{await p.locator('#referenceFiles').setInputFiles({name,mimeType:'image/png',buffer});await p.waitForFunction(()=>!referenceState.loading)}
await add('idea.png');assert.equal(await p.locator('#referenceList article').count(),1)
await p.locator('#referenceList input').fill('Keep the moon shape, not the background');await p.locator('#referenceList select').selectOption('coverup')
assert((await p.innerText('#pending')).includes('cover-up'))
await tab(3);await p.selectOption('#coverUp','review');await p.click('nav button:first-child')
await p.locator('#referenceList select').selectOption('inspiration')
await tab(3);await p.selectOption('#coverUp','none');await p.click('nav button:first-child')
assert.equal((await p.evaluate(()=>readBrief('Full sleeve on my left arm').suggestions.find(s=>s.field==='areas'))).value[0].spot,'Whole arm')
assert.equal(await p.inputValue('#colorMode'),'unknown')
await add('bad.png',Buffer.from('%PDF-1.2'));assert.equal(await p.locator('#referenceList article').count(),1);assert((await p.innerText('#referenceStatus')).includes('Earlier references are still here'))
await p.getByRole('button',{name:'Open reference 1',exact:true}).click();assert(await p.isVisible('#referenceDialog'));assert.equal(await p.locator('#originalDownload').getAttribute('download'),'idea.png');await p.click('#closeReference')
await p.fill('#idea','Moon');await tab(2);await p.getByRole('button',{name:'Arm',exact:true}).click();await p.locator('.spot').selectOption('Whole arm');await p.locator('.side').selectOption('Left');await p.locator('.face').selectOption('Wraps around');await p.fill('#edges','From wrist to shoulder all around')
await tab(3);await p.check('#hasBudget');await p.fill('#budgetAmount','300')
assert((await p.innerText('#planningNote')).includes('multiple appointments'));assert(!(await p.locator('#planningCard').textContent()).includes('$180'));assert((await p.innerText('#planningTotal')).includes('Plan the sessions'));assert(!(await p.innerText('#planningTotal')).includes('$300'))
await tab(4);assert(await p.isVisible('#budgetAwareBox'));await p.selectOption('#budgetPriority','budget');await p.click('#generate')
assert(!(await p.innerText('#packetText')).includes('idea.png'));assert((await p.innerText('#packetText')).includes('Reference (1 photo)'));assert((await p.innerText('#packetText')).includes('Keep the moon'));assert((await p.innerText('#packetText')).includes('Stay within my budget'))
await p.click('#share');assert.deepEqual((await p.evaluate(()=>window.shared)).files,['Ink-Link-brief.pdf','idea.png']);assert(!(await p.evaluate(()=>window.shared.text)).includes('idea.png'))
await p.click('#back');await tab(3);assert.equal(await p.locator('#billing,#terms').count(),0)
await p.click('nav button:first-child');await add('other.png');await p.getByRole('button',{name:'Remove reference 2',exact:true}).click();assert.equal(await p.locator('#referenceList article').count(),1)
await tab(4);await p.click('#generate');assert.equal(await p.innerText('#midEstimate'),'');assert(!(await p.evaluate(()=>currentBriefText)).includes('other.png'))
await p.emulateMedia({media:'print'});assert(await p.isVisible('#packetText'));await p.emulateMedia({media:'screen'});await p.click('#back');await p.click('nav button:first-child')
for(const w of [320,375,390,430]){await p.setViewportSize({width:w,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)}
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
assert.deepEqual(errors,[]);console.log('References, invalid-file preservation, notes, human photo handling, original download, file sharing, scope invalidation, full-sleeve budget guidance and mobile passed.')
}finally{await browser.close()}})()
