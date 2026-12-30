'use strict';
const pushOwnerKey='ink-link-push-owner-v1';
const ownerFor=async token=>token===null?'artist':Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),x=>x.toString(16).padStart(2,'0')).join('');
window.InkPush={
 supported:()=>Boolean(window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window),
 async subscribe(api,token,publicKey){
  if(!this.supported()||!publicKey)throw Error('Push is not available on this device. Use the live pass and calendar.');
  if(await Notification.requestPermission()!=='granted')throw Error('Notifications were not permitted. Your pass remains available.');
  const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Install the app or refresh and try again.')),8000))]),existing=await reg.pushManager.getSubscription();
  const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-publicKey.length%4)%4)),c=>c.charCodeAt(0));
  const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  const info=sub.toJSON(),owner=await ownerFor(token);
  try{await api.pushRegister(token,info.endpoint,info.keys.p256dh,info.keys.auth)}
  catch(e){if(!existing)await sub.unsubscribe();throw e}
  try{localStorage.setItem(pushOwnerKey,owner)}catch{}
  return sub;
 },
 async unsubscribe(api,token){
  const owner=await ownerFor(token);let saved=null;try{saved=localStorage.getItem(pushOwnerKey)}catch{}if(saved!==owner)return;
  const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager.getSubscription();
  if(sub){try{await api.pushRemove(token,sub.endpoint)}finally{await sub.unsubscribe()}}
  try{localStorage.removeItem(pushOwnerKey)}catch{}
 }
};
