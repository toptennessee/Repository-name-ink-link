const {chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict')
const http=require('node:http'),fs=require('node:fs');let url=process.env.INK_LINK_TEST_URL
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64')
async function exercise(engine,options){
 const browser=await engine.launch()
 try{
  const context=await browser.newContext({...options,reducedMotion:'reduce'})
  const errors=[];let p
  async function fresh(idea){
   if(p)await p.close()
   p=await context.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>errors.push(e.message))
   await p.goto(url);await p.fill('#idea',idea)
  }
  const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');if(await p.evaluate(()=>step)>n-1)await p.click('nav button:nth-child('+n+')')}
  async function place(region,spot,side,face){
   await tab(2);await p.getByRole('button',{name:region,exact:true}).click()
   await p.locator('.spot').selectOption(spot);await p.locator('.side').selectOption(side)
   if(face)await p.locator('.face').selectOption(face)
   await tab(3)
  }
  async function approve(){
   await tab(4);assert(!(await p.evaluate(()=>getRequest().scope.gaps.length>0)),await p.innerText('#pending'))
   
   const result=await p.evaluate(()=>({message:currentMessageText,full:currentBriefText}))
   assert.equal(await p.locator('#midEstimate,#resultPricing').count(),0)
   assert(result.message.length<result.full.length)
   assert(!result.message.includes('Snapshot ·')&&result.full.includes('Snapshot ·'))
   return result
  }
  // Mobile declutter: blank suggestions, sequential navigation, link currency, native sharing.
  await fresh('A personal design')
  await p.waitForTimeout(400);assert(!(await p.isVisible('#assist')))
  assert(!(await p.isEnabled('nav button:nth-child(4)')))
  await p.fill('#idea','Fine line on my left forearm');await p.waitForTimeout(400);assert(await p.isVisible('#assist'))
  await p.fill('#idea','A personal design');await p.waitForTimeout(400);assert(!(await p.isVisible('#assist')))
  await tab(3);assert(!(await p.isVisible('#currency')));assert.equal(await p.inputValue('#currency'),'USD')
  await p.goto(url+'?artist_v=1&artist=Studio&min_currency=CAD')
  assert.equal(await p.inputValue('#currency'),'CAD');assert(!(await p.isVisible('#currency')))
  await p.evaluate(()=>{Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.sharedBrief={text:data.text,files:(data.files||[]).map(f=>[f.name,f.type,f.size])}}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})})
  await p.fill('#idea','Exact personal idea');await tab(4);
  assert(await p.isVisible('#share'));assert(await p.isVisible('#copy'));assert.equal(await p.locator('#downloadBrief,#printBrief').count(),0)
  await p.click('#share');await p.waitForFunction(()=>window.sharedBrief)
  const shared=await p.evaluate(()=>window.sharedBrief);assert(shared.text.includes('Idea: Exact personal idea'));assert(shared.files.some(f=>f[1]==='application/pdf'&&f[2]>0))
  // 1. Actual unknowns survive; no silently manufactured style/detail.
  await fresh('Moon on my inner left forearm. I am undecided about style and size.')
  await place('Arm','Forearm','Left','Inner')
  assert.equal(await p.inputValue('#style'),'unknown');assert.equal(await p.inputValue('#detail'),'unknown');assert.equal(await p.inputValue('#colorMode'),'unknown');assert.equal(await p.inputValue('#designSource'),'unknown');assert.equal(await p.inputValue('#coverUp'),'unknown')
  let r=await approve();assert(r.message.includes('Needs artist review:')&&r.message.includes('Decide style, color, detail, design approach, and cover-up status')&&r.message.includes('Size open'))
  await fresh('Something meaningful for my dad on my forearm.')
  await place('Arm','Forearm','','')
  await tab(4);assert(await p.isVisible('#reviewPricingContext'));assert(!(await p.isVisible('#budgetAwareBox')))
  assert.match(await p.innerText('#reviewPricingContext'),/What goes into your tattoo/)
  r=await approve()
  assert(r.message.includes('Client selections as entered')&&r.message.startsWith('Arm / Forearm')&&r.message.includes('side and surface')&&r.message.includes('Decide style, color, detail, design approach, and cover-up status'))
  assert(!r.message.includes('What goes into your tattoo')&&!r.message.includes('Black & grey')&&!r.message.includes('Custom design'))
  await fresh('A tiny 2-inch sun on my left wrist. I have $40.')
  await place('Arm','Wrist','Left','')
  await p.click('#sizeChoices button[data-size=tiny]');assert.equal(await p.inputValue('#widthIn'),'');assert.equal(await p.inputValue('#heightIn'),'')
  assert.match(await p.innerText('#sizeStanding'),/2-inch/)
  await p.click('#useBudgetSuggestion');r=await approve()
  assert(r.message.includes('2-inch')&&!r.message.includes('1.5 × 1.5'))
  await p.click('#back');await tab(3);await p.fill('#measureWidth','2');await p.fill('#measureHeight','2')
  await p.click('#sizeChoices button[data-size=medium]');assert.equal(await p.inputValue('#widthIn'),'2');assert.equal(await p.inputValue('#heightIn'),'2')
  await p.click('#sizeChoices button[data-size=unknown]');assert.equal(await p.inputValue('#widthIn'),'2')
  r=await approve();assert(r.message.includes('2 × 2 in'))
  await fresh('A sun on my right wrist.')
  await place('Arm','Wrist','Right','')
  await p.click('#sizeChoices button[data-size=tiny]');r=await approve()
  assert(r.message.includes('(size example)')&&r.message.split('Needs artist review:')[1].includes('Confirm exact size')&&!r.message.includes('width example')&&!r.message.includes('size-tier example'))
  // 2. A contradictory structured choice cannot reach approved output.
  await fresh('A cover-up over an old tattoo on my inner left forearm. My budget is $200 maximum.')
  await place('Arm','Forearm','Left','Inner');await p.check('#hasBudget');await p.fill('#budgetAmount','500')
  assert(await p.isVisible('#coverWarning'));assert(await p.isVisible('#budgetSuggestion'))
  await tab(4);assert(await p.evaluate(()=>getRequest().scope.gaps.length>0));assert(await p.isEnabled('#share'));assert.match(await p.innerText('#resultTitle'),/Project draft/)
  r=await p.evaluate(()=>({message:currentMessageText,full:currentBriefText}))
  assert(r.message.includes('Draft · selections not confirmed')&&r.message.includes('Cover-up selection and idea disagree')&&r.message.includes('Budget needs review'))
  await p.click('#back');await tab(3);await p.selectOption('#coverUp','review');await p.click('#useBudgetSuggestion')
  assert.equal(await p.inputValue('#budgetAmount'),'200');assert(await p.isChecked('#hardBudget'))
  r=await approve();assert(r.message.includes('$200 USD · maximum')&&r.message.includes('Artist to assess cover-up'))
  // 3. Multi-session budget is kept as such, not compared to a total.
  await fresh('I want a black and grey full sleeve on my left arm with botanicals and open skin. It needs to cover up an old tattoo on my upper arm. I am not sure about the exact style or dimensions. I can spend $500 per appointment, but I do not know the total budget.')
  await place('Arm','Whole arm','Left','Wraps around')
  await p.selectOption('#colorMode','black_gray');await p.selectOption('#coverUp','review')
  await p.click('#useBudgetSuggestion');assert.equal(await p.inputValue('#budgetBasis'),'session')
  await tab(4);assert(await p.evaluate(()=>getRequest().scope.gaps.length>0));await tab(2);await p.fill('#edges','Shoulder to wrist, wrapping the whole arm.');await tab(3)
  assert.equal(await p.inputValue('#widthIn'),'')
  assert(!(await p.innerText('#planningNote')).includes('project budget $500'))
  r=await approve();assert(r.message.includes('$500 USD per appointment')&&r.message.includes('Total project budget not established')&&r.message.includes('Decide style'))
  console.log(engine.name()+' sleeve message:\n'+r.message)
  // 4. Micro flash, exact budget and no cover-up negation.
  await fresh('Simple lettering on my inner right wrist. No cover-up. My budget is $150 maximum.')
  await place('Arm','Wrist','Right','Inner');await p.click('#sizeChoices button[data-size=tiny]');await p.fill('#measureWidth','1');await p.fill('#measureHeight','1')
  await p.selectOption('#style','lettering');await p.selectOption('#detail','simple');await p.click('#useBudgetSuggestion')
  assert(!(await p.isVisible('#coverWarning')));assert.match(await p.innerText('#planningNote'),/minimum/)
  r=await approve();assert(r.message.includes('1 × 1 in')&&r.message.includes('$150 USD · maximum'))
  // 5. Moving placement and complex detail; no made-up dollar number.
  await fresh('Intricate moon on my left ribs.')
  await place('Ribs','Upper side ribs','Left');await p.selectOption('#detail','complex');await p.click('#sizeChoices button[data-size=medium]')
  assert.match(await p.innerText('#timeDriverText'),/Curved or moving areas.*Dense detail/)
  r=await approve();assert(!r.message.includes('$'))
  // 6. Local draft interruption and actual byte-for-byte image preservation.
  await fresh('Moon on my inner left forearm. $125.50/session is my budget.')
  await p.locator('#referenceFiles').setInputFiles({name:'moon.png',mimeType:'image/png',buffer:png})
  await p.waitForFunction(()=>!referenceState.loading)
  assert.equal(await p.evaluate(()=>referenceState.items.length),1,await p.innerText('#referenceStatus'))
  await place('Arm','Forearm','Left','Inner');await p.click('#useBudgetSuggestion')
  assert.equal(await p.inputValue('#budgetAmount'),'125.5');assert.equal(await p.inputValue('#budgetBasis'),'session')
  await p.click('#saveLocalDraft');await p.waitForFunction(()=>!draftBusy)
  assert.match(await p.innerText('#draftStatus'),/^Draft saved/)
  assert.deepEqual(await p.evaluate(async()=>{const d=await draftTransaction('read');return [d.version,d.references[0].name,d.references[0].type,d.references[0].bytes.byteLength]}),[2,'moon.png','image/png',png.length])
  await p.close();p=await context.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(url)
  await p.click('#resumeLocalDraft');await p.waitForFunction(()=>!draftBusy)
  assert.match(await p.innerText('#draftStatus'),/^Draft restored/)
  assert.equal(await p.inputValue('#budgetBasis'),'session');assert.equal(await p.inputValue('#budgetAmount'),'125.5')
  assert.equal(await p.inputValue('#style'),'unknown')
  const restored=await p.evaluate(async()=>Array.from(new Uint8Array(await referenceState.items[0].file.arrayBuffer())))
  assert.deepEqual(Buffer.from(restored),png)
  console.log(engine.name()+' original image bytes restored after closing and reopening tab.')
  r=await approve();assert(r.message.includes('Reference (1 photo)')&&!r.message.includes('moon.png')&&r.full.includes('moon.png')&&r.message.includes('$125.50 USD per appointment'))
  // Additional cue precision and explicit reconciliation.
  const cues=await p.evaluate(()=>[
   coverCue('No cover-up. No scars.'),coverCue('Rework an old tattoo'),budgetCue('A budget of $1,200.50 per session.'),budgetCue('The artist quoted $500.'),budgetCue('$100 or $200'),budgetCue('USD $300 total.')
  ])
  assert.equal(cues[0],'');assert(cues[1]);assert.equal(cues[2].amount,1200.5);assert.equal(cues[2].basis,'session');assert(cues[3].ambiguous&&cues[4].ambiguous);assert.equal(cues[5].currency,'USD')
  await fresh('A scar on my left ribs. Budget $350.');await place('Ribs','Upper side ribs','Left');await p.click('#confirmNoCover');await p.click('#keepBudgetChoice')
  assert(!(await p.isVisible('#coverWarning')));assert(!(await p.isVisible('#budgetSuggestion')))
  await tab(1);await p.fill('#idea','A scar on my left ribs. Budget $400.');await tab(4);assert(await p.evaluate(()=>getRequest().scope.gaps.length>0))
  assert.deepEqual(errors,[])
  console.log(engine.name()+' six integrity scenarios passed, including cue ambiguity, explicit overrides, invalidation and draft recovery.')
 }finally{await browser.close()}
}
;(async()=>{
 const server=url?null:http.createServer((req,res)=>{if(new URL(req.url,'http://localhost').pathname.endsWith('/site-access.js')){res.setHeader('Content-Type','text/javascript; charset=utf-8');return res.end(fs.readFileSync(__dirname+'/site-access.js'))}res.setHeader('Content-Type','text/html; charset=utf-8');res.end(fs.readFileSync(__dirname+'/index.html'))})
 if(server){await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));url='http://127.0.0.1:'+server.address().port}
 try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true});await exercise(webkit,devices['iPhone 13'])}
 finally{if(server)await new Promise(resolve=>server.close(resolve))}
})().catch(e=>{console.error(e);process.exitCode=1})

