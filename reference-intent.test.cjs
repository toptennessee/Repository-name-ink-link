const {chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs')
const html=fs.readFileSync(__dirname+'/index.html')
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64')
async function exercise(engine,options,url){
 const browser=await engine.launch()
 try{
 const context=await browser.newContext({...options,reducedMotion:'reduce'})
 let p=await context.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000)
 const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
 const waitStatus=t=>p.waitForFunction(t=>document.querySelector('#draftStatus').textContent.includes(t),t)
 const add=async name=>{await p.locator('#referenceFiles').setInputFiles({name,mimeType:'image/png',buffer:png});await p.waitForFunction(()=>!referenceState.loading)}
 const ref=n=>p.locator('#referenceList article').nth(n-1)
 const tag=(n,value)=>ref(n).locator('.ref-focus button[data-value='+value+']')
 const freedom=(n,value)=>ref(n).locator('.ref-freedom button[data-value='+value+']')
 const draftText=()=>p.evaluate(()=>({message:currentMessageText,full:currentBriefText}))
 const wording='  Stay TRUE.\nça va? — 1998  '
 await p.goto(url)
 await p.fill('#idea','A tattoo on my forearm.')
 await add('subject.png');await add('flow.png')
 assert.equal(await p.locator('#referenceList article').count(),2)
 assert.deepEqual(await p.evaluate(()=>referenceState.items.map(r=>[r.intentTags,r.freedom])),[[[],''],[[],'']])
 assert(!await ref(1).locator('.ref-intent').evaluate(el=>el.open))
 assert(!await ref(2).locator('.ref-intent').evaluate(el=>el.open))
 await ref(1).locator('.ref-intent summary').click()
 await tag(1,'subject').click();await tag(1,'style').click();await tag(1,'element').click();await tag(1,'element').click()
 assert.equal(await tag(1,'subject').getAttribute('aria-pressed'),'true')
 assert.equal(await tag(1,'element').getAttribute('aria-pressed'),'false')
 await freedom(1,'inspire').click();await freedom(1,'close').click()
 assert.equal(await freedom(1,'inspire').getAttribute('aria-pressed'),'false')
 assert.equal(await freedom(1,'close').getAttribute('aria-pressed'),'true')
 await ref(1).locator('input').fill('Keep the rose shape.')
 await ref(2).locator('select').selectOption('placement')
 await ref(2).locator('.ref-intent summary').click();await tag(2,'flow').click();await freedom(2,'inspire').click();await freedom(2,'inspire').click()
 assert.deepEqual(await p.evaluate(()=>referenceState.items.map(r=>[r.file.name,r.purpose,r.intentTags,r.freedom])),[['subject.png','inspiration',['subject','style'],'close'],['flow.png','placement',['flow'],'']])
 for(const width of [320,375,390,768]){await p.setViewportSize({width,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)}
 await tab(2);await p.getByRole('button',{name:'Arm',exact:true}).click();await p.locator('.spot').selectOption('Forearm')
 await tab(3);assert(!(await p.isVisible('#letteringPanel')))
 await p.selectOption('#style','lettering');assert(await p.isVisible('#letteringPanel'))
 assert(await p.isDisabled('#letteringChecked'))
 await tab(4);assert(!(await p.evaluate(()=>getRequest().scope.gaps.length>0)))
 assert.match(await p.innerText('#packetText'),/Wording not supplied/)
 await tab(3);await p.fill('#exactLettering',wording);assert.equal(await p.isChecked('#letteringChecked'),false)
 await tab(4);assert(await p.evaluate(()=>getRequest().scope.gaps.length>0));assert.match(await p.innerText('#pending'),/Check the exact lettering/)
 let result=await draftText()
 for(const t of [result.message,result.full]){assert(t.includes(wording));assert.match(t,/Wording not checked/);assert.match(t,/Focus: Subject \/ concept, Art style \/ shading/);assert.match(t,/Keep key elements close to reference/);assert.match(t,/Focus: Placement \/ body flow/)}
 assert(!result.message.includes('flow.png'));assert(result.full.includes('flow.png'));assert.match(result.message,/Reference 2 of 2: Placement photo/)
 await p.click('#back');await tab(3);await p.check('#letteringChecked');await tab(4);
 result=await draftText()
 for(const t of [result.message,result.full]){assert(t.includes(wording));assert.match(t,/Client checked exact wording/)}
 assert.match(await p.innerText('#packetText'),/Exact lettering/)
 assert((await p.locator('#packetText .ticket-facts').textContent()).includes(wording))
 await p.click('#back');await tab(3)
 await p.fill('#exactLettering',wording+'!');assert(!(await p.isChecked('#letteringChecked')))
 await p.check('#letteringChecked');await p.selectOption('#style','fine_line');assert(!(await p.isVisible('#letteringPanel')))
 await tab(4);await tab(3);await p.selectOption('#style','lettering');assert.equal(await p.inputValue('#exactLettering'),wording+'!');assert(!(await p.isChecked('#letteringChecked')))
 await p.check('#letteringChecked')
 await tab(1);await tag(1,'element').click();await tab(3)
 await p.click('#saveLocalDraft');await waitStatus('Draft saved')
 assert.deepEqual(await p.evaluate(async()=>{const d=await draftTransaction('read');return [d.version,d.values.exactLettering,d.references[0].intentTags,d.references[0].freedom,d.checks.letteringChecked===undefined]}),[2,wording+'!',['subject','style','element'],'close',true])
 await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await waitStatus('A draft is saved');await p.click('#resumeLocalDraft');await waitStatus('Draft restored')
 assert.equal(await p.inputValue('#exactLettering'),wording+'!');assert(!(await p.isChecked('#letteringChecked')));assert(!(await p.evaluate(()=>getRequest().scope.confirmed)))
 assert.deepEqual(await p.evaluate(()=>referenceState.items.map(r=>[r.intentTags,r.freedom])),[[['subject','style','element'],'close'],[['flow'],'']])
 assert.deepEqual(Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await referenceState.items[0].file.arrayBuffer())))),png)
 await tab(1);await p.getByRole('button',{name:'Remove reference 1',exact:true}).click()
 assert.deepEqual(await p.evaluate(()=>referenceState.items.map(r=>[r.file.name,r.intentTags,r.freedom])),[['flow.png',['flow'],'']])
 await tab(3);await p.selectOption('#style','fine_line');await tab(4);assert(!(await p.evaluate(()=>getRequest().scope.gaps.length>0)));
 result=await draftText();for(const t of [result.message,result.full]){assert(!t.includes('Exact lettering'));assert(!t.includes(wording));assert(!t.includes('subject.png'));assert(t.includes('Focus: Placement / body flow'))}
 await p.click('#back');await tab(1);await p.getByRole('button',{name:'Remove reference 1',exact:true}).click();await tab(4);
 result=await draftText();assert(!result.message.includes('Reference (1 photo)'));assert(!result.full.includes('Reference images'));assert(!result.full.includes('Exact lettering'))
 // Restore an actual pre-feature v2 record without the new metadata.
 await p.click('#back');await p.evaluate(async()=>{const d=await draftTransaction('read');delete d.values.exactLettering;for(const r of d.references){delete r.intentTags;delete r.freedom}await draftTransaction('save',d,d.id)})
 await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await waitStatus('A draft is saved');await p.click('#resumeLocalDraft');await waitStatus('Draft restored')
 assert.equal(await p.inputValue('#exactLettering'),'');assert.equal(await p.isChecked('#letteringChecked'),false)
 assert.deepEqual(await p.evaluate(()=>referenceState.items.map(r=>[r.intentTags,r.freedom])),[[[],''],[[],'']])
 assert.deepEqual(Buffer.from(await p.evaluate(async()=>Array.from(new Uint8Array(await referenceState.items[0].file.arrayBuffer())))),png)
 assert.deepEqual(errors,[])
 console.log(engine.name()+' reference intent and lettering passed: optional independent tags, design freedom, verbatim text, unchecked drafts, edit invalidation, no non-lettering clutter, original photo bytes, legacy restore and responsive layout.')
 }finally{await browser.close()}
}
;(async()=>{
 const server=http.createServer((req,res)=>{if(new URL(req.url,'http://localhost').pathname.endsWith('/site-access.js')){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(fs.readFileSync(__dirname+'/site-access.js'))}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const url='http://127.0.0.1:'+server.address().port+'/'
 try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);await exercise(webkit,devices['iPhone 13'],url)}
 finally{await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1})
