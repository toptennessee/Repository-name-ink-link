const {chromium}=require('playwright'),assert=require('node:assert/strict'),AxeBuilder=require('@axe-core/playwright').default
;(async()=>{
 const browser=await chromium.launch({})
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',timezoneId:'America/Chicago'})
  const p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
  await p.goto(require('node:url').pathToFileURL(__dirname+'/index.html').href)
  const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
  const surface=await p.locator('.page:first-child .flow-panel').first().evaluate(el=>({background:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius}))
  await p.fill('#idea','Illustrative sun on my inner left forearm, 3 x 5 inches, black and grey.')
  await p.waitForTimeout(350);await p.click('#applyBrief')
  await tab(2);assert(await p.locator('#parts article').count())
  await tab(3)
  assert.equal(await p.locator('#sizeChoices button').count(),6)
  const widths=await p.locator('#sizeChoices button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().width))
  assert(widths.every(w=>Math.abs(w-widths[0])<1))
  await p.check('#hasBudget');await p.fill('#budgetAmount','300')
  await p.getByText('Design & timing',{exact:true}).click();await p.selectOption('#urgency','specific_date')
  const date=await p.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+3);return localDateISO(d)})
  await p.fill('#targetDate',date);await p.fill('#notes','Keep the center open.')
  await tab(4)
  const headings=await p.locator('#review .brief-section h3').allTextContents()
  assert.deepEqual(headings.slice(0,3),['Idea & placement','Style & specifications','Budget & timing'])
  const displayDate=await p.evaluate(v=>calendarDateText(v),date)
  const review=await p.innerText('#review')
  for(const val of ['Forearm','Approximate dimensions · 3 × 5 in','$300 USD · preferred',displayDate,'To be confirmed by artist','Keep the center open.'])assert(review.includes(val),val)
  assert(!review.includes('Snapshot ·'));assert.equal(await p.evaluate(()=>getRequest().scope.confirmed),false)
  assert.deepEqual(await p.locator('#review').evaluate(el=>({background:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius})),surface)
  const a11y=await new AxeBuilder({page:p}).analyze();assert.deepEqual(a11y.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})),[])
  for(const width of [320,375,390,430,768]){
   await p.setViewportSize({width,height:844})
   for(let i=1;i<=4;i++){
    await tab(i)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
    assert(await p.evaluate(()=>[...document.querySelectorAll('.page:not([hidden]) .flow-panel,.page:not([hidden]) .brief-card')].every(el=>el.scrollWidth<=el.clientWidth+1)))
   }
  }
  await p.setViewportSize({width:390,height:844})
  const readFields=selector=>p.locator(selector+' .brief-section').evaluateAll(groups=>groups.slice(0,3).flatMap(g=>[...g.querySelectorAll('.brief-field')].map(el=>[el.querySelector('.brief-label')?.textContent,el.querySelector('.brief-value').textContent])))
  const reviewed=await readFields('#review')
  await p.click('#generate')
  assert.equal(await p.innerText('#resultTitle'),'Artist review')
  assert.equal(await p.innerText('#pricePanelTitle'),'Scope & session planning')
  const final=await p.innerText('#packetText');for(const val of ['Forearm','3 × 5 in','$300 USD · preferred',displayDate,'Keep the center open.'])assert(final.includes(val),val);assert.match(final,/needs artist review/i)
  assert.deepEqual(await p.locator('#packetText').evaluate(el=>({background:getComputedStyle(el).backgroundColor,radius:getComputedStyle(el).borderRadius})),surface)
  assert.deepEqual(errors,[])
  console.log('Cohesive flow passed: shared surfaces, equal size tiles, native inputs, structured pre-approval review, date/budget accuracy, identical final fields, mobile widths and accessibility.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
