// Exercise the actual source helpers without a browser or ambient application state.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const text=fs.readFileSync(__dirname+'/index.html','utf8')
const extract=(a,b)=>text.slice(text.indexOf(a),text.indexOf(b,text.indexOf(a)))
const ctx=vm.createContext({console})
vm.runInContext("let globalCurrency='USD',areas=[]; const $=id=>({value:globalCurrency});",ctx)
for(const [a,b] of [['const BASE =','// Artist rules are a public'],['function budgetText','function renderTerms'],['function exampleReady','setupSizing();renderTerms()'],['function classify','function calendarDateText'],['function extendedCoverage','function renderScopeOptions']])vm.runInContext(extract(a,b),ctx)
const q={currency:'USD',size:'large',placement:'rib',areas:[{name:'Ribs',spot:'Upper side ribs',side:'Left',face:''}],styleCategory:'realism',detailLevel:'complex',colorMode:'black_gray',coverUp:'none',designSource:'custom',artistClass:'working_artist',pricing:{mode:'unknown',hasBudget:true,budget:100,hard:true,issues:[]}}
const options=ctx.scopeOptions(q,null)
assert.equal(options.length,3)
assert.deepEqual(Array.from(options,o=>o.title),['Adjust the size','Simplify detail','Reconsider placement only if flexible'])
const checkGuidance=(req,amount)=>{
 const msg=ctx.planningMessage(req)
 assert.match(msg,/Your artist will confirm what fits/)
 assert.match(msg,/not a quote/)
 assert.deepEqual(msg.match(/\$[\d,]+(?:\.\d+)?/g),[amount])
 assert(!/covers this|below this|above that|overlaps part|\d+–\d+ hours|\/hour/.test(msg))
 assert.equal(ctx.projectEstimate(req),null)
 return msg
}
assert.match(checkGuidance(q,'$100'),/within your .* maximum/)
// The client's selected priority guides the conversation without changing the
// actual amount, currency, budget basis, firmness or requested scope.
for(const [scopePriority,copy] of [
 ['Help me balance scope and budget',/Explore size and detail options/],
 ['Stay within my budget',/what size or detail could fit/],
 ['Keep the design and discuss the total',/Keep your design as requested/]
]){
 for(const hard of [false,true])for(const basis of ['project','session']){
  const req={...q,scopePriority,pricing:{...q.pricing,hard,basis}}
  const before=JSON.stringify(req),msg=checkGuidance(req,'$100')
  assert.match(msg,copy)
  assert.match(msg,hard?/maximum/:/target/)
  assert(!msg.includes(hard?' target.':' maximum'))
  assert.equal(msg.includes('per appointment'),basis==='session')
  assert.equal(JSON.stringify(req),before)
 }
}
const high={...q,pricing:{...q.pricing,budget:50000}}
assert.match(checkGuidance(high,'$50,000'),/within your .* maximum/)
assert.deepEqual(ctx.scopeOptions(high,null),options)
assert.deepEqual(ctx.scopeGuidance(high),ctx.scopeGuidance(q))
const noBudget={...q,pricing:{...q.pricing,hasBudget:false}}
assert.equal(ctx.scopeOptions({...q,pricing:{...q.pricing,budget:0}},null).length,0)
assert.equal(ctx.scopeOptions(noBudget,null).length,0)
assert(!ctx.planningMessage(noBudget).includes('$'))
const cover={...q,coverUp:'review'}
assert.equal(ctx.scopeGuidance(cover).title,'Cover-up consultation')
assert.equal(ctx.scopeOptions(cover,null)[0].title,'Cover-up first')
assert(!ctx.scopeOptions(cover,null).some(o=>o.title==='Adjust the size'))
const sleeve={...q,size:'extra_large',areas:[{name:'Arm',spot:'Whole arm'}]}
assert.equal(ctx.scopeGuidance(sleeve).title,'Plan the sessions')
assert.equal(ctx.scopeOptions(sleeve,null)[0].title,'Plan in stages')
assert.match(ctx.scopeOptions(sleeve,null)[0].body,/not necessarily the total cost/)
assert.match(checkGuidance(sleeve,'$100'),/multiple appointments/)
const eur={...q,currency:'EUR'}
assert.match(ctx.planningMessage(eur),/€100 EUR/)
assert.deepEqual(ctx.scopeGuidance(eur),ctx.scopeGuidance(q))
vm.runInContext("areas=[{spot:'Whole arm'}];globalCurrency='EUR'",ctx)
assert.match(checkGuidance(q,'$100'),/within your .* maximum/)
const small={...q,size:'medium',placement:'back',styleCategory:'fine_line'}
assert.equal(ctx.scopeGuidance(small).title,'Allow time for detailed work')
assert.match(ctx.planningMessage(small),/single session may be possible/)
const quote={...q,pricing:{mode:'hourly',issues:[],hasBudget:true,budget:100,rate:200,from:2,to:3,minimum:0,fee:0,deposit:20}}
const snapshot=JSON.stringify(quote)
const est=ctx.projectEstimate(quote)
assert.equal(est.low,400);assert.equal(est.high,600);assert.match(est.basis,/\$200\/hour/)
assert.match(ctx.budgetFit(quote,est),/above that amount/)
assert.match(ctx.budgetFit({...quote,pricing:{...quote.pricing,budget:500}},est),/covers part/)
assert.equal(ctx.scopeOptions({...quote,pricing:{...quote.pricing,budget:600}},est).length,0)
ctx.scopeOptions(quote,est);assert.equal(JSON.stringify(quote),snapshot)
const example=ctx.projectEstimate({...q,pricing:{...q.pricing,mode:'example'}})
assert(example.low>0&&example.high>=example.low&&example.basis.includes('uncalibrated'))
console.log('Budget-to-scope logic passed: no assumed price, no false fit at any budget, currency-independent effort, cover-up and extended coverage, entered-price arithmetic, deliberate example mode and unchanged scope.')
