// Install Playwright, Chromium and @axe-core/playwright, then run with Node.
const pw=require('playwright'),assert=require('node:assert/strict'),AxeBuilder=require('@axe-core/playwright').default
;(async()=>{
const b=await pw.chromium.launch({})
try{
const context=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
let p,errors=[]
async function fresh(){
 if(p)await p.close()
 p=await context.newPage();p.setDefaultTimeout(2500);p.on('pageerror',e=>errors.push(e.message))
 await p.goto(require('node:url').pathToFileURL(__dirname+'/index.html').href)
}
async function text(s){await p.fill('#idea',s);await p.waitForTimeout(300)}
const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
await fresh()
assert.deepEqual(await p.evaluate(()=>[money(.01),money(125.5),money(NaN)]),['$0.01','$125.50','Amount unavailable'])
const errorsAtBoundaries=await p.evaluate(()=>{
 const cases=[[6.25,86.96,5.44],[7.5,17.4,1.31],[7.5,76.6,5.75]]
 return cases.filter(([price,deposit,expected])=>projectEstimate({pricing:{mode:'piece',issues:[],piece:price,deposit}}).depositLow!==expected)
})
assert.deepEqual(errorsAtBoundaries,[])
const monetaryErrors=await p.evaluate(()=>{
 let bad=[]
 for(let cents=1;cents<5000;cents+=17)for(let bp=0;bp<=10000;bp+=37){
  let r=projectEstimate({pricing:{mode:'piece',issues:[],piece:cents/100,deposit:bp/100}})
  let expected=Number((BigInt(cents)*BigInt(bp)+5000n)/10000n)/100
  if(r.depositLow!==expected||Math.round((r.depositLow+r.balanceLow)*100)!==cents)bad.push([cents,bp])
 }return bad
})
assert.deepEqual(monetaryErrors,[])
await text('Full sleeve on my left arm');await p.click('#applyBrief');await p.click('#undoBrief')
assert.deepEqual(await p.evaluate(()=>[areas,$('size').value]),[[],'unknown'])
await text('Moon on inner left forearm');await p.click('#applyBrief');await tab(3);assert.equal(await p.locator('#terms,#billing').count(),0)
await p.fill('#notes','Add a dragon and more coverage.');await tab(2);await p.fill('#edges','Wrap to the elbow')
await tab(4);await p.click('#generate');assert.match(await p.evaluate(()=>currentMessageText),/Wrap to the elbow/);assert.match(await p.evaluate(()=>currentMessageText),/Add a dragon/);await p.click('#back')
await fresh();await text('Moon, 4 by 6 cm, black and grey');await p.click('#applyBrief')
const width=await p.inputValue('#widthIn');assert(Math.abs(+width-4/2.54)<1e-12)
await tab(3);await p.selectOption('#measureUnit','cm');await p.fill('#measureHeight','7');assert.equal(await p.inputValue('#widthIn'),width)
await p.check('#hasBudget');await p.fill('#budgetAmount','5');assert.equal(await p.inputValue('#budgetSlider'),'5')
await fresh()
assert(!(await p.evaluate(()=>readBrief('Would realism suit my forearm?').suggestions)).some(s=>s.field==='style'||s.field==='areas'))
await text('Moon on inner left forearm, full color')
await p.clock.install()
await p.fill('#idea','A simple geometric moon, 3 by 4 inches')
await p.click('#applyBrief');assert.deepEqual(await p.evaluate(()=>areas),[]);assert((await p.innerText('#assistStatus')).includes('description changed'))
await p.clock.runFor(300)
await p.click('#applyBrief');assert.equal(await p.inputValue('#style'),'geometric')
await fresh()
let violations=[]
for(let i=1;i<=4;i++){
 await tab(i)
 const r=await new AxeBuilder({page:p}).analyze();violations.push(...r.violations.map(v=>({step:i,id:v.id,impact:v.impact,targets:v.nodes.map(n=>n.target)})))
 assert.equal(await p.evaluate(()=>document.activeElement.tagName),'H2')
}
assert.deepEqual(violations,[])
await tab(3);await p.getByText('Design & timing',{exact:true}).click();await p.selectOption('#urgency','specific_date');assert(await p.isVisible('#targetDate'))
await tab(4);assert((await p.innerText('#pending')).includes('preferred tattoo date'))
await tab(3);await p.selectOption('#urgency','flexible');await p.check('#hasBudget');await p.fill('#budgetAmount','300')
await p.selectOption('#currency','EUR',{force:true});assert(!(await p.isChecked('#hasBudget')))
await p.check('#hasBudget');await p.fill('#budgetAmount','200');await p.selectOption('#currency','USD',{force:true})
assert(await p.isChecked('#hasBudget'));assert.equal(await p.inputValue('#budgetAmount'),'300')
await tab(4);await p.click('#generate')
assert.equal(await p.evaluate(()=>document.activeElement.id),'resultTitle')
const resultScan=await new AxeBuilder({page:p}).analyze();assert.deepEqual(resultScan.violations.map(v=>v.id),[])
const output=await p.evaluate(()=>currentBriefText);assert(await p.isVisible('#share'));assert(await p.isVisible('#copy'))
assert(output.includes('Snapshot ·')&&output.includes('Release · '+await p.evaluate(()=>APP_REVISION)))
assert.deepEqual(errors,[])
console.log('Audit passed: cents, monetary boundary oracle, no orphan size, stale-term invalidation, measurement preservation, rapid-edit consent, tentative language, date capture, focus and four-step axe scan.')
}finally{await b.close()}
})()
