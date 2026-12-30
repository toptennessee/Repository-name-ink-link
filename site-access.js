'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 function refreshAccess(){
  // Never put a capability or auth token into navigation hrefs, logs, or markup.
  let hasPass=false,hasSession=false;
  try{hasPass=/^[a-f0-9]{64}$/.test(localStorage.getItem('ink-link-private-pass-v1')||'')}catch{}
  try{for(let i=0;i<sessionStorage.length;i++){const key=sessionStorage.key(i);if(key?.startsWith('ink-studio-session:')&&sessionStorage.getItem(key)){hasSession=true;break}}}catch{}
  const studio=$('navStudioLink');if(studio){studio.textContent=hasSession?'Open my studio':'Artist studio';studio.dataset.session=String(hasSession)}
  const banner=$('savedPassBanner');if(banner){banner.hidden=!hasPass;const link=$('navPassLink');if(link)link.hidden=hasPass}
 }
 refreshAccess();window.addEventListener('pageshow',refreshAccess);window.addEventListener('storage',refreshAccess);window.addEventListener('ink-access-changed',refreshAccess);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshAccess()});
 const details=$('installAccess');if(!details)return;
 const native=$('nativeInstall'),guide=$('installAccessGuide');let prompt;
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const updateInstall=()=>{details.hidden=installed();if(!details.hidden)guide.textContent=window.InkInstall?.guide()||guide.textContent};
 updateInstall();
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;native.hidden=false});
 native.onclick=async()=>{if(!prompt)return;const current=prompt;prompt=null;native.hidden=true;try{await current.prompt();await current.userChoice}catch{}updateInstall()};
 window.addEventListener('appinstalled',()=>{prompt=null;native.hidden=true;details.hidden=true});
})();
