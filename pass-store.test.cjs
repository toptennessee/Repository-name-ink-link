const {test}=require('node:test'),assert=require('node:assert/strict'),{create,valid}=require('./pass-store.js');
const A='a'.repeat(64),B='b'.repeat(64),C='c'.repeat(64),OLD='ink-link-private-pass-v1',P='ink-link-private-pass-v2:';
function fixture(initial={}){
 const data=new Map(Object.entries(initial));let blocked=null;
 const storage={get length(){return data.size},key:i=>[...data.keys()][i]??null,getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k===blocked)throw Error('Quota exceeded');data.set(k,String(v))},removeItem:k=>data.delete(k)};
 return {data,storage,store:create(storage),block:k=>blocked=k};
}
test('migrates legacy single pass before new receipt and preserves all tokens',()=>{
 const f=fixture({[OLD]:A});
 assert.deepEqual(f.store.list().map(x=>x.token),[A]);
 f.store.remember(B,'Pilot Prism',100);
 assert.deepEqual(f.store.list(),[{token:B,artist:'Pilot Prism',savedAt:100},{token:A,artist:'',savedAt:0}]);
 assert.equal(f.store.previous(),B);
 assert.equal(f.data.get(OLD),B);
});
test('two sessions sharing storage can save separate receipts without replacing one another',()=>{
 const f=fixture(),other=create(f.storage);
 f.store.remember(A,'Pilot Ash',10);other.remember(B,'Pilot Prism',20);f.store.remember(C,'Pilot Ash',30);
 assert.deepEqual(other.list().map(x=>x.token),[C,B,A]);
 f.store.remember(A,'Pilot Ash',40);
 assert.equal(f.store.list().length,3);assert.equal(f.store.list().find(x=>x.token===A).savedAt,10);
 assert.equal(f.store.previous(),A);
});
test('forget removes only the selected token and repairs the previous pointer',()=>{
 const f=fixture();f.store.remember(A,'A',1);f.store.remember(B,'B',2);f.store.remember(C,'C',3);
 f.store.forget(B);assert.deepEqual(f.store.list().map(x=>x.token),[C,A]);assert.equal(f.store.previous(),C);
 f.store.forget(C);assert.deepEqual(f.store.list().map(x=>x.token),[A]);assert.equal(f.store.previous(),A);
 f.store.forget(A);assert.deepEqual(f.store.list(),[]);assert.equal(f.store.previous(),null);
});
test('bad input and malformed metadata do not leak into rendered pass labels',()=>{
 const f=fixture({[OLD]:'invalid',[P+'bad']:'{}',[P+A]:'not json',[P+B]:JSON.stringify({artist:{unsafe:true},savedAt:1e20})});
 assert.equal(valid('invalid'),false);assert.throws(()=>f.store.remember('bad','wrong'));
 assert.deepEqual(f.store.list(),[{token:A,artist:'',savedAt:0},{token:B,artist:'',savedAt:0}]);
});
test('failed migration does not overwrite the previous pass',()=>{
 const f=fixture({[OLD]:A});f.block(P+A);assert.throws(()=>f.store.remember(B,'B',2),/Quota/);assert.equal(f.store.previous(),A);assert.deepEqual(f.store.list().map(x=>x.token),[A]);
});
test('failed pointer write does not erase either pass',()=>{
 const f=fixture({[OLD]:A});f.block(OLD);assert.throws(()=>f.store.remember(B,'B',2),/Quota/);assert.deepEqual(f.store.list().map(x=>x.token),[B,A]);assert.equal(f.store.previous(),A);
});

test('new flash receipts retain only public artwork title and validated relative path',()=>{const f=fixture(),path='1'.repeat(36)+'/'+'2'.repeat(36)+'.png';f.store.remember(A,'Pilot Ash',100,{title:'Moth',path});f.store.remember(A,'Pilot Ash',101);assert.deepEqual(f.store.list()[0],{token:A,artist:'Pilot Ash',flashTitle:'Moth',flashPath:path,savedAt:100});f.store.remember(B,'Pilot Prism',102,{title:'Bad',path:'https://elsewhere.invalid/secret'});assert.equal(f.store.list()[0].flashPath,undefined);});
