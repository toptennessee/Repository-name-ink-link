// Install Playwright and its Chromium browser, then run with Node.
const pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{const browser=await pw.chromium.launch({});try{
let p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(2500);let errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.goto(require('node:url').pathToFileURL(__dirname+'/index.html').href)
const click=s=>p.locator(s).click(),tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
await p.fill('#idea','A fine-line moon on my inner left forearm, 4 x 6 inches, black and grey.');await p.waitForTimeout(350);await click('#applyBrief')
await tab(3);assert.equal(await p.locator('#artistClass:visible').count(),0);assert.equal(await p.locator('#size:visible').count(),0)
assert.equal(await p.inputValue('#measureWidth'),'4');await p.selectOption('#measureUnit','cm');assert.equal(await p.inputValue('#measureWidth'),'10.16');assert.equal(await p.inputValue('#widthIn'),'4')
await p.fill('#measureWidth','20.32');await p.fill('#measureHeight','30.48');assert.equal(await p.inputValue('#size'),'extra_large')
await p.fill('#measureWidth','10.16');await p.fill('#measureHeight','15.24')
await click('#sizeChoices button[data-size=unknown]');assert.equal(await p.inputValue('#widthIn'),'4');await click('#clearDimensions');assert.equal(await p.inputValue('#widthIn'),'');await tab(1);await p.fill('#idea','A fine-line moon on my inner left forearm, black and grey.');await p.waitForTimeout(350);await click('#applyBrief');await tab(3)
await click('#sizeChoices button:nth-child(2)');assert.equal(await p.inputValue('#size'),'small')
await p.check('#hasBudget');await p.fill('#budgetAmount','350')
await tab(4);await click('#generate')
let text=await p.evaluate(()=>currentBriefText);assert(text.includes('Budget · $350 USD · preferred'));assert(!text.includes('Total · $'));assert(text.includes('Approximate dimensions · 5.08 × 8.89 cm'))
await click('#back');await tab(3)
assert.equal(await p.locator('#billing,#terms,#hourRate,#piecePrice,#sessionPrice').count(),0)
await p.selectOption('#colorMode','full_color');await tab(4);await click('#generate')
assert((await p.evaluate(()=>currentBriefText)).includes('Full color'));assert.equal(await p.innerText('#midEstimate'),'')
assert(!(await p.isVisible('#compare')));await click('#back');await tab(3)
for(let w of [320,375,390,430,768]){await p.setViewportSize({width:w,height:844});for(let i=1;i<=4;i++){await tab(i);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),w)}}
await tab(3);await p.setViewportSize({width:390,height:844});await p.waitForTimeout(300);
// Retain pure artist-side arithmetic coverage without exposing rate entry to clients.
const calculations=await p.evaluate(()=>{
 const make=pricing=>projectEstimate({currency:'USD',pricing:{issues:[],deposit:null,...pricing}})
 return [make({mode:'hourly',rate:200,from:2,to:3,minimum:600,fee:50,deposit:20}),make({mode:'piece',piece:750}),make({mode:'session',perSession:500,sessions:3,deposit:0}),make({mode:'piece',piece:100,deposit:100}),make({mode:'hourly',rate:125.5,from:1.5,to:2,minimum:0,fee:0}),projectEstimate(getRequest())]
})
assert.deepEqual(calculations.map(e=>e&&[e.low,e.high,e.depositLow,e.balanceLow]),[[600,650,120,480],[750,750,null,null],[1500,1500,0,1500],[100,100,100,0],[188.25,251,null,null],null])
assert.deepEqual(errors,[]);console.log('Visual and measured sizing, unit conversion, auto band, budget separation, hourly/minimum/fee, piece, sessions, deposits, client-only budget, retained pure estimator and mobile passed.')
}finally{await browser.close()}})()
