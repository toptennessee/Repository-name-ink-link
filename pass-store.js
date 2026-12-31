'use strict';
(function(root){
 // Each capability gets its own local entry, so independent submissions cannot
 // overwrite earlier passes. Legacy key is only a last-opened pointer.
 const legacy='ink-link-private-pass-v1',prefix='ink-link-private-pass-v2:';
 const valid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t);
 const label=v=>typeof v==='string'?v.trim().slice(0,120):'';
 function create(storage){
  function entry(token){
   let data={};try{data=JSON.parse(storage.getItem(prefix+token)||'{}')||{}}catch{}
   return {token,artist:label(data.artist),savedAt:Number.isFinite(data.savedAt)&&data.savedAt>=0&&data.savedAt<=8640000000000000?data.savedAt:0};
  }
  function previous(){const t=storage.getItem(legacy);return valid(t)?t:null}
  function list(){
   const tokens=new Set();for(let i=0;i<storage.length;i++){const k=storage.key(i);if(k?.startsWith(prefix)&&valid(k.slice(prefix.length)))tokens.add(k.slice(prefix.length))}
   const old=previous();if(old)tokens.add(old);
   return [...tokens].map(entry).sort((a,b)=>b.savedAt-a.savedAt||a.token.localeCompare(b.token));
  }
  function write(token,artist,now){
   const prev=entry(token);storage.setItem(prefix+token,JSON.stringify({artist:label(artist)||prev.artist,savedAt:prev.savedAt||now}));
  }
  function remember(token,artist,now=Date.now()){
   if(!valid(token))throw Error('Invalid private pass.');
   // Preserve an old single-pass record before changing the pointer.
   const old=previous();if(old&&old!==token&&storage.getItem(prefix+old)===null)write(old,'',0);
   write(token,artist,now);storage.setItem(legacy,token);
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
 const api={create,valid,open:()=>create(root.localStorage)};
 root.InkPassStore=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
