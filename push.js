'use strict';
window.InkPush={
 supported:()=>Boolean(window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window),
 async subscribe(api,token,publicKey){
  if(!this.supported()||!publicKey)throw Error('Push is not available on this device. Use the live pass and calendar.');
  if(await Notification.requestPermission()!=='granted')throw Error('Notifications were not permitted. Your pass remains available.');
  const reg=await navigator.serviceWorker.ready,existing=await reg.pushManager.getSubscription();
  const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-publicKey.length%4)%4)),c=>c.charCodeAt(0));
  const sub=existing||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  const info=sub.toJSON();
  try{await api.pushRegister(token,info.endpoint,info.keys.p256dh,info.keys.auth)}
  catch(e){if(!existing)await sub.unsubscribe();throw e}
  return sub;
 },
 async unsubscribe(api,token){
  const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
  if(sub){await api.pushRemove(token,sub.endpoint);await sub.unsubscribe()}
 }
};
