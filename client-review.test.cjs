const {chromium,webkit,devices}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs')
const html=fs.readFileSync(__dirname+'/index.html')
async function exercise(engine,options,url){
 const browser=await engine.launch()
 try{
  const context=await browser.newContext({...options,reducedMotion:'reduce'}),p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6000)
  const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
  const action=p.locator('#generate')
  const checkAction=async(label)=>{
   assert.equal(await action.innerText(),label);assert(await action.isEnabled());assert(!(await p.locator('.dock').isVisible()))
   await action.scrollIntoViewIfNeeded()
   assert(await action.evaluate(btn=>{const b=btn.getBoundingClientRect(),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return hit===btn||btn.contains(hit)}))
   await action.tap();assert(await p.isVisible('#packetCard'));assert(!(await p.isVisible('#requestCard')))
  }
  await p.goto(url);await p.fill('#idea','A moon on my forearm.');await tab(2);await p.getByRole('button',{name:'Arm',exact:true}).tap();await p.locator('.spot').selectOption('Forearm')
  await tab(3);assert.equal(await p.locator('#terms,#billing,#hourRate,#sessionPrice,#piecePrice,#termsOK').count(),0)
  await p.check('#hasBudget');await p.fill('#budgetAmount','750');await p.check('#hardBudget')
  await tab(4);assert.deepEqual(await p.locator('#budgetPriority option').evaluateAll(els=>els.map(e=>e.value)),['discuss','budget'])
  await p.selectOption('#budgetPriority','budget')
  assert.equal(await p.locator('#scopeOK').count(),0);assert.match(await p.innerText('#budgetAwareText'),/\$750 USD maximum/)
  await checkAction('Create my tattoo brief');assert.equal(await p.innerText('#resultTitle'),'Artist review')
  let message=await p.evaluate(()=>currentMessageText)
  assert.match(message,/Client selections confirmed/);assert.match(message,/Confirm fit, time and final price/);assert.match(message,/\$750 USD · maximum/)
  assert.equal(await p.innerText('#midEstimate'),'')
  await p.locator('#back').tap();await tab(1);await p.fill('#idea','Cover-up of an existing tattoo on my forearm. Budget $200 maximum.');await tab(3);await p.selectOption('#coverUp','none')
  await tab(4);assert.match(await p.innerText('#pending'),/cover-up/i)
  await checkAction('Create draft · needs review');assert.equal(await p.innerText('#resultTitle'),'Project draft')
  message=await p.evaluate(()=>currentMessageText);assert.match(message,/Draft · selections not confirmed/);assert.match(message,/Cover-up selection and idea disagree/);assert.match(message,/Budget needs review/)
  await p.locator('#back').tap();await tab(3);await p.selectOption('#coverUp','review');await p.click('#useBudgetSuggestion')
  await tab(4);await checkAction('Create my tattoo brief');assert.match(await p.evaluate(()=>currentMessageText),/Client selections confirmed/);assert.match(await p.evaluate(()=>currentMessageText),/\$200 USD · maximum/)
  await p.locator('#back').tap();await p.click('#saveLocalDraft');await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('Draft saved'));await p.reload()
  await p.click('#resumeLocalDraft');await p.waitForFunction(()=>document.querySelector('#draftStatus').textContent.includes('Draft restored'))
  await tab(4);await checkAction('Create my tattoo brief')
  assert.match(await p.evaluate(()=>currentMessageText),/Client selections confirmed/);assert.deepEqual(errors,[])
  console.log(engine.name()+' client review passed: actual mobile tap, no sticky overlap, no pricing controls, two choices, no checkbox gate, honest draft on conflict, correction and restored draft.')
 }finally{await browser.close()}
}
;(async()=>{
 const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html)})
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/'
 try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);await exercise(webkit,devices['iPhone 13'],url)}
 finally{await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1})
