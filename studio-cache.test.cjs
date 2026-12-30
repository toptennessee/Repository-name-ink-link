const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const base='https://example.test/Repository-name-ink-link/';
function fixture(){
 const handlers={},stored=new Map(),calls=[],cache={put:async(k,v)=>{stored.set(k,v)},match:async k=>stored.get(k),addAll:async requests=>calls.push(requests)};
 let online=true;const self={registration:{scope:base},addEventListener:(k,cb)=>handlers[k]=cb,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 vm.runInNewContext(fs.readFileSync('sw.js','utf8'),{URL,Request,Response,self,caches:{open:async()=>cache},fetch:async(r,opt)=>{calls.push(opt);if(!online)throw Error('offline');return new Response('fresh shell')}});
 return {handlers,stored,calls,offline:()=>online=false,request:async path=>{let response;handlers.fetch({request:new Request(new URL(path,base)),respondWith:p=>response=p});return response?await response:null}}
}
test('uncached root uses current network shell and only current cache on offline fallback',async()=>{const f=fixture();let r=await f.request('./');assert.equal(await r.text(),'fresh shell');assert.equal(f.calls[0].cache,'no-store');assert(f.stored.has(base+'index.html'));f.offline();r=await f.request('./');assert.equal(await r.text(),'fresh shell')});
test('private queries, cross-origin and backend endpoints never reach shell cache',async()=>{const f=fixture();for(const path of ['pass.html?pass=synthetic','studio.html?profile=artist','https://api.example.test/rest/v1/requests','rest/v1/requests'])assert.equal(await f.request(path),null);assert.equal(f.stored.size,0)});
test('install fetches fresh static files rather than HTTP-cached assets',async()=>{const f=fixture();let task;f.handlers.install({waitUntil:p=>task=p});await task;assert(f.calls[0].length>10);assert(f.calls[0].every(r=>r.cache==='reload'))});
