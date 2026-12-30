'use strict';
(()=>{if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register(new URL('sw.js',location.href),{scope:'./',updateViaCache:'none'}).catch(()=>{});
window.InkInstall={standalone:()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,guide:()=>/iPhone|iPad|iPod/.test(navigator.userAgent)?'In Safari, tap Share → Add to Home Screen. Installation is optional.':'Use your browser’s Install app or Add to Home Screen option.'};
})();
