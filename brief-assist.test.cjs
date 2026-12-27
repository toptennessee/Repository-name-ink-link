// Install Playwright and its Chromium browser, then run with Node.
const pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{const browser=await pw.chromium.launch({});try{
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});p.setDefaultTimeout(2500);const errors=[];p.on('pageerror',e=>errors.push(e.message))
await p.goto(require('node:url').pathToFileURL(__dirname+'/index.html').href)
const tab=async n=>{while(await p.evaluate(()=>step)<n-1)await p.click('#forward');await p.click('nav button:nth-child('+n+')')}
const idea=async s=>{await p.fill('#idea',s);await p.waitForTimeout(300)}
const apply=async()=>{if(await p.isVisible('#assist'))await p.click('#applyBrief');else await p.click('#refreshStaleAssist')}
const region=()=>p.evaluate(()=>JSON.parse(JSON.stringify(areas)))
await idea('A fine-line moon on my inner left forearm, 4 x 6 inches, black and grey. No cover-up.')
await apply();assert.deepEqual(await region(),[{name:'Arm',spot:'Forearm',side:'Left',face:'Inner'}]);assert.equal(await p.inputValue('#widthIn'),'4');assert.equal(await p.inputValue('#colorMode'),'black_gray')
await tab(4);await p.click('#generate');assert((await p.innerText('#packetText')).includes('fine-line'));assert((await p.evaluate(()=>currentBriefText)).includes('Suggested fields checked'))
await p.click('#back');await p.click('nav button:first-child');await idea('A fine-line moon on my outer right forearm, 4 x 6 inches, black and grey.')
await tab(4);assert(await p.evaluate(()=>getRequest().scope.gaps.length>0));await p.click('nav button:first-child');await apply();assert.equal((await region())[0].side,'Right')
await p.click('#undoBrief');assert.equal((await region())[0].side,'Left')
await idea('A moon on the forearm or thigh, maybe full color or black and grey');const data=await p.evaluate(()=>readBrief($('idea').value))
assert(!data.suggestions.some(x=>x.field==='areas'||x.field==='colorMode'))
await apply();assert.deepEqual(await region(),[])
await idea('A moon above my belly button, 4 by 6 cm, minimal, all black')
await apply();assert.equal((await region())[0].name,'Abdomen');assert(Math.abs(+(await p.inputValue('#widthIn'))-4/2.54)<1e-12);assert(Math.abs(+(await p.inputValue('#heightIn'))-6/2.54)<1e-12)
await tab(3);await p.selectOption('#style','traditional');await p.click('nav button:first-child');await idea('A geometric moon above my belly button, 4 by 6 cm')
assert(!(await p.locator('#assistChoices label').filter({hasText:'Style ·'}).locator('input').isChecked()));await apply();assert.equal(await p.inputValue('#style'),'traditional')
const negatives=await p.evaluate(()=>readBrief('No color, not on my forearm. Maybe realism.'))
assert(!negatives.suggestions.some(x=>x.field==='areas'||x.field==='style'||x.field==='colorMode'))
const alt=await p.evaluate(()=>readBrief('upper back and lower back'))
assert(!alt.suggestions.some(x=>x.field==='areas'))
for(const width of [320,375,390,430]){await p.setViewportSize({width,height:844});assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)}
assert.deepEqual(errors,[]);console.log('Brief extraction, changed-source hold, safe revision, undo, cm, negation, ambiguous alternatives, manual edit preservation and mobile layout passed.')
}finally{await browser.close()}})()
