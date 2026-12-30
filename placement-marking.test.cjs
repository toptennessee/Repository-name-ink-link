const {chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs')
const html=fs.readFileSync(__dirname+'/index.html')
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64')
async function exercise(engine,options,url){
 const browser=await engine.launch(engine.name()==='chromium'&&process.env.INK_LINK_CHROMIUM?{executablePath:process.env.INK_LINK_CHROMIUM}:{})
 try{
  const context=await browser.newContext({...options,reducedMotion:'reduce'})
  await context.addInitScript(()=>{
   Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})
   Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
    window.sharedBrief={text:data.text,names:data.files?.map(f=>f.name)||[],bytes:await Promise.all((data.files||[]).map(async f=>[...new Uint8Array(await f.arrayBuffer())]))}
   }})
  })
  let p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(8000)
  const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
  const waitStatus=t=>p.waitForFunction(t=>document.querySelector('#draftStatus').textContent.includes(t),t)
  const marking=()=>p.evaluate(()=>referenceState.items[0].marks)
  const source=()=>p.evaluate(async()=>[...new Uint8Array(await referenceState.items[0].file.arrayBuffer())])
  const marked=()=>p.evaluate(async()=>[...new Uint8Array(await referenceState.items[0].markedFile.arrayBuffer())])
  const add=async()=>{await p.locator('#placementFiles').setInputFiles({name:'body.png',mimeType:'image/png',buffer:png});await p.waitForFunction(()=>!referenceState.loading&&referenceState.items.length===1)}
  const draw=async()=>{
   const canvas=p.locator('#placementCanvas');await canvas.scrollIntoViewIfNeeded();const b=await canvas.boundingBox()
   await p.mouse.move(b.x+b.width*.25,b.y+b.height*.25);await p.mouse.down()
   await p.mouse.move(b.x+b.width*.75,b.y+b.height*.3,{steps:4});await p.mouse.move(b.x+b.width*.7,b.y+b.height*.75,{steps:4});await p.mouse.up()
  }
  await p.goto(url);await p.fill('#idea','A tattoo on my forearm.')
  await tab(2);await p.getByRole('button',{name:'Arm',exact:true}).click();await p.locator('.spot').selectOption('Forearm')
  await p.locator('#placementPhotos summary').click();await add()
  assert.equal(await p.evaluate(()=>referenceState.items[0].purpose),'placement')
  assert.deepEqual(Buffer.from(await source()),png);assert.deepEqual(await marking(),[])
  await p.getByRole('button',{name:'Mark photo',exact:true}).click();await p.waitForSelector('#placementMarkDialog[open]')
  await draw();await p.click('#markUndo');assert(await p.isDisabled('#markUndo'));await draw()
  // Actual tap in touch-enabled context adds an independent dot.
  await p.locator('#placementCanvas').tap({position:{x:20,y:20}})
  await p.click('#markUndo');await p.click('#markDone')
  await p.waitForFunction(()=>!!referenceState.items[0].markedFile&&!document.querySelector('#placementMarkDialog').open)
  let firstMarks=await marking(),firstMarked=await marked()
  assert.equal(firstMarks.length,1);assert(firstMarks[0].length>1);assert.deepEqual(Buffer.from(await source()),png);assert.notDeepEqual(Buffer.from(firstMarked),png)
  assert.deepEqual(firstMarked.slice(0,8),[137,80,78,71,13,10,26,10])
  await p.getByRole('button',{name:'Edit marking',exact:true}).click();await p.click('#markClear');await p.click('#markCancel');assert.deepEqual(await marking(),firstMarks)
  await p.getByRole('button',{name:'Edit marking',exact:true}).click();await draw();await p.click('#markCancel');assert.deepEqual(await marking(),firstMarks)
  await p.locator('#placementPhotoList .referenceThumb').click();assert(await p.isVisible('#referenceDialog'));assert.equal(await p.innerText('#originalDownload'),'Download marked copy');await p.click('#closeReference')
  await tab(1);const ref=p.locator('#referenceList article').first()
  await ref.getByText('What your artist sees',{exact:true}).click()
  assert.match(await ref.locator('.photo-summary').innerText(),/original photo.*placement photo.*drawn placement guide/i)
  await ref.locator('input').fill('Circle shows the shoulder edge.')
  await ref.locator('.ref-intent summary').click();await ref.locator('.ref-focus button[data-value=flow]').click();await ref.locator('.ref-freedom button[data-value=inspire]').click()
  assert.match(await ref.locator('.photo-summary').innerText(),/Placement \/ body flow.*Circle shows the shoulder edge.*original artwork/s)
  assert.doesNotMatch(await ref.locator('.photo-summary').innerText(),/pixels|\d+ px/)
  await tab(3);await p.getByText('Design & timing',{exact:true}).click();assert.equal(await p.inputValue('#paymentMethod'),'');assert.equal(await p.inputValue('#currency'),'USD')
  await tab(4);assert(!await p.evaluate(()=>currentMessageText.includes('Preferred payment')));await p.click('#back')
  await tab(3);await p.selectOption('#paymentMethod','split')
  await p.click('#saveLocalDraft');await waitStatus('Draft saved')
  assert.deepEqual(await p.evaluate(async()=>{const d=await draftTransaction('read');return [d.values.paymentMethod,d.references[0].marks]}),['split',firstMarks])
  await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await waitStatus('A draft is saved');await p.click('#resumeLocalDraft');await waitStatus('Draft restored')
  assert.deepEqual(await marking(),firstMarks);assert.deepEqual(Buffer.from(await source()),png);assert.deepEqual(await marked(),firstMarked)
  assert.equal(await p.inputValue('#paymentMethod'),'split')
  await tab(4);
  const brief=await p.evaluate(()=>({message:currentMessageText,full:currentBriefText,name:referenceState.items[0].markedFile.name}))
  for(const t of [brief.message,brief.full]){assert.match(t,/Preferred payment(?: ·|:) Cash \+ Digital/);assert(t.includes('Client-drawn placement guide (not measured)'))}
  assert(!brief.message.includes('body.png'));assert(!brief.message.includes(brief.name));assert(brief.full.includes('body.png'));assert(brief.full.includes(brief.name));assert.match(brief.message,/Reference \(1 photo\): Placement photo/)
  assert.equal(await p.locator('#resultReferences .photo-download').count(),2)
  await p.click('#share');await p.waitForFunction(()=>!!window.sharedBrief)
  const shared=await p.evaluate(()=>window.sharedBrief);assert.deepEqual(shared.names,['Ink-Link-brief.pdf','body.png',brief.name]);assert.deepEqual(Buffer.from(shared.bytes[1]),png);assert.deepEqual(shared.bytes[2],firstMarked)
  await p.click('#back');await tab(2);await p.locator('#placementPhotos summary').click();await p.getByRole('button',{name:'Edit marking',exact:true}).click();await p.click('#markClear');await p.click('#markDone');await p.waitForFunction(()=>!referenceState.loading&&!document.querySelector('#placementMarkDialog').open)
  assert.deepEqual(await marking(),[]);assert.equal(await p.evaluate(()=>referenceState.items[0].markedFile),null);assert.deepEqual(Buffer.from(await source()),png)
  await p.evaluate(async()=>{const d=await draftTransaction('read');delete d.values.paymentMethod;delete d.references[0].marks;await draftTransaction('save',d,d.id)})
  await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url);await waitStatus('A draft is saved');await p.click('#resumeLocalDraft');await waitStatus('Draft restored')
  assert.equal(await p.inputValue('#paymentMethod'),'');assert.deepEqual(await marking(),[]);assert.deepEqual(Buffer.from(await source()),png)
  assert.deepEqual(errors,[])
  console.log(engine.name()+' placement marking passed: mouse + touch, undo, cancel, clear, exact original bytes, derivative restore, both attachments, human photo summary, payment preference and legacy drafts.')
 }finally{await browser.close()}
}
;(async()=>{
 const server=http.createServer((req,res)=>{if(new URL(req.url,'http://localhost').pathname.endsWith('/site-access.js')){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(fs.readFileSync(__dirname+'/site-access.js'))}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const url='http://127.0.0.1:'+server.address().port+'/'
 try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);if(!process.env.INK_LINK_CHROMIUM_ONLY)await exercise(webkit,devices['iPhone 13'],url)}
 finally{await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1})
