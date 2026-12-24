// Follows the source's actual draft serializer, validation, fingerprint and write conflict branch.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync(__dirname+'/index.html','utf8')
const script=src.slice(src.indexOf("const DRAFT_DB="),src.indexOf("$('saveLocalDraft').onclick=async()=>"))
const context=vm.createContext({Blob,File,ArrayBuffer,Uint8Array,console})
vm.runInContext(`
 const nodes=Object.create(null),$=id=>nodes[id]||(nodes[id]={value:'',checked:false,tagName:'INPUT'})
 let step=0,areas=[],adding=false
 const dimensionIds=['widthIn','heightIn'];let measurementOrigins={widthIn:'client',heightIn:'client'}
 const artistProfile=null,artistResolutions=new Map()
 const helperFields=['style','detail','colorMode','designSource','coverUp','widthIn','heightIn','size']
 const groups={Arm:['Forearm','Whole arm'],Ribs:['Upper side ribs']}
 const referenceState={items:[],revision:0}
 const assistance={owned:{},appliedText:''},manuallyEdited=new Set(),currencyBudgets=new Map()
 const select=(id,values,value=values[0])=>Object.assign($(id),{tagName:'SELECT',options:values.map(value=>({value})),value})
 select('currency',['USD','EUR'])
 select('measureUnit',['in','cm'])
 select('size',['unknown','medium'])
 select('style',['fine_line','realism'])
`,context)
vm.runInContext(src.slice(src.indexOf('const REF_INTENT_TAGS='),src.indexOf('// End reference intent helpers.')),context)
vm.runInContext(script,context)
const run=o=>vm.runInContext(o,context)
assert.equal(run('hasUnsavedDraft()'),false)
run(`
 $('idea').value='Moon on inner left forearm'
 areas=[{name:'Arm',spot:'Forearm',side:'Left',face:'Inner'}]
 $('widthIn').value=String(4/2.54)
 $('heightIn').value=String(6/2.54)
 $('measureUnit').value='cm'
 $('budgetAmount').value='350';$('hasBudget').checked=true
 legacyPricingValues={billing:'piece',piecePrice:'400'};legacyBudgetPriority='design'
 assistance.appliedText=$('idea').value
 assistance.owned.style={previous:'realism',value:'fine_line',evidence:'fine line'}
 manuallyEdited.add('widthIn')
 currencyBudgets.set('EUR',{enabled:true,amount:'200',hard:true})
 const image=new File(['hi'],'moon.png',{type:'image/png'})
 referenceState.items.push({file:image,purpose:'placement',note:'Shape',intentTags:['subject','style'],freedom:'close'});referenceState.revision++
 let saved={...draftData(),id:'old',savedAt:'2026-12-23T00:00:00Z'}
 validateDraft(saved)
`)
assert.equal(run('saved.values.widthIn'),String(4/2.54))
assert.equal(run('saved.references[0].file.name'),'moon.png')
assert.equal(run('saved.references[0].note'),'Shape')
assert.equal(run('saved.references[0].intentTags.join(",")'),'subject,style')
assert.equal(run('saved.references[0].freedom'),'close')
assert.equal(run('saved.checks.hasBudget'),true)
assert.equal(run('saved.values.piecePrice'),'400')
assert.equal(run('saved.legacyBudgetPriority'),'design')
assert.equal(run('saved.checks.termsOK'),undefined)
assert.equal(run('saved.checks.scopeOK'),undefined)
assert.equal(run('saved.suggestions.owned.style.evidence'),'fine line')
assert.equal(run('saved.budgets[0][1].amount'),'200')
assert.equal(run('hasUnsavedDraft()'),true)
run('lastSavedFingerprint=draftFingerprint();step=3')
assert.equal(run('hasUnsavedDraft()'),false)
run('referenceState.items[0].note="Edited";referenceState.revision++')
assert.equal(run('hasUnsavedDraft()'),true)
run('lastSavedFingerprint=draftFingerprint();$("budgetAmount").value="450"')
assert.equal(run('hasUnsavedDraft()'),true)
for(const expression of [
 '{...saved,version:2}',
 '{...saved,step:4}',
 '{...saved,areas:[{name:"Not anatomy"}]}',
 '{...saved,values:{...saved.values,currency:"BOGUS"}}',
 '{...saved,references:[{file:new File([""],"bad.png"),purpose:"placement",note:""}]}',
 '{...saved,suggestions:{...saved.suggestions,manual:["foo"]}}'
])assert.throws(()=>run('validateDraft('+expression+')'),/unreadable/)
;(async()=>{
 const encoded=await run('encodeDraft(saved)')
 assert.equal(encoded.version,2)
 assert.equal(encoded.references[0].bytes.byteLength,2)
 assert.equal(encoded.references[0].freedom,'close')
 assert.equal(encoded.references[0].intentTags.join(','),'subject,style')
 assert.equal(encoded.references[0].name,'moon.png')
 assert.equal(encoded.references[0].type,'image/png')
 context.encoded=encoded
 run('validateDraft(encoded)')
 assert.throws(()=>run('validateDraft({...encoded,references:[{...encoded.references[0],intentTags:["bogus"]}]})'),/unreadable/)
 assert.throws(()=>run('validateDraft({...encoded,references:[{...encoded.references[0],freedom:"exact_copy"}]})'),/unreadable/)
 assert.equal(await run('restoreDraftFile(encoded.references[0],2).text()'),'hi')
 assert.equal(await run('restoreDraftFile(saved.references[0],1).text()'),'hi')
 assert.throws(()=>run('validateDraft({...encoded,references:[{...encoded.references[0],bytes:new ArrayBuffer(0)}]})'),/unreadable/)
 console.log('Draft data passed: canonical measurement precision, lossless ArrayBuffer record, legacy File compatibility, budget, provenance, no approval, edit fingerprint, nav independence and malformed-record rejection.')
})().catch(e=>{console.error(e);process.exitCode=1})
