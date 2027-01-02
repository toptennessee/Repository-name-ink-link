'use strict';
(function(root){
 // Each capability gets its own local entry, so independent submissions cannot
 // overwrite earlier passes. Legacy key is only a last-opened pointer.
 const legacy='ink-link-private-pass-v1',prefix='ink-link-private-pass-v2:';
 const valid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
 const label=v=>typeof v==='string'?v.trim().slice(0,120):'';
 const publicFlashPath=p=>typeof p==='string'&&/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(p);
 function create(storage){
  function entry(token){
   let data={};try{data=JSON.parse(storage.getItem(prefix+token)||'{}')||{}}catch{}
   return {token,artist:label(data.artist),...(label(data.flashTitle)&&publicFlashPath(data.flashPath)?{flashTitle:label(data.flashTitle),flashPath:data.flashPath}:{}),savedAt:Number.isFinite(data.savedAt)&&data.savedAt>=0&&data.savedAt<=8640000000000000?data.savedAt:0};
  }
  function previous(){const t=storage.getItem(legacy);return valid(t)?t:null}
  function list(){
   const tokens=new Set();for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(prefix)&&valid(k.slice(prefix.length)))tokens.add(k.slice(prefix.length))}
   const old=previous();if(old)tokens.add(old);
   return [...tokens].map(entry).sort((a,b)=>b.savedAt-a.savedAt||a.token.localeCompare(b.token));
  }
  function write(token,artist,now,flash){
   const prev=entry(token),title=label(flash?.title)||prev.flashTitle,path=publicFlashPath(flash?.path)?flash.path:prev.flashPath;storage.setItem(prefix+token,JSON.stringify({artist:label(artist)||prev.artist,savedAt:prev.savedAt||now,...(title&&publicFlashPath(path)?{flashTitle:title,flashPath:path}:{})}));
  }
  function remember(token,artist,now=Date.now(),flash){
   if(!valid(token))throw Error('Invalid private pass.');
   // Preserve an old single-pass record before changing the pointer.
   const old=previous();if(old&&old!==token&&storage.getItem(prefix+old)===null)write(old,'',0);
   write(token,artist,now,flash);storage.setItem(legacy,token);
  }
  function forget(token){
   if(!valid(token))throw Error('Invalid private pass.');
   // Remove only this capability, not other requests in the same browser.
   if(previous()===token)storage.removeItem(legacy);
   storage.removeItem(prefix+token);
   const next=list()[0];if(!previous()&&next)storage.setItem(legacy,next.token);
  }
  return {list,previous,remember,forget};
 }
 // A pending receipt is reserved before network dispatch. IndexedDB serializes
 // read/write transactions across tabs. No contact, brief, or image is stored.
 function createPending(idb){
  const dbName='ink-link-pending-receipt-v1',name='receipts';
  const validScope=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9._-]{1,39}\/(custom|[0-9a-f-]{36})$/.test(s);
  const validRecord=r=>r&&valid(r.token)&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(r.submission);
  const open=()=>new Promise((resolve,reject)=>{
   let req,blocked=false;
   try{req=idb.open(dbName,1)}catch(e){reject(e);return}
   req.onupgradeneeded=()=>req.result.createObjectStore(name);
   req.onerror=()=>reject(req.error||Error('Receipt storage unavailable.'));
   req.onblocked=()=>{blocked=true;reject(Error('Receipt storage is busy in another tab.'))};
   req.onsuccess=()=>{const db=req.result;if(blocked){db.close();return}db.onversionchange=()=>db.close();resolve(db)};
  });
  async function transaction(mode,apply){
   const db=await open();
   try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction(name,mode),store=tx.objectStore(name);let result,problem;
    const fail=e=>{problem=e;try{tx.abort()}catch{}};
    tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(problem||tx.error||Error('Receipt storage interrupted.'));
    tx.onerror=()=>reject(problem||tx.error||Error('Receipt storage failed.'));
    try{apply(store,v=>{result=v},fail)}catch(e){fail(e)}
   })}finally{db.close()}
  }
  function scopeOp(scope,mode,apply){
   if(!validScope(scope))return Promise.reject(Error('Invalid receipt context.'));
   return transaction(mode,(store,done,fail)=>{
    const req=store.get(scope);
    req.onsuccess=()=>{try{const found=req.result??null;if(found&&!validRecord(found))throw Error('Saved receipt is unreadable. Keep your private link and contact your artist.');apply(store,found,done)}catch(e){fail(e)}};
   });
  }
  const read=scope=>scopeOp(scope,'readonly',(_s,r,done)=>done(r));
  const reserve=(scope,candidate,expected=null)=>scopeOp(scope,'readwrite',(store,r,done)=>{
   if(expected&&r?.token!==expected)throw Error('The receipt changed in another tab. Reload before submitting.');
   if(r){done(r);return}
   if(!validRecord(candidate))throw Error('Invalid receipt.');
   const record={token:candidate.token,submission:candidate.submission,...(label(candidate.flashTitle)&&publicFlashPath(candidate.flashPath)?{flashTitle:label(candidate.flashTitle),flashPath:candidate.flashPath}:{})};store.put(record,scope);done(record);
  });
  const confirm=(scope,token)=>scopeOp(scope,'readwrite',(store,r,done)=>{
   if(r?.token!==token)throw Error('The receipt changed in another tab.');
   store.put({...r,confirmed:true},scope);done(true);
  });
  const remove=(scope,token)=>scopeOp(scope,'readwrite',(store,r,done)=>{
   if(r?.token!==token)throw Error('The receipt changed in another tab. Reload to continue.');
   store.delete(scope);done(true);
  });
  const forget=token=>transaction('readwrite',(store,done)=>{
   const cursor=store.openCursor();cursor.onsuccess=()=>{const c=cursor.result;if(!c){done(true);return}if(c.value?.token===token)c.delete();c.continue()};
  });
  return {read,reserve,confirm,remove,forget};
 }
 let pendingDB;try{pendingDB=root.indexedDB}catch{}
 const api={create,valid,open:()=>create(root.localStorage),createPending,pending:createPending(pendingDB)};
 root.InkPassStore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
