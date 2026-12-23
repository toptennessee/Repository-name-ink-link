const {chromium,webkit,devices}=require('playwright')
const assert=require('node:assert/strict')
const url=require('node:url').pathToFileURL(__dirname+'/index.html').href
async function verify(engine,options){
 const browser=await engine.launch({})
 try{
  const context=await browser.newContext({...options,reducedMotion:'reduce'})
  const p=await context.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(5000)
  await p.goto(url)
  assert.equal(await p.locator('#illustration').count(),0)
  assert.equal(await p.evaluate(()=>document.activeElement.tagName),'BODY')
  assert.equal(await p.locator('body').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(11, 11, 12)')
  assert.equal(await p.locator('#forward').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(245, 244, 240)')
  const tab=n=>p.click('nav button:nth-child('+n+')')
  await p.fill('#idea','Small sun on my back.')
  await tab(2)
  assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H2')
  assert.equal(await p.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle),'none')
  // Check the real nodes, not just their displayed values: replacing a native
  // picker or refocusing it during change caused the physical iPhone bug.
  await p.getByRole('button',{name:'Back',exact:true}).click()
  await p.locator('.spot').selectOption('Shoulder blade')
  await p.locator('.side').selectOption('Left')
  await p.evaluate(()=>{
   window.originalSpot=document.querySelector('.spot')
   window.originalSide=document.querySelector('.side')
   window.selectFocusCalls=0
   const originalFocus=HTMLSelectElement.prototype.focus
   HTMLSelectElement.prototype.focus=function(...args){window.selectFocusCalls++;return originalFocus.apply(this,args)}
  })
  await p.locator('.spot').selectOption('Mid back')
  assert.deepEqual(await p.evaluate(()=>({spot:document.querySelector('.spot')===window.originalSpot,side:document.querySelector('.side')===window.originalSide,focus:window.selectFocusCalls,area:{...areas[0]}})),{spot:true,side:true,focus:0,area:{name:'Back',spot:'Mid back',side:'Left',face:''}})
  await p.getByRole('button',{name:'Hand',exact:true}).click()
  await p.locator('.side').selectOption('Right')
  await p.evaluate(()=>window.originalSpot=document.querySelector('.spot'))
  await p.locator('.spot').selectOption('Index finger')
  await p.locator('.face').selectOption('Outer')
  await p.locator('.spot').selectOption('Middle finger')
  assert.equal(await p.locator('.face').inputValue(),'')
  await p.locator('.spot').selectOption('Back of hand')
  assert.equal(await p.locator('.face').count(),0)
  assert.deepEqual(await p.evaluate(()=>({same:document.querySelector('.spot')===window.originalSpot,focus:window.selectFocusCalls,side:areas[0].side,face:areas[0].face})),{same:true,focus:0,side:'Right',face:''})
  await tab(3)
  await p.getByText('Design source, timing & currency',{exact:true}).click()
  await p.selectOption('#urgency','specific_date')
  assert.equal(await p.locator('#targetDate').inputValue(),'')
  assert.equal(await p.locator('#targetDate').getAttribute('type'),'date')
  const grids=()=>p.locator('.select-grid').evaluateAll(els=>els.map(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length))
  for(const width of [320,375,390,430,600,844]){
   await p.setViewportSize({width,height:844})
   assert.deepEqual(await grids(),[1,1],engine.name()+' full-width touch controls at '+width)
   assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
   assert(await p.locator('.select-grid').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1)))
  }
  // The last review text must scroll entirely above the real fixed dock,
  // including when button text wraps or the mobile viewport gets shorter.
  await tab(4)
  for(const [width,height,fontScale] of [[320,568,1],[375,667,1],[390,844,1],[430,932,1],[320,568,1.5],[844,390,1]]){
   await p.setViewportSize({width,height})
   await p.evaluate(scale=>{document.querySelector('#generate').style.fontSize=(16*scale)+'px'},fontScale)
   await p.waitForFunction(()=>{
    const dock=document.querySelector('.dock')
    return Math.abs(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock-height'))-dock.getBoundingClientRect().height)<=1
   })
   await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight))
   const clearance=await p.evaluate(()=>{
    const page=document.querySelector('.page:not([hidden])'),last=page.lastElementChild,dock=document.querySelector('.dock')
    return {bottom:last.getBoundingClientRect().bottom,top:dock.getBoundingClientRect().top}
   })
   assert(clearance.top-clearance.bottom>=16,engine.name()+' review footer clearance at '+width+'x'+height+': '+JSON.stringify(clearance))
  }
  const desktop=await browser.newPage({viewport:{width:1024,height:900},reducedMotion:'reduce'})
  await desktop.goto(url)
  await desktop.click('nav button:nth-child(3)')
  await desktop.getByText('Design source, timing & currency',{exact:true}).click()
  assert.deepEqual(await desktop.locator('.select-grid').evaluateAll(els=>els.map(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)),[2,2])
  await desktop.close()
  assert.deepEqual(errors,[])
  console.log(engine.name()+' studio mobile passed: stable native selects, no refocus, dependent surface reset, no heading ring, dark palette, blank native date, phone and desktop layouts.')
 }finally{await browser.close()}
}
;(async()=>{
 await verify(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 await verify(webkit,devices['iPhone 13'])
})().catch(e=>{console.error(e);process.exitCode=1})
