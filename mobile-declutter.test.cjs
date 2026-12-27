const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{test}=require('node:test')
const src=fs.readFileSync(__dirname+'/index.html','utf8')
const part=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)))
function context(){return vm.createContext({URL,URLSearchParams,TextEncoder,Uint8Array,File,atob,document:{createElement(){return {getContext(){return {measureText:s=>({width:s.length*15}),fillRect(){},fillText(){}}},toDataURL(){return 'data:image/jpeg;base64,/9j/2Q=='}}}}})}
test('client currency is hidden and artist links preserve currency without a minimum',()=>{
 const c=context();vm.runInContext(part('const ARTIST_PARAMS=','function artistRuleLines'),c)
 const result=vm.runInContext("parseArtistProfile(new URL(artistLinkFor({name:'Studio',styles:[],palette:'all',coverups:'case',minimum:null,currency:'CAD',note:''},'https://example.org/')).search).profile.currency",c)
 assert.equal(result,'CAD');assert.match(src,/<select id="currency" hidden/);assert.match(src,/artistProfile\?\.currency\|\|'USD'/)
})
test('forward step tabs are guarded, empty suggestions are hidden',()=>{
 assert.match(src,/tabs\[i\]\.disabled=i>n/)
 assert.match(src,/if\(i<=step\)go\(i\)/)
 assert.match(src,/\$\('assist'\)\.hidden=!result\.suggestions\.length/)
 assert.match(src,/<section id="assist"[^>]*hidden>/)
})
test('compact message preserves exact idea, budget and unresolved facts',()=>{
 const c=context();vm.runInContext("const briefLabel=x=>x,paymentLabel=()=>'',letteringStanding=()=>'',validBudget=p=>p.hasBudget,ARTIST_RESOLUTION_LABELS={};"+part('function compactTicket','function renderCompactTicket'),c)
 const text=vm.runInContext(`buildMessage({idea:'A moon.  Keep the space.',size:'unknown',styleCategory:'unknown',colorMode:'unknown',detailLevel:'unknown',designSource:'unknown',coverUp:'unknown',urgency:'flexible',scopePriority:'Discuss',pricing:{hasBudget:true,basis:'session'},scope:{knownPlace:'Arm / Forearm',measure:'Artist to advise',gaps:[],flags:[],confirmed:false}},{sections:[{}, {}, {fields:[{value:'$500 USD per appointment'},{}]}]})`,c)
 assert.match(text,/^Arm \/ Forearm · Artist to advise · Style TBD \/ Color TBD · \$500 USD per appointment/)
 assert(text.includes('Idea: A moon.  Keep the space.'));assert(text.includes('Draft · selections not confirmed'));assert(text.includes('Total project budget not established'));assert(text.includes('Style undecided'))
})
test('PDF attachment has valid object offsets and pagination',async()=>{
 const c=context();vm.runInContext(part('function compactPDF','let preparedPDF'),c)
 const f=vm.runInContext("compactPDF('Line\\n'.repeat(85))",c)
 assert.equal(f.type,'application/pdf');const bytes=Buffer.from(await f.arrayBuffer());const raw=bytes.toString('latin1')
 assert(raw.startsWith('%PDF-1.4'));assert.match(raw,/\/Count 3/);const xref=+raw.match(/startxref\n(\d+)/)[1];assert.equal(raw.slice(xref,xref+4),'xref')
 const offsets=[...raw.slice(xref).matchAll(/^(\d{10}) 00000 n /gm)]
 offsets.forEach((m,i)=>assert.equal(raw.slice(+m[1],+m[1]+String(i+1).length+6),(i+1)+' 0 obj'))
})
