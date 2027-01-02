'use strict';
(()=>{
 const $=id=>document.getElementById(id),hex=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),valid=t=>typeof t==='string'&&/^[a-f0-9]{64}$/.test(t),p=new URLSearchParams(location.hash.slice(1));
 let store=null;try{store=window.InkPassStore.open()}catch{}
 const saved=()=>{try{return store?.list()||[]}catch{return []}};
 let token=p.get('pass');
 let storageWarning='';
 let verified=false;
 // A fragment never reaches the host. Keep the only recovery capability until
 // verification and durable local storage succeed; failures must survive reload.
 const fragmentToken=()=>new URLSearchParams(location.hash.slice(1)).get('pass');
 const clearFragment=()=>{if(location.hash&&(!valid(fragmentToken())||fragmentToken()===token))history.replaceState(null,'',location.pathname+location.search)};
 if(!valid(token))clearFragment();
 const S=window.InkStudio,cfg=S.config(window.INK_STUDIO_CONFIG),api=cfg?S.client(cfg):null;
 const elem=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt||'';if(cls)e.className=cls;return e};
 const link=(txt,url)=>{const e=elem('a',txt);e.href=url;return e};
 const action=(txt,fn)=>{const e=elem('button',txt);e.type='button';e.onclick=async()=>{e.disabled=true;try{await fn()}catch(err){$('passStatus').textContent=err.message||'Unable to complete action.'}finally{e.disabled=false}};return e};
 let busy=false,timer,summaryGeneration=0;
 const summaries=new Map();
 // A successful HTTP status alone is not proof of a valid pass. Validate
 // the minimum server contract before persisting the capability or rendering.
 const validData=data=>{
  if(!data||typeof data!=='object'||typeof data.artist!=='string'||!data.artist.trim()||!['pending','discussing','accepted','declined'].includes(data.decision))return false;
  if(data.appointment===null)return true;
  const a=data.appointment;
  if(!a||!['confirmed','cancelled','completed'].includes(a.status)||!Number.isFinite(Date.parse(a.starts_at))||!Number.isInteger(a.duration_minutes)||a.duration_minutes<=0||typeof a.address!=='string'||typeof a.time_zone!=='string'||typeof a.signed!=='boolean')return false;
  try{new Intl.DateTimeFormat('en',{timeZone:a.time_zone});return true}catch{return false}
 };
 const summary=data=>validData(data)?{artist:data.artist,created_at:data.created_at,decision:data.decision,appointment:data.appointment?{status:data.appointment.status,signed:data.appointment.signed}:null}:null;
 function openToken(t){if(!valid(t))return;location.hash='pass='+t;location.reload()}
 // External links can navigate only the fragment of an already-open wallet.
 // Reload to initialize that capability rather than silently leave prior data visible.
 window.addEventListener('hashchange',()=>{const next=fragmentToken();if(valid(next)&&next!==token)location.reload();});
 function artwork(entry){
  if(!api||!entry?.flashTitle||!entry.flashPath)return null;
  const box=elem('span','','ticket-art'),image=elem('img');image.alt=entry.flashTitle;image.src=api.image(entry.flashPath);image.loading='lazy';image.onerror=()=>image.remove();
  box.append(image,elem('span',entry.flashTitle));return box;
 }
 function stamp(data){
  if(!data)return 'Status unavailable';
  const a=data.appointment;
  if(a?.status==='completed')return 'Aftercare';
  if(a?.status==='cancelled')return 'Cancelled';
  if(a?.signed)return 'Consent signed';
  if(a?.status==='confirmed')return 'Confirmed';
  return ({accepted:'Approved',declined:'Declined',discussing:'Reviewing',pending:'Requested'})[data.decision]||'Status unavailable';
 }
 function dateLabel(data,fallback){const d=new Date(data?.created_at||fallback||0);return +d>0&&!Number.isNaN(+d)?d.toLocaleDateString(undefined,{dateStyle:'medium'}):'Previously saved';}
 function renderSaved(){
  const entries=saved();$('savedPasses').hidden=!entries.length;$('emptyPass').hidden=!!entries.length||valid(token);
  $('openPreviousPass').hidden=!entries.length;
  $('passList').replaceChildren(...entries.map(entry=>{
   const data=summaries.get(entry.token),active=entry.token===token&&verified;
   const b=action('',()=>openToken(entry.token));b.className='wallet-card';
   const top=elem('span','','ticket-top');top.append(elem('strong',data?.artist||entry.artist||'Tattoo pass'),elem('span',summaries.has(entry.token)?stamp(data):'Checking status…','ticket-stamp'));
   b.append(top);const art=artwork(entry);if(art)b.append(art);b.append(elem('small',dateLabel(data,entry.savedAt)),elem('span',active?'Currently open':'Open pass →','ticket-action'));
   if(active){b.disabled=true;b.setAttribute('aria-current','true')}
   return b;
  }));
 }
 // Do not persist response contents or share them across pass capabilities.
 async function hydrateSaved(){
  const generation=++summaryGeneration,entries=saved();
  for(const t of summaries.keys())if(!entries.some(e=>e.token===t))summaries.delete(t);
  renderSaved();
  if(!api){for(const entry of entries)summaries.set(entry.token,null);renderSaved();return;}
  for(const entry of entries){
   if(entry.token===token)continue;
   try{const data=await api.passView(entry.token);if(generation!==summaryGeneration)return;summaries.set(entry.token,summary(data))}
   catch{if(generation!==summaryGeneration)return;summaries.set(entry.token,null)}
   renderSaved();
  }
 }
 async function update(){if(busy||!valid(token)||!api)return;busy=true;const opened=token;try{
  const data=await api.passView(opened);if(token!==opened||(valid(fragmentToken())&&fragmentToken()!==opened))return;
  if(!validData(data))throw Error('Pass unavailable.');if(!verified){verified=true;try{if(!store)throw Error('Storage unavailable');store.remember(opened,data.artist);if(!saved().some(entry=>entry.token===opened))throw Error('Storage unavailable');clearFragment()}catch{storageWarning=' This pass could not be saved on this device; copy its private link.'}}$('openSavedPass').hidden=true;$('openAnotherPass').setAttribute('aria-expanded','false');summaries.set(opened,summary(data));controls();renderSaved();
  $('retryPass').hidden=true;$('passCard').hidden=false;$('passArtist').textContent=data.artist;$('passStamp').textContent=stamp(data);$('passDate').textContent=dateLabel(data,0);const art=artwork(saved().find(e=>e.token===opened));$('passArtwork').replaceChildren(...(art?[art]:[]));
  const a=data.appointment,d=data.decision,st=a?.status;
  const labels=['Request submitted',d==='declined'?'Request declined':d==='discussing'?'Discussing with artist':'Design accepted',st==='cancelled'?'Appointment cancelled':'Appointment confirmed','Arrival consent signed','Session complete · aftercare'];
  const completed=[true,d==='accepted',!!a&&st!=='cancelled',!!a?.signed,st==='completed'];
  let current=d==='declined'||d==='discussing'?1:st==='cancelled'?2:completed.lastIndexOf(true);
  $('passTimeline').replaceChildren(...labels.map((v,i)=>{const e=elem('li',v,completed[i]?'done':'');if(i===current)e.setAttribute('aria-current','step');return e}));
  const box=$('passAppointment');box.replaceChildren();
  if(a){
   box.append(elem('h3',st==='cancelled'?'Cancelled session':'Session details'),elem('p',new Date(a.starts_at).toLocaleString(undefined,{timeZone:a.time_zone,timeZoneName:'short'})+' · '+a.duration_minutes+' min'),elem('p',a.address));
   if(st==='confirmed'){
    box.append(action('Download calendar (.ics)',()=>{const u=URL.createObjectURL(new Blob([InkCalendar.calendar(a)],{type:'text/calendar;charset=utf-8'})),e=link('Calendar file',u);e.download='ink-link-appointment.ics';document.body.append(e);e.click();e.remove();setTimeout(()=>URL.revokeObjectURL(u),10000)}));
    box.append(elem('h3','Preparation'),elem('p',a.prep||'Ask your artist for preparation instructions.'));
    if(a.arrival_ready)box.append(action('Check in & sign arrival consent',async()=>{const t=hex();await api.passArrival(token,t);location.href='arrival.html#arrival='+t}));
    else if(!a.signed)box.append(elem('p','Arrival form opens two hours before your appointment.','hint'));
   }
   if(st==='completed')box.append(elem('h3','Aftercare'),elem('p',a.aftercare||'Ask your artist for their written aftercare instructions.'));
  }
  $('passStatus').textContent='Updated '+new Date().toLocaleTimeString()+' · refreshes every 20 seconds while open.'+storageWarning;
 }catch(e){if(token!==opened||(valid(fragmentToken())&&fragmentToken()!==opened))return;$('passCard').hidden=true;$('retryPass').hidden=false;$('passStatus').textContent='Unable to open this pass. Retry or open a saved pass.';summaries.set(opened,null);renderSaved()}finally{busy=false}}
 function controls(){const active=Boolean(valid(token));$('passControls').hidden=!verified&&!saved().some(entry=>entry.token===token);$('copyPass').disabled=!active;$('refreshPass').disabled=!active||!api;$('forgetPass').disabled=!active;$('clientPush').hidden=!verified;}
 $('copyPass').onclick=async()=>{if(!valid(token))return;const u=new URL('pass.html',location.href);u.hash='pass='+token;try{await navigator.clipboard.writeText(u.href);$('passStatus').textContent='Private link copied.'}catch{$('passStatus').textContent='Clipboard unavailable. Use your original private link.'}};
 $('refreshPass').onclick=update;$('retryPass').onclick=update;$('forgetPass').onclick=async()=>{if(!confirm('Forget this pass on this device? Keep a private copy of its link first.'))return;try{if(valid(token)&&api&&window.InkPush?.supported())await InkPush.unsubscribe(api,token)}catch{$('passStatus').textContent='Could not disable alerts. Try again while connected before forgetting the pass.';return}try{if(!store)throw Error('Storage unavailable');if(window.InkPassStore?.pending)await window.InkPassStore.pending.forget(token);store.forget(token)}catch{$('passStatus').textContent='Could not remove this pass from local storage. Try again or clear browser site data.';return}summaries.delete(token);clearFragment();token=null;verified=false;controls();hydrateSaved();$('passCard').hidden=true;$('retryPass').hidden=true;$('passStatus').textContent='Pass forgotten on this device.'};
 $('installGuide').textContent=InkInstall.standalone()?'Ink Link is running as an installed app.':InkInstall.guide();
 if(valid(token)&&api&&window.INK_STUDIO_CONFIG?.vapidPublicKey&&window.InkPush?.supported()){
  $('pushFallback').textContent='Alerts are optional and may be delayed or denied. This browser can enable alerts for one pass at a time; enabling another switches alerts to that pass. Keep your calendar and private links.';
  $('clientPush').append(action('Enable alerts for this pass',async()=>{await InkPush.subscribe(api,token,window.INK_STUDIO_CONFIG.vapidPublicKey);$('passStatus').textContent='Alerts enabled on this device.'}),action('Turn off alerts',async()=>{await InkPush.unsubscribe(api,token);$('passStatus').textContent='Alerts disabled.'}));
 }
 $('openAnotherPass').onclick=()=>{const opening=$('openSavedPass').hidden;$('openSavedPass').hidden=!opening;$('openAnotherPass').setAttribute('aria-expanded',String(opening));if(opening)$('savedPassLink').focus()};
 $('openSavedPass').onsubmit=e=>{e.preventDefault();try{const u=new URL($('savedPassLink').value),expected=new URL('pass.html',location.href),t=new URLSearchParams(u.hash.slice(1)).get('pass');if(u.origin!==expected.origin||u.pathname!==expected.pathname||!valid(t))throw Error();openToken(t)}catch{$('passStatus').textContent='Paste the private Ink Link pass URL from your receipt.'}};
 $('openPreviousPass').onclick=()=>{let previous=null;try{previous=store?.previous()||saved()[0]?.token}catch{}if(!valid(previous)){$('passStatus').textContent='No previously verified pass is saved on this device.';return}openToken(previous)};
 controls();hydrateSaved();window.addEventListener('storage',hydrateSaved);
 if(valid(token)&&api){$('passStatus').textContent='Opening your private pass…';update()}
 else if(valid(token))$('passStatus').textContent='Pass service unavailable. Keep this private link and retry when connected.';
 else if(token!==null)$('passStatus').textContent='This pass link is invalid or unavailable. Open your original private link.';
 timer=setInterval(()=>{if(!document.hidden){update();hydrateSaved()}},20000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){update();hydrateSaved()}});

})();
