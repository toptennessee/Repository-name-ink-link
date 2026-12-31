import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeVerifiedClaims,callReadTool,makeReader} from './read-only.mjs';
const ash='11111111-1111-4111-8111-111111111111', prism='22222222-2222-4222-8222-222222222222';
const config={issuer:'https://issuer.invalid',resource:'https://inklink.invalid/mcp',clientId:'synthetic'};
const now=1000;
const claims=sub=>({sub,iss:config.issuer,aud:config.resource,client_id:config.clientId,role:'inklink_readonly',scope:'inklink:read',iat:990,exp:1010});
const fixture = [
 {id:ash,artist_id:ash,handle:'pilot-ash',title:'Ash flash',caption:'Ash portfolio',image_path:'private',contact_info:'never return'},
 {id:prism,artist_id:prism,handle:'pilot-prism',title:'Prism flash',caption:'Prism portfolio',image_path:'private',contact_info:'never return'}
];
const read=async({owner})=>fixture.filter(r=>r.artist_id===owner);
const invoke=(sub,name,args={},reader=read)=>callReadTool({name,args,verifiedClaims:claims(sub),config,read:reader,now});
for(const [sub,other] of [[ash,prism],[prism,ash]]) {
 test('owner scope '+sub,async()=>{
   for(const name of ['get_my_profile','list_my_flash','list_my_portfolio']){
     const r=await invoke(sub,name);
     const json=JSON.stringify(r);
     assert.ok(json.includes(name==='get_my_profile'?(sub===ash?'pilot-ash':'pilot-prism'):sub)); assert.ok(!json.includes(other));
     assert.ok(!json.includes('private') && !json.includes('contact_info'));
     await assert.rejects(invoke(sub,name,{artist_id:other}),/denied/);
     await assert.rejects(invoke(sub,name,{},async()=>fixture),/denied/);
   }
 });
}
test('deny normal Studio token, missing, expired, wrong audience/client/issuer/scope',()=>{
 for(const patch of [{role:'authenticated'},{aud:'authenticated'},{client_id:'wrong'},{iss:'wrong'},{scope:'inklink:write'},{exp:now},{iat:now+1},{sub:'invalid'}])
 assert.throws(()=>authorizeVerifiedClaims({...claims(ash),...patch},config,now),/denied/);
 assert.throws(()=>authorizeVerifiedClaims(null,config,now),/denied/);
});
test('no writes, arbitrary SQL, unknown tool or arbitrary fields',async()=>{
 for(const name of ['update_profile','rpc','__proto__','constructor']) await assert.rejects(invoke(ash,name),/denied/);
 await assert.rejects(invoke(ash,'list_my_flash',{status:'all'}),/denied/);
 await assert.rejects(invoke(ash,'list_my_portfolio',{cursor:'not-uuid'}),/denied/);
});
test('query adapter always sets fixed table/projection and owner predicate',async()=>{
 const calls=[];
 const q={select(...xs){calls.push(['select',...xs]);return this},eq(...xs){calls.push(['eq',...xs]);return this},order(...xs){calls.push(['order',...xs]);return this},limit(...xs){calls.push(['limit',...xs]);return Promise.resolve({data:fixture.slice(0,1),error:null})}};
 const client={from(...xs){calls.push(['from',...xs]);return q}};
 await invoke(ash,'list_my_flash',{status:'available'},makeReader(client));
 assert.deepEqual(calls[0],['from','studio_flash']);
 assert.deepEqual(calls[2],['eq','artist_id',ash]);
 assert.deepEqual(calls[3],['eq','status','available']);
 assert.ok(!calls[1][1].includes('image_path'));
});
