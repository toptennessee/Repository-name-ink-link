const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const code=fs.readFileSync('push.js','utf8');
function fixture({permission='granted',registerError=false}={}){
 const calls=[],sub={endpoint:'https://fcm.googleapis.com/test',toJSON:()=>({endpoint:'https://fcm.googleapis.com/test',keys:{p256dh:'test-public',auth:'test-auth'}}),unsubscribe:async()=>{calls.push('unsubscribe')}};
 let current=null;
 const reg={pushManager:{getSubscription:async()=>current,subscribe:async()=>{calls.push('subscribe');current=sub;return sub}}};
 const storage=new Map();const ctx={crypto:require('node:crypto').webcrypto,TextEncoder,localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)||null,removeItem:k=>storage.delete(k)},window:{isSecureContext:true,PushManager:function(){},Notification:{}},navigator:{serviceWorker:{ready:Promise.resolve(reg),getRegistration:async()=>reg}},Notification:{requestPermission:async()=>permission},atob,Uint8Array,setTimeout:(fn)=>0,Promise};
 vm.runInNewContext(code,ctx);
 const api={pushRegister:async(...args)=>{calls.push(args);if(registerError)throw Error('rejected')},pushRemove:async(...args)=>calls.push(args)};
 return {push:ctx.window.InkPush,api,calls};
}
test('opt-in registers only after permission and removes on opt-out',async()=>{const f=fixture();await f.push.subscribe(f.api,'pass','AAAA');assert.equal(f.calls[0],'subscribe');assert.deepEqual(f.calls[1],['pass','https://fcm.googleapis.com/test','test-public','test-auth']);await f.push.unsubscribe(f.api,'pass');assert.deepEqual(f.calls[2],['pass','https://fcm.googleapis.com/test']);assert.equal(f.calls[3],'unsubscribe')});
test('permission denial does not subscribe',async()=>{const f=fixture({permission:'denied'});await assert.rejects(f.push.subscribe(f.api,'pass','AAAA'),/not permitted/);assert.equal(f.calls.length,0)});
test('registration rejection rolls back newly created browser subscription',async()=>{const f=fixture({registerError:true});await assert.rejects(f.push.subscribe(f.api,'pass','AAAA'),/rejected/);assert.equal(f.calls.at(-1),'unsubscribe')});
test('manifest references relative scope and real icons; worker excludes query and API traffic',()=>{for(const path of ['manifest.webmanifest','pass.webmanifest']){const m=JSON.parse(fs.readFileSync(path));assert.equal(m.scope,'./');assert.equal(m.display,'standalone');assert(fs.existsSync(m.start_url));for(const i of m.icons)assert(fs.existsSync(i.src))}const sw=fs.readFileSync('sw.js','utf8');assert.match(sw,/u\.origin!==BASE\.origin/);assert.match(sw,/u\.search/);assert.match(sw,/r\.method!=='GET'/)});
