'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const TOKEN='d'.repeat(64);
const source=fs.readFileSync(process.env.INK_PASS_SOURCE||'pass.js','utf8');
function simulate({response='ok',writeFails=false,configured=true,initialHash='#pass='+TOKEN}={}){
 const url=new URL('https://example.test/pass.html'+initialHash),nodes=new Map(),entries=new Map(),events={};let reloads=0;url.reload=()=>reloads++;
 const el=()=>({hidden:false,textContent:'',append(){},replaceChildren(){},setAttribute(){},focus(){},remove(){}});
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)},createElement:el,addEventListener(){}};
 const win={InkPassStore:{open:()=>({list:()=>[...entries.values()],remember(t,artist){if(writeFails)throw Error('quota');entries.set(t,{token:t,artist,savedAt:1})},forget(t){entries.delete(t)}})},InkStudio:{config:()=>configured?{}:null,client:()=>({passView:async()=>{if(response==='error')throw Error('offline');if(response!=='ok')return response;return {artist:'Synthetic',decision:'accepted',appointment:{status:'confirmed',signed:true,starts_at:'2027-01-03T12:00:00Z',duration_minutes:30,time_zone:'UTC',address:'Synthetic',prep:''}}}})},INK_STUDIO_CONFIG:{},addEventListener(name,fn){events[name]=fn}};
 vm.runInNewContext(source,{window:win,location:url,history:{replaceState(_a,_b,path){url.href=new URL(path,url).href}},URL,URLSearchParams,document:doc,InkInstall:{standalone:()=>false,guide:()=>''},setInterval:()=>0,setTimeout:()=>0,Date,confirm:()=>true});
 return {url,nodes,entries,events,reloads:()=>reloads,settle:()=>new Promise(resolve=>setImmediate(resolve))};
}
test('a transient error cannot erase a fresh pass capability before it is saved',async()=>{const f=simulate({response:'error'});await f.settle();assert.equal(f.url.hash,'#pass='+TOKEN);assert.equal(f.entries.size,0);assert.match(f.nodes.get('passStatus').textContent,/Unable to open/);});
test('verified but unwritable pass retains the recoverable link',async()=>{const f=simulate({writeFails:true});await f.settle();assert.equal(f.url.hash,'#pass='+TOKEN);assert.match(f.nodes.get('passStatus').textContent,/could not be saved/);});
test('successful verified durable receipt clears fragment and labels signature accurately',async()=>{const f=simulate();await f.settle();assert.equal(f.url.hash,'');assert(f.entries.has(TOKEN));assert.equal(f.nodes.get('passStamp').textContent,'Consent signed');});
test('missing backend keeps the capability and explains retry',async()=>{const f=simulate({configured:false});await f.settle();assert.equal(f.url.hash,'#pass='+TOKEN);assert.match(f.nodes.get('passStatus').textContent,/service unavailable/);});
test('malformed token is discarded and never stored',async()=>{const f=simulate({initialHash:'#pass=invalid'});await f.settle();assert.equal(f.url.hash,'');assert.equal(f.entries.size,0);});
function arrivalFixture({fail=false,signFails=false,preview,receipt='00000000-0000-4000-8000-000000000011'}={}){
 const url=new URL('https://example.test/arrival.html#arrival='+TOKEN),nodes=new Map();
 const el=()=>({hidden:true,textContent:'',append(){},replaceChildren(){},querySelectorAll(){return []},reset(){},value:'no'});
 const doc={getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id)},createElement:el,createTextNode:s=>s};
 const win={InkStudio:{client:()=>({arrivalPreview:async()=>{if(fail)throw Error('offline');return preview===undefined?{artist:'Synthetic',starts_at:'2027-01-03T12:00:00Z',time_zone:'UTC',placement:'Arm',design:'Synthetic',state:'TX',terms:'Synthetic',name:'Synthetic',clauses:Object.fromEntries(['adult','sober','risks','care','voluntary','disclose','terms'].map(k=>[k,'Synthetic '+k])),version:'arrival-v1'}:preview},arrivalSign:async()=>{if(signFails)throw Error('offline');return receipt}})},INK_STUDIO_CONFIG:{},addEventListener(){}};
 const done=vm.runInNewContext(fs.readFileSync(process.env.INK_ARRIVAL_SOURCE||'arrival.js','utf8'),{window:win,location:url,history:{replaceState(_a,_b,path){url.href=new URL(path,url).href}},URL,URLSearchParams,document:doc,InkCalendar:{jurisdiction:()=>({note:'Synthetic'})},Date});
 return {url,nodes,done};
}
test('arrival preview outage preserves the original expiring link for retry',async()=>{const f=arrivalFixture({fail:true});await f.done;assert.equal(f.url.hash,'#arrival='+TOKEN);assert.match(f.nodes.get('arrivalStatus').textContent,/Retry/);});
test('arrival preview remains reloadable until signature is confirmed',async()=>{const f=arrivalFixture();await f.done;assert.equal(f.url.hash,'#arrival='+TOKEN);assert.equal(f.nodes.get('arrivalForm').hidden,false);await f.nodes.get('arrivalForm').onsubmit({preventDefault(){},submitter:{}});assert.equal(f.url.hash,'');assert.match(f.nodes.get('arrivalStatus').textContent,/Arrival form signed/);});

test('new valid capability in the same wallet document triggers initialization',async()=>{const f=simulate();await f.settle();f.url.hash='pass='+'e'.repeat(64);f.events.hashchange();assert.equal(f.reloads(),1);});
test('an old in-flight response cannot clear a newer pass fragment or render stale data',async()=>{const f=simulate();f.url.hash='pass='+'e'.repeat(64);await f.settle();assert.equal(f.url.hash,'#pass='+'e'.repeat(64));assert.equal(f.entries.size,0);});

const corrupt=[
 ['empty body',null],['HTML response','<html>Gateway</html>'],['missing artist',{decision:'pending',appointment:null}],
 ['unknown decision',{artist:'Synthetic',decision:'made-up',appointment:null}],
 ['missing appointment',{artist:'Synthetic',decision:'pending'}],
 ['invalid appointment',{artist:'Synthetic',decision:'accepted',appointment:{status:'confirmed',starts_at:'not-a-date'}}],
 ['invalid zone',{artist:'Synthetic',decision:'accepted',appointment:{status:'confirmed',signed:false,starts_at:'2027-01-03T12:00:00Z',duration_minutes:30,time_zone:'Made/Up',address:'Synthetic'}}]
];
for(const [label,response] of corrupt)test('invalid pass response: '+label+' cannot consume or store a capability',async()=>{const f=simulate({response});await f.settle();assert.equal(f.url.hash,'#pass='+TOKEN);assert.equal(f.entries.size,0);assert.equal(f.nodes.get('passCard').hidden,true);assert.equal(f.nodes.get('retryPass').hidden,false);});

test('arrival signing transport failure retains original capability and enables retry',async()=>{const f=arrivalFixture({signFails:true});await f.done;const btn={};await f.nodes.get('arrivalForm').onsubmit({preventDefault(){},submitter:btn});assert.equal(f.url.hash,'#arrival='+TOKEN);assert.equal(f.nodes.get('arrivalForm').hidden,false);assert.equal(btn.disabled,false);assert.doesNotMatch(f.nodes.get('arrivalStatus').textContent,/Arrival form signed/);});

test('arrival with incomplete preview never opens a partial consent form',async()=>{const f=arrivalFixture({preview:{artist:'Synthetic',version:'arrival-v1',terms:'Synthetic',clauses:{}}});await f.done;assert.equal(f.nodes.get('arrivalForm').hidden,true);assert.equal(f.url.hash,'#arrival='+TOKEN);});
for(const receipt of [null,'<html>Gateway</html>','not-an-id'])test('unconfirmed signature receipt cannot erase the arrival link: '+String(receipt),async()=>{const f=arrivalFixture({receipt});await f.done;const btn={};await f.nodes.get('arrivalForm').onsubmit({preventDefault(){},submitter:btn});assert.equal(f.url.hash,'#arrival='+TOKEN);assert.equal(f.nodes.get('arrivalForm').hidden,false);assert.equal(btn.disabled,false);assert.match(f.nodes.get('arrivalStatus').textContent,/receipt unconfirmed/);});
