'use strict';
(async()=>{
 const $=id=>document.getElementById(id),status=t=>$('arrivalStatus').textContent=t,form=$('arrivalForm'),S=window.InkStudio;
 const token=new URLSearchParams(location.hash.slice(1)).get('arrival');
 // Keep the private fragment through reloads until a successful signature.
 const fragmentToken=()=>new URLSearchParams(location.hash.slice(1)).get('arrival');
 const clear=()=>{try{if(fragmentToken()===token||!(/^[a-f0-9]{64}$/.test(fragmentToken()||'')))history.replaceState(null,'',location.pathname+location.search)}catch{}};
 window.addEventListener('hashchange',()=>{const next=fragmentToken();if(/^[a-f0-9]{64}$/.test(next||'')&&next!==token)location.reload()});
 if(!/^[a-f0-9]{64}$/.test(token||'')){clear();status('Ask your artist for a fresh arrival link.');return}
 try{
  const api=S.client(window.INK_STUDIO_CONFIG),a=await api.arrivalPreview(token);if(fragmentToken()!==token)return;
  if(!a||typeof a.artist!=='string'||!a.artist.trim()||a.version!=='arrival-v1'||typeof a.terms!=='string'||!a.terms.trim()||!Number.isFinite(Date.parse(a.starts_at))||typeof a.time_zone!=='string'||!a.clauses||!['adult','sober','risks','care','voluntary','disclose','terms'].every(k=>typeof a.clauses[k]==='string'&&a.clauses[k].trim()))throw Error('Invalid arrival preview');
  const add=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
  add('h2',a.artist,$('arrivalContext'));add('p',new Date(a.starts_at).toLocaleString(undefined,{timeZone:a.time_zone,timeZoneName:'short'}),$('arrivalContext'));add('p',a.placement+' · '+a.design,$('arrivalContext'));add('p','Studio jurisdiction: '+a.state,$('arrivalContext'));
  const guidance=InkCalendar.jurisdiction(a.state);add('p',guidance.note,$('arrivalContext'));
  $('arrivalTerms').textContent=a.terms;$('arrivalCare').textContent=a.aftercare||'The artist will supply written and verbal care instructions; ask them before signing.';$('arrivalName').value=a.name||'';
  for(const [key,text] of Object.entries(a.clauses)){const l=add('label','',$('arrivalChecks')),c=document.createElement('input');c.type='checkbox';c.required=true;c.name=key;l.className='check';l.append(c,document.createTextNode(' '+text))}
  form.hidden=false;status('Review the information with your artist.');
  form.onsubmit=async e=>{e.preventDefault();let btn=e.submitter;btn.disabled=true;try{const checks=Object.fromEntries([...$('arrivalChecks').querySelectorAll('input')].map(i=>[i.name,i.checked]));const receipt=await api.arrivalSign(token,$('arrivalName').value.trim(),checks,$('needsReview').value==='yes',a.version);if(fragmentToken()!==token)return;if(typeof receipt!=='string'||!(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(receipt)))throw Error('Signature receipt unconfirmed. Check your Tattoo Pass or ask your artist before retrying.');clear();form.hidden=true;form.reset();$('arrivalContext').replaceChildren();$('arrivalTerms').textContent=$('arrivalCare').textContent='';status('Arrival form signed. Ask your artist to verify your ID and review your consent before starting.')}catch(err){status(err.message||'Unable to save. Ask your artist for help.');btn.disabled=false}};
 }catch{status('Unable to open the arrival form. Retry this private link, or check your Tattoo Pass and ask your artist if it has expired or already been signed.')}
})();
