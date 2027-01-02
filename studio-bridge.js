'use strict';
(async()=>{
 const getScript=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)});
 const box=document.createElement('section');box.className='flow-panel';box.id='studioSubmitPanel';box.hidden=true;
 const title=document.createElement('h3');title.textContent='Send request to artist';box.append(title);
 const status=document.createElement('p');status.setAttribute('role','status');box.append(status);
 document.querySelector('#prepCard').before(box);
 const banner=document.createElement('div');banner.className='flow-panel';banner.id='studioBridgeBanner';banner.textContent='Loading selected artist…';document.querySelector('#requestCard').before(banner);
 const fallback=message=>{if(flashEntryPending()){failFlashEntry(message);banner.hidden=true}else{banner.textContent=message+' You can still use Send Brief or Copy Text in the original planner.';}box.hidden=true;};
 try{
 await getScript('studio-config.js');await getScript('studio-api.js?v=audit1');
 // A durable pending capability is required before a new live submission.
 try{await getScript('pass-store.js?v=receipt1')}catch{}
 const S=window.InkStudio,cfg=S.config(window.INK_STUDIO_CONFIG);if(!cfg){fallback('Studio is not connected.');return}
 const params=new URLSearchParams(location.search),slug=params.get('studio_profile'),fid=params.get('studio_flash'),api=S.client(cfg);
 if(!S.handle(slug)||(fid!==null&&!S.isId(fid))){fallback('Studio link is invalid.');return}
 const scope=slug+'/'+(fid?.toLowerCase()||'custom'),receipts=window.InkPassStore?.pending;
 let previous=null,storageError=false;
 try{if(!receipts)throw Error();previous=await receipts.read(scope)}catch{storageError=true}
 const passURL=t=>{const u=new URL('pass.html',location.href);u.hash='pass='+t;return u.href};
 const passLink=(t,label)=>{const link=document.createElement('a');link.href=passURL(t);link.className='primary';link.textContent=label;return link};
 async function verify(record){
  try{const d=await api.passView(record.token);return d&&typeof d.artist==='string'&&d.artist.trim()&&['pending','discussing','accepted','declined'].includes(d.decision)&&(d.appointment===null||typeof d.appointment==='object'&&d.appointment!==null)?d:null}catch{return null}
 }
 async function saveReceipt(record,data,flash){
  try{await receipts.confirm(scope,record.token)}catch{}
  try{window.InkPassStore.open().remember(record.token,data.artist,Date.now(),flash?{title:flash.title,path:flash.image_path}:record.flashTitle?{title:record.flashTitle,path:record.flashPath}:undefined);window.dispatchEvent(new Event('ink-access-changed'));return true}catch{return false}
 }
 function recoverView(record,data){
  // Never visit a stale flash gate or enter a new questionnaire after the
  // original request already succeeded. Starting another is deliberate.
  if(flashEntryPending())finishFlashEntry();
  document.documentElement.classList.add('ink-receipt-recovered');
  banner.replaceChildren();banner.hidden=false;
  const heading=document.createElement('strong');heading.textContent=data?'Your earlier request was received.':'An earlier request was received; its current status is unavailable.';banner.append(heading,passLink(record.token,'Open your private tattoo pass'));
  const again=document.createElement('button');again.type='button';again.textContent='Start another request';again.onclick=async()=>{again.disabled=true;try{await receipts.remove(scope,record.token);location.reload()}catch{heading.textContent='Could not reset this receipt. Reload and try again.';again.disabled=false}};banner.append(again);
 }
 if(previous){
  const verified=await verify(previous);
  if(verified){await saveReceipt(previous,verified,null);recoverView(previous,verified);return}
  if(previous.confirmed===true){recoverView(previous,null);return}
 }
 const a=await api.artist(slug);if(!a){if(previous){if(flashEntryPending())finishFlashEntry();banner.replaceChildren(passLink(previous.token,'Check your previous request'));banner.hidden=false;document.documentElement.classList.add('ink-receipt-recovered');}else fallback('Artist page is unavailable.');return}
 let f=null;if(fid){f=(await api.flashes(a.id)).find(x=>x.id===fid&&x.status!=='archived');if(!f){if(previous){if(flashEntryPending())finishFlashEntry();banner.replaceChildren(passLink(previous.token,'Check your previous request'));banner.hidden=false;document.documentElement.classList.add('ink-receipt-recovered');}else fallback('Selected flash is unavailable.');return}}
 banner.replaceChildren();
 const label=document.createElement('strong');label.textContent=f?'Selected flash: '+f.title:'Custom request · '+a.display_name;banner.append(label);
 const text=document.createElement('p');text.textContent=f?[...S.flashContext(f,a.currency),f.notes].filter(Boolean).join(' · '):'Your exact idea and selections will be sent only when you choose Submit request.';banner.append(text);
 // The current database profile is the destination; existing URL preferences
 // remain an editable snapshot. Never overwrite a restored client draft.
 const expected=new URL(S.intakeURL(location.href,a,f));
 const old=new URL(location.href);const pref=['artist','styles','palette','coverups','min','min_currency','note','prep'];
 if(pref.some(k=>(expected.searchParams.get(k)||'')!==(old.searchParams.get(k)||''))){const warn=document.createElement('p');warn.textContent='Artist preferences may have changed since this link was generated. Review the latest artist page before sending.';banner.append(warn)}
 if(previous){const note=document.createElement('p');note.textContent='An earlier request has an unconfirmed receipt. Check its private pass or retry here; the same request ID will be used.';banner.append(note,passLink(previous.token,'Check previous request'))}
 const back=document.createElement('a');back.href='studio.html?profile='+encodeURIComponent(slug);back.textContent='View artist page';banner.append(back);
 if(f){
  // The server-side flash ID is authoritative. Suggested size/style remain artist guidance, not client answers.
  flashImageCard(banner,f.title,api.image(f.image_path));
  const attach=document.createElement('button');attach.type='button';attach.textContent='Attach selected flash reference';banner.append(attach);
  const attachmentStatus=document.createElement('p');attachmentStatus.setAttribute('role','status');banner.append(attachmentStatus);
  const attachmentPrefix='studio-flash-'+f.id+'.';
  window.refreshFlashAttachment=()=>{const attached=referenceState.items.some(x=>x.file.name.startsWith(attachmentPrefix));attachmentStatus.textContent=attached?'Selected artwork included with your brief.':'The request is linked to the selected design. An image copy can be attached for your brief.';if(!attach.disabled)attach.textContent=attached?'Flash reference attached':'Attach selected flash reference';};
  async function addFlash(){attach.disabled=true;try{
   const response=await fetch(api.image(f.image_path),{signal:AbortSignal.timeout(10000)});if(!response.ok)throw Error('Could not load flash image.');const blob=await response.blob();if(blob.size>5*1024*1024)throw Error('Flash image too large.');
   const filename='studio-flash-'+f.id+'.'+({'image/png':'png','image/webp':'webp'}[blob.type]||'jpg');
   if(!referenceState.items.some(x=>x.file.name===filename)){await addReferences([new File([blob],filename,{type:blob.type})]);if(!referenceState.items.some(x=>x.file.name===filename))throw Error('Flash could not be attached. Use the reference photo controls or reopen the artist page.')}
   attach.textContent='Flash reference attached';return true;
  }catch(e){attach.textContent='Retry attaching flash';attachmentStatus.textContent='Selected design stays linked. Image copy could not attach; retry if needed.';return false}finally{attach.disabled=false}}
  attach.onclick=addFlash;await initialDraftReady;
  const locks={...(f.fixed_style?{style:f.style}:{}),...(f.fixed_color?{colorMode:f.color_mode}:{}),...(f.fixed_width!=null?{widthIn:String(f.fixed_width),heightIn:String(f.fixed_height)}:{})};
  const fixedKeys=Object.keys(locks),matches=()=>fixedKeys.every(k=>['widthIn','heightIn'].includes(k)?Number(document.getElementById(k).value)===Number(locks[k]):document.getElementById(k).value===locks[k]);
  if(fixedKeys.length){
   const card=document.createElement('div');card.className='flow-panel';card.id='fixedFlashContext';
   const heading=document.createElement('strong');heading.textContent='Artist-fixed specifications';card.append(heading);
   const note=document.createElement('p');note.textContent=S.flashContext(f,a.currency).filter(t=>t.includes('(fixed)')||t.startsWith('Fixed size')).join(' · ');card.append(note);
   const apply=document.createElement('button');apply.type='button';apply.textContent='Apply artist-fixed specifications';card.append(apply);
   screens[2].querySelector('h2').after(card);
   const groups=fixedKeys.flatMap(k=>k==='style'||k==='colorMode'?[document.getElementById(k).parentElement]:k==='widthIn'?[document.querySelector('[aria-label="Size"]')]:[]);
   // Never overwrite a saved or in-progress draft until the client explicitly applies.
   const sync=()=>{const ok=matches();for(const g of groups)g.hidden=ok;apply.hidden=ok;return ok};
   const applyLocks=()=>{for(const [k,v] of Object.entries(locks)){setField(k,v);manuallyEdited.add(k);delete assistance.owned[k]};if(f.fixed_width!=null){document.getElementById('size').value=bandFor(f.fixed_width,f.fixed_height);displayMeasurements()};sync();check();previewBrief()};
   apply.onclick=applyLocks;
   window.studioConstraintIssue=()=>sync()?'':'Artist-fixed flash details differ from your draft. Apply the listed specifications in Design before submitting.';
   window.studioFixedDimensions=()=>matches()?{artistFixed:[...fixedKeys],...(f.fixed_width!=null?{flashDimensions:{width:Number(f.fixed_width),height:Number(f.fixed_height),source:'artist'}}:{})}:{};
   // Block the automated suggestion helper from silently changing fixed data.
   window.studioLockedFields=new Set([...fixedKeys,...(f.fixed_width!=null?['size']:[])]);
   sync();
   window.applyFreshFlashLocks=applyLocks;
  }
  await startSelectedFlash(f,{attach:addFlash,applyLocks:window.applyFreshFlashLocks,available:S.effectiveStatus(f)==='available'});
 }
 const form=document.createElement('form'),cl=document.createElement('label');cl.textContent='Email, phone or Instagram handle';const contact=document.createElement('input');contact.required=true;contact.minLength=3;contact.maxLength=254;contact.autocomplete='off';cl.append(contact);
 const nameLabel=document.createElement('label');nameLabel.textContent='Your name (optional)';const name=document.createElement('input');name.maxLength=120;name.autocomplete='name';nameLabel.append(name);
 const emailLabel=document.createElement('label');emailLabel.textContent='Email for appointment updates (optional)';const email=document.createElement('input');email.type='email';email.maxLength=254;email.autocomplete='email';emailLabel.append(email);
 const updateLabel=document.createElement('label'),updates=document.createElement('input');updates.type='checkbox';updates.disabled=true;updateLabel.append(updates,document.createTextNode(' I agree to appointment and care emails from this artist when email delivery is available. Use your private pass for updates in the meantime.'));email.oninput=()=>{updates.disabled=!email.value||!email.validity.valid;if(updates.disabled)updates.checked=false};
 const trap=document.createElement('input');trap.type='text';trap.tabIndex=-1;trap.autocomplete='off';trap.hidden=true;trap.setAttribute('aria-hidden','true');
 const consent=document.createElement('label'),checkBox=document.createElement('input');checkBox.type='checkbox';checkBox.required=true;checkBox.id='studioShareConsent';consent.append(checkBox,document.createTextNode(' I agree to send the current brief, original reference photos and marked copies to this artist. Originals may contain location metadata. This is a request, not an appointment.'));
 const submit=document.createElement('button');submit.type='submit';submit.className='primary';submit.textContent='Submit request';
 form.append(cl,nameLabel,emailLabel,updateLabel,consent,trap,submit);box.append(form);box.hidden=false;
 let pending=false,attempt=null,record=previous;
 if(previous)submit.textContent='Retry same request';
 if(storageError){submit.disabled=true;status.textContent='Private receipt storage is unavailable. Use Copy Text or open this artist link in a browser with storage enabled. No request has been sent.';}
 form.onsubmit=async e=>{e.preventDefault();if(storageError||pending||!currentMessageText||referenceState.loading)return;if(trap.value){status.textContent='Unable to submit.';return}if(window.studioConstraintIssue?.()){status.textContent=window.studioConstraintIssue();return}pending=true;submit.disabled=true;status.textContent='Preparing your request…';
  try{
   const candidate={submission:S.uuid(),token:Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join(''),...(f?{flashTitle:f.title,flashPath:f.image_path}:{})};
   const observed=await receipts.reserve(scope,candidate,record?.token||null);
   const reused=observed.token!==candidate.token;
   record=observed;
   if(!box.querySelector?.('[data-receipt-recovery]')){const l=passLink(record.token,'Keep private recovery link');l.setAttribute('data-receipt-recovery','');box.append(l)}
   if(reused){const existing=await verify(record);if(existing){await saveReceipt(record,existing,f);recoverView(record,existing);return}if(record.confirmed===true){recoverView(record,null);return}}
   // A retry may carry edited fields after a reload; the server keeps the
   // original if it already committed. Never imply those edits replaced it.
   if(!attempt){const req=studioReviewedRequest;const message=currentMessageText;const full=currentBriefText;const contactSnapshot=contact.value;const files=await S.encodeFiles(referenceState.items.slice());
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(record.token))),b=>b.toString(16).padStart(2,'0')).join('');
   const payload={_pass_hash:digest,message,full,structured:req,contact:{name:name.value.trim()||null,email:email.value.trim()||null,appointment_updates:updates.checked},flash:f?{id:f.id,revision:f.revision??1,title:f.title,suggested_size:f.suggested_size,style:f.style,notes:f.notes,image_path:f.image_path}:null};
   attempt={p_artist:a.id,p_flash:f?.id||null,p_submission:record.submission,p_brief:payload,p_contact:contactSnapshot,p_files:files};}
   const id=await api.submit(attempt);
   if(!S.isId(id))throw Error('Could not confirm request receipt. Retry with the same form.');
   const verified=await verify(record);
   if(!verified)throw Error('Request receipt returned, but the private pass could not be verified. Check the earlier request or retry.');
   document.documentElement.classList.add('artist-request-sent');status.textContent='Request received. '+(reused?'If the earlier attempt succeeded, its original brief was retained. ':'')+(f?.availability_type==='exclusive'&&!reused?'The design is on hold pending artist review. ':'')+'No appointment is booked. Receipt: '+id;form.hidden=true;
   if(!await saveReceipt(record,verified,f)){const note=document.createElement('p');note.textContent='Could not save this pass to your wallet. Open its private link and keep a private copy.';box.append(note)}
   box.querySelector?.('[data-receipt-recovery]')?.remove();box.append(passLink(record.token,'Open your private tattoo pass'));
  }catch(e){status.textContent=(record?'Delivery could not be confirmed. Your private receipt was kept; retry uses the same request ID. ':'No request was sent because a recoverable receipt could not be prepared. ')+ 'Your draft remains here.';if(record){submit.textContent='Retry same request';const existingLink=box.querySelector?.('[data-receipt-recovery]');if(existingLink)existingLink.textContent='Check previous request';else{const l=passLink(record.token,'Check previous request');l.setAttribute('data-receipt-recovery','');box.append(l)}}submit.disabled=false}finally{pending=false}
 };
 if(f&&S.effectiveStatus(f)!=='available'){status.textContent=previous?'This design is unavailable for a new request. Check your earlier private receipt above.':'This design is no longer available for new requests. Send Brief is still available for discussion.';form.hidden=true}
 }catch{fallback('Studio could not load.')}
})();
