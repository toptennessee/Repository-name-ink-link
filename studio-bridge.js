'use strict';
(async()=>{
 const getScript=src=>new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)});
 const box=document.createElement('section');box.className='flow-panel';box.id='studioSubmitPanel';box.hidden=true;
 const title=document.createElement('h3');title.textContent='Send request to artist';box.append(title);
 const status=document.createElement('p');status.setAttribute('role','status');box.append(status);
 document.querySelector('#prepCard').before(box);
 const banner=document.createElement('div');banner.className='flow-panel';banner.id='studioBridgeBanner';banner.textContent='Loading selected artist…';document.querySelector('#requestCard').before(banner);
 const fallback=message=>{banner.textContent=message+' You can still use Send Brief or Copy Text in the original planner.';box.hidden=true;};
 try{
 await getScript('studio-config.js');await getScript('studio-api.js?v=audit1');
 const S=window.InkStudio,cfg=S.config(window.INK_STUDIO_CONFIG);if(!cfg){fallback('Studio is not connected.');return}
 const params=new URLSearchParams(location.search),slug=params.get('studio_profile'),fid=params.get('studio_flash'),api=S.client(cfg);
 if(!S.handle(slug)||(fid!==null&&!S.isId(fid))){fallback('Studio link is invalid.');return}
 const a=await api.artist(slug);if(!a){fallback('Artist page is unavailable.');return}
 let f=null;if(fid){f=(await api.flashes(a.id)).find(x=>x.id===fid&&x.status!=='archived');if(!f){fallback('Selected flash is unavailable.');return}}
 banner.replaceChildren();
 const label=document.createElement('strong');label.textContent=f?'Selected flash: '+f.title:'Custom request · '+a.display_name;banner.append(label);
 const text=document.createElement('p');text.textContent=f?[...S.flashContext(f,a.currency),f.notes].filter(Boolean).join(' · '):'Your exact idea and selections will be sent only when you choose Submit request.';banner.append(text);
 // The current database profile is the destination; existing URL preferences
 // remain an editable snapshot. Never overwrite a restored client draft.
 const expected=new URL(S.intakeURL(location.href,a,f));
 const old=new URL(location.href);const pref=['artist','styles','palette','coverups','min','min_currency','note','prep'];
 if(pref.some(k=>(expected.searchParams.get(k)||'')!==(old.searchParams.get(k)||''))){const warn=document.createElement('p');warn.textContent='Artist preferences may have changed since this link was generated. Review the latest artist page before sending.';banner.append(warn)}
 const back=document.createElement('a');back.href='studio.html?profile='+encodeURIComponent(slug);back.textContent='View artist page';banner.append(back);
 if(f){
  // The server-side flash ID is authoritative. Suggested size/style remain artist guidance, not client answers.
  tabs[0].textContent='01 flash';
  const first=screens[0];first.querySelector('h2').textContent='your selected flash.';
  first.querySelector('p').textContent='The artist’s design is already selected. Add any notes or extra references here if needed.';
  first.querySelector('label[for="idea"]').textContent='Selected design and notes';
  const image=document.createElement('img');image.src=api.image(f.image_path);image.alt=f.title;image.style.cssText='display:block;max-width:160px;max-height:180px;object-fit:contain;margin:10px 0';banner.append(image);
  const attach=document.createElement('button');attach.type='button';attach.textContent='Attach selected flash reference';banner.append(attach);
  async function addFlash(){attach.disabled=true;try{
   const response=await fetch(api.image(f.image_path));if(!response.ok)throw Error('Could not load flash image.');const blob=await response.blob();if(blob.size>5*1024*1024)throw Error('Flash image too large.');
   const filename='studio-flash-'+f.id+'.'+({'image/png':'png','image/webp':'webp'}[blob.type]||'jpg');
   if(!referenceState.items.some(x=>x.file.name===filename)){await addReferences([new File([blob],filename,{type:blob.type})]);if(!referenceState.items.some(x=>x.file.name===filename))throw Error('Flash could not be attached. Use the reference photo controls or reopen the artist page.')}
   attach.textContent='Flash reference attached';return true;
  }catch(e){attach.textContent='Retry attaching flash';text.textContent+=' · '+e.message;return false}finally{attach.disabled=false}}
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
  if(!storedDraftId&&!referenceState.items.length&&!document.querySelector('#idea').value.trim()){
   // Skip Idea only for a fresh, untouched request after verified artwork attachment.
   // A client editing during the network request or opening an existing draft keeps their work.
   const before=JSON.parse(draftFingerprint()),pristine=step===0&&!draftBusy&&draftFingerprint()===initialDraftFingerprint;
   const attached=await addFlash();
   const after=JSON.parse(draftFingerprint());delete before.referenceRevision;delete after.referenceRevision;
   if(attached&&pristine&&step===0&&!draftBusy&&!storedDraftId&&referenceState.items.length===1&&JSON.stringify(before)===JSON.stringify(after)&&S.effectiveStatus(f)==='available'){
    document.querySelector('#idea').value='Selected artist flash: '+f.title;
    document.querySelector('#designSource').value='flash';
    if(window.applyFreshFlashLocks)window.applyFreshFlashLocks();
    go(1);
   }
  }
 }
 const form=document.createElement('form'),cl=document.createElement('label');cl.textContent='Email, phone or Instagram handle';const contact=document.createElement('input');contact.required=true;contact.minLength=3;contact.maxLength=254;contact.autocomplete='off';cl.append(contact);
 const nameLabel=document.createElement('label');nameLabel.textContent='Your name (optional)';const name=document.createElement('input');name.maxLength=120;name.autocomplete='name';nameLabel.append(name);
 const emailLabel=document.createElement('label');emailLabel.textContent='Email for appointment updates (optional)';const email=document.createElement('input');email.type='email';email.maxLength=254;email.autocomplete='email';emailLabel.append(email);
 const updateLabel=document.createElement('label'),updates=document.createElement('input');updates.type='checkbox';updates.disabled=true;updateLabel.append(updates,document.createTextNode(' I agree to appointment and care emails from this artist when email delivery is available. Use your private pass for updates in the meantime.'));email.oninput=()=>{updates.disabled=!email.value||!email.validity.valid;if(updates.disabled)updates.checked=false};
 const trap=document.createElement('input');trap.type='text';trap.tabIndex=-1;trap.autocomplete='off';trap.hidden=true;trap.setAttribute('aria-hidden','true');
 const consent=document.createElement('label'),checkBox=document.createElement('input');checkBox.type='checkbox';checkBox.required=true;checkBox.id='studioShareConsent';consent.append(checkBox,document.createTextNode(' I agree to send the current brief, original reference photos and marked copies to this artist. Originals may contain location metadata. This is a request, not an appointment.'));
 const submit=document.createElement('button');submit.type='submit';submit.className='primary';submit.textContent='Submit request';
 form.append(cl,nameLabel,emailLabel,updateLabel,consent,trap,submit);box.append(form);box.hidden=false;
 let submissionId=S.uuid(),pending=false,attempt=null,passToken=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
 form.onsubmit=async e=>{e.preventDefault();if(pending||!currentMessageText||referenceState.loading)return;if(trap.value){status.textContent='Unable to submit.';return}if(window.studioConstraintIssue?.()){status.textContent=window.studioConstraintIssue();return}pending=true;submit.disabled=true;status.textContent='Preparing your request…';
  try{if(!attempt){const req=studioReviewedRequest;const message=currentMessageText;const full=currentBriefText;const contactSnapshot=contact.value;const files=await S.encodeFiles(referenceState.items.slice());
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(passToken))),b=>b.toString(16).padStart(2,'0')).join('');
   const payload={_pass_hash:digest,message,full,structured:req,contact:{name:name.value.trim()||null,email:email.value.trim()||null,appointment_updates:updates.checked},flash:f?{id:f.id,revision:f.revision??1,title:f.title,suggested_size:f.suggested_size,style:f.style,notes:f.notes,image_path:f.image_path}:null};
   attempt={p_artist:a.id,p_flash:f?.id||null,p_submission:submissionId,p_brief:payload,p_contact:contactSnapshot,p_files:files};}
   const id=await api.submit(attempt);
   if(!S.isId(id))throw Error('Could not confirm request receipt. Retry with the same form.');
   status.textContent='Request received. '+(f?.availability_type==='exclusive'?'The design is on hold pending artist review. ':'')+'No appointment is booked. Receipt: '+id;form.hidden=true;
   const passURL=new URL('pass.html',location.href);passURL.hash='pass='+passToken;try{localStorage.setItem('ink-link-private-pass-v1',passToken);window.dispatchEvent(new Event('ink-access-changed'))}catch{}
   const open=document.createElement('a');open.href=passURL.href;open.className='primary';open.textContent='Open your private tattoo pass';box.append(open);
  }catch(e){status.textContent=e.message+' Your draft remains here. '+(attempt?'Retry sends the same captured request (to prevent duplicate submissions). To change it, save your draft and reload. ':'')+'Or use Send Brief.';submit.disabled=false}finally{pending=false}
 };
 if(f&&S.effectiveStatus(f)!=='available'){status.textContent='This design is no longer available for new requests. Send Brief is still available for discussion.';form.hidden=true}
 }catch{fallback('Studio could not load.')}
})();
