'use strict';
(async()=>{
 const S=window.InkStudio,$=id=>document.getElementById(id),cfg=S.config(window.INK_STUDIO_CONFIG);
 const status=t=>{$('status').textContent=t},el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const show=id=>{for(const x of ['unconfigured','publicView','authView','dashboard','studioLoading'])$(x).hidden=x!==id};
 const link=(text,url,cls)=>{const a=el('a',text,cls);a.href=url;return a};
 const btn=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=()=>run(b,fn);return b};
 async function run(control,fn){if(control.disabled)return;control.disabled=true;status('Working…');try{await fn();if($('status').textContent==='Working…')status('Ready.')}catch(e){status(e.message||'Studio unavailable. Try again.')}finally{control.disabled=false}}
 const params=new URLSearchParams(location.search),slug=params.get('profile')??params.get('artist'),preview=params.get('preview')==='1',H=window.InkArtistHub;
 const portfolioKinds={healed:'Healed',fresh:'Fresh',practice:'Practice skin',design:'Past work / design'};
 async function galleryRows(a,auth=false){const rows=await api.portfolio(a.id,auth);return (await Promise.all(rows.map(async r=>{if(r.artist_id!==a.id)return null;try{return {...r,src:await api.portfolioURL(r.image_path,auth)}}catch(e){if(auth)throw e;return null}}))).filter(Boolean)}
 function publicPortfolio(items,container){if(!items.length)return;const section=container.querySelector('.hub-section:has(.hub-gallery)')||el('section',undefined,'hub-section');let grid=section.querySelector('.hub-gallery');if(!grid){grid=el('div',undefined,'hub-gallery');section.append(el('h2','Portfolio'),grid);container.append(section)}for(const item of items){const figure=el('figure'),image=el('img');image.src=item.src;image.alt=item.caption||portfolioKinds[item.kind];image.loading='eager';figure.append(image,el('figcaption',[item.caption,portfolioKinds[item.kind]].filter(Boolean).join(' · ')));grid.append(figure)}}
 if(slug!==null){document.body.classList.add('public-artist');$('studioLoading').lastElementChild.textContent='Loading artist page…';}
 if(!cfg&&slug===null){show('unconfigured');return}
 const api=cfg?S.client(cfg):null;
 const img=(f,eager=false)=>{let i=el('img');i.alt=f.title;i.loading=eager?'eager':'lazy';i.src=api.image(f.image_path);return i};
 const availability=s=>({available:'Available',requested:'On hold',reserved:'Reserved',archived:'Archived'}[s]||'Unavailable');
 const type=f=>f.availability_type==='exclusive'?'Exclusive':'Repeatable';
 const dialog=$('flashDetail'),closeDetail=()=>dialog.close();
 $('closeFlashDetail').onclick=closeDetail;
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDetail()}});
 function openDetail(f,a,publicPage){
  const s=S.effectiveStatus(f),content=$('flashDetailContent'),meta=el('div',undefined,'detail-meta');
  $('flashDetailTitle').textContent=f.title;
  const image=img(f,true);image.className='detail-art';
  const state=el('p',availability(s)+' · '+type(f),'detail-state');meta.append(state);
  for(const line of S.flashContext(f,a.currency))meta.append(el('p',line));
  if(f.notes)meta.append(el('p',f.notes,'detail-notes'));
  if(publicPage&&preview){const previewLink=new URL(H.previewURL(location.href,a,f.title));previewLink.searchParams.set('preview_flash_id',f.id);meta.append(link('Preview flash request',previewLink.href,'primary'),el('p','Draft only. No request will be sent.','hint'))}
  if(publicPage&&!preview&&s==='available'){
   meta.append(link('Request this flash',S.intakeURL(location.href,a,f),'primary'),el('p',f.availability_type==='exclusive'?'An exclusive design is held only after you submit your request; not a confirmed booking.':'This repeatable design can be requested by multiple clients.','hint'));
  }
  if(publicPage&&!preview&&s!=='available')meta.append(el('p',s==='requested'?'This design is currently on hold.':'This design is not available for requests.','hint'));
  if(!publicPage&&['available','archived'].includes(s)){
   const error=el('p',undefined,'hint');error.setAttribute('role','status');
   const action=el('button',s==='available'?'Archive':'Make available','primary');action.type='button';
   action.onclick=async()=>{action.disabled=true;error.textContent='Updating…';try{await api.setFlash(f.id,s==='available'?'archived':'available');closeDetail();await refresh();status('Availability updated.');document.getElementById('flash-tile-'+f.id)?.focus()}catch(e){const message=e.message||'Unable to update availability.';if(dialog.open)error.textContent=message;else status(message)}finally{action.disabled=false}};
   meta.append(btn("Edit listing",async()=>{closeDetail();editFlash(f)}),action,error);
  }
  content.replaceChildren(image,meta);dialog.showModal();dialog.scrollTop=0;
 }
 function tile(f,a,publicPage){
  const s=S.effectiveStatus(f),node=el('button',undefined,'tile'),badge=el('span',undefined,'tile-badge');
  node.type='button';node.id='flash-tile-'+f.id;node.setAttribute('aria-label',f.title+' · '+availability(s)+' · '+type(f));node.setAttribute('aria-haspopup','dialog');
  badge.append(el('span',availability(s),'tile-status'),el('span',type(f),'tile-type'));badge.dataset.state=s;badge.setAttribute('aria-hidden','true');
  node.append(img(f),badge);node.onclick=()=>openDetail(f,a,publicPage);return node;
 }
 if(slug!==null){
  const p=$('publicProfile'),flash=$('publicFlash'),heading=$('publicFlashHeading'),extras=$('publicHubExtras'),notice=$('publicDraftNotice');
  const customHref=a=>preview?H.previewURL(location.href,a):S.intakeURL(location.href,a);
  const render=(a,c)=>{
   document.title=(a.display_name||a.displayName)+' · Ink Link'+(preview?' preview':'');
   p.replaceChildren(H.hero({name:a.display_name||a.displayName,handle:a.handle,bio:a.bio,styles:(a.styles||a.styleTags||[]).map(x=>S.styles[x]||x),city:c?.city,monogram:c?.monogram,logo:c?.logo,href:customHref(a)}));
   if(a.display_name){
    const details=el('div',undefined,'artist-policy');
    const summary=el('details');summary.append(el('summary','Booking information'));
    const boundaries=el('div',undefined,'profile-boundaries');
    boundaries.append(el('span','Color: '+({all:'Any color',black_gray:'Black & grey / black ink only',color:'Color only'}[a.palette]||'Not specified')),el('span','Cover-ups: '+({yes:'Accepting',case:'Case by case',no:'Not accepting'}[a.coverup_policy]||'Ask artist')));
    if(a.minimum_amount)boundaries.append(el('span','Appointment minimum: '+a.currency+' '+a.minimum_amount+' (not a quote)'));
    summary.append(boundaries);if(a.booking_note)summary.append(el('p',a.booking_note));details.append(summary);extras.append(details);
   }
   if(c)H.decorate(c,p,extras);
  };
  const renderFlash=(fs,a)=>{
   if(!fs){flash.replaceChildren(el('p','Flash is temporarily unavailable.','hint'));return}
   const list=()=>{const filter=$('flashFilter').value,items=fs.filter(f=>f.status!=='archived'&&(filter==='all'||S.effectiveStatus(f)===filter));flash.replaceChildren(...items.map(f=>tile(f,a,true)));if(!items.length)flash.append(el('p','No designs in this view.','hint'))};
   $('flashFilter').onchange=list;list();
  };
  const loadConfig=()=>H?.load(slug).catch(()=>null);
  try{
   if(!S.handle(slug))throw Error('Invalid artist handle.');
   if(preview){
    notice.hidden=false;notice.append(el('span','Unpublished draft — publish in Artist Studio to receive live requests.'),link('Artist Studio','studio.html'));
    let a=null,owned=null,portfolio=[];
    // Draft data is only fetched in an authenticated owner session, and never from another artist.
    if(api)try{const token=sessionStorage.getItem('ink-studio-session:'+cfg.url);if(token){api.token(token);const user=await api.user();if(S.isId(user.id)){const profile=await api.own(user.id);if(profile?.id===user.id&&profile.handle===slug){a=profile;owned=await api.flashes(user.id,true);portfolio=await galleryRows(profile,true).catch(()=>[])}}}}catch{/* Public config-only preview remains available. */}finally{api.token('')}
    const c=await loadConfig();if(!a&&!c)throw Error('Artist configuration not found.');
    if(a?.published)notice.firstChild.textContent='Draft preview — live profile is already published. Preview requests are not sent.';
    render(a||c,c);show('publicView');
    if(owned){renderFlash(owned,a);publicPortfolio(portfolio,extras);return}
    $('flashFilter').parentElement.hidden=true;
    if(c?.previewFlash.length){
     heading.querySelector('h2').textContent='Flash designs · preview';
     const note=el('p','AI-generated sample concepts for layout preview only.','sample-note');heading.after(note);
     for(const f of c.previewFlash){
      const card=link('',H.previewURL(location.href,a||c,f.title),'sample-flash-card');
      const frame=el('div',undefined,'sample-art '+f.panel),image=el('img');image.src=f.src;image.alt=f.title;frame.append(image);
      const caption=el('div',undefined,'sample-caption');caption.append(el('strong',f.title),el('span','Sample design','hint'));card.append(frame,caption);flash.append(card);
     }
    }else flash.append(el('p','No flash designs added yet.','hint'));
    return;
   }
   if(!api)throw Error('Artist page is unavailable.');
   const a=await api.artist(slug);if(!a)throw Error('Artist page is not published.');
   if(a.handle!==slug)throw Error('Artist identity mismatch.');
   // Artist identity, pricing rules, flash availability and request destination remain verified by the database.
   render(a,await loadConfig());show('publicView');renderFlash(await api.flashes(a.id).catch(()=>null),a);publicPortfolio(await galleryRows(a).catch(()=>[]),extras);
  }catch(e){show('publicView');extras.replaceChildren();heading.hidden=true;p.replaceChildren(el('h1',preview?'Artist preview unavailable':'Artist page unavailable'),el('p',preview?'Check the artist configuration and try again.':e.message),link('Continue with general intake','index.html','primary'))}
  return;
 }
 for(const [v,t] of Object.entries(S.styles)){const l=el('label',undefined,'check'),i=el('input');i.type='checkbox';i.value=v;l.append(i,document.createTextNode(t));$('styles').append(l);const o=el('option',t);o.value=v;$('flashStyle').append(o)}
 for(const code of InkCalendar.states){const o=el('option',code);o.value=code;$('studioState').append(o)}
 const stateGuide=()=>{$('stateGuidance').textContent=$('studioState').value?InkCalendar.jurisdiction($('studioState').value).note:''};
 $('studioState').onchange=()=>{$('consentReviewed').checked=false;stateGuide()};$('consentTerms').oninput=()=>{$('consentReviewed').checked=false};
 // Creative preview is local to the tab; never creates a public URL or uploads art.
 const draftFields=['draftArtistName','draftArtistStyle','draftArtistCity','draftArtistBooking'];
 for(const [value,label] of Object.entries(S.styles))$('draftArtistStyle').add(new Option(label,value));
 const cleanPromo=v=>String(v||'').replace(/[\r\n]+/g,' ').trim();
 function promoCopy(name,styles,city,message,url){
  const identity=[...styles,cleanPromo(city)].filter(Boolean).join(' · ');
  const booking=cleanPromo(message);
  return {bio:[identity||cleanPromo(name)||'Tattoo artist',booking,url?'Booking & flash ↓':'Link after publishing'].join('\n'),
   caption:[cleanPromo(name),identity,booking,url?'View flash and tattoo inquiries via the link in my bio.\n'+url:'Publish your profile to add your booking link.'].filter(Boolean).join('\n')};
 }
 function renderDraft(){
  const name=cleanPromo($('draftArtistName').value),style=$('draftArtistStyle').value,city=cleanPromo($('draftArtistCity').value),booking=$('draftArtistBooking').value;
  const styles=style?[S.styles[style]]:[],text=promoCopy(name,styles,city,booking,'');
  $('draftPreviewName').textContent=name||'Your artist name';$('draftMonogram').textContent=(name||'A').slice(0,1).toUpperCase();
  $('draftPreviewBio').textContent=[...styles,city,booking].filter(Boolean).join(' · ');
  $('draftBioText').value=text.bio;$('draftCaptionText').value=text.caption;
 }
 for(const id of draftFields)$(id).addEventListener('input',renderDraft);renderDraft();
 let imageDraftURL='';
 $('draftArtistImage').onchange=()=>{
  if(imageDraftURL)URL.revokeObjectURL(imageDraftURL);imageDraftURL='';$('draftArtPreview').removeAttribute('src');$('draftArtPreview').hidden=true;$('draftArtPlaceholder').hidden=false;
  const f=$('draftArtistImage').files[0];$('draftArtHint').textContent='Preview only. The photo stays in this tab.';
  if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>5*1024*1024){$('draftArtHint').textContent='Choose a JPEG, PNG or WebP up to 5 MB.';return}
  imageDraftURL=URL.createObjectURL(f);$('draftArtPreview').src=imageDraftURL;$('draftArtPreview').hidden=false;$('draftArtPlaceholder').hidden=true;
 };
 $('draftArtPreview').onerror=()=>{$('draftArtPreview').hidden=true;$('draftArtPlaceholder').hidden=false;$('draftArtHint').textContent='This image could not be previewed. Choose another.'};
 $('startArtist').onclick=()=>{$('authHeading').scrollIntoView({block:'start'});$('email').focus({preventScroll:true})};
 function renderPromo(){
  const a=profile||{},url=a.published?new URL('studio.html?profile='+encodeURIComponent(a.handle),location.href).href:'';
  const text=promoCopy(a.display_name,(a.styles||[]).map(s=>S.styles[s]||s),$('promoCity').value,$('promoBooking').value,url);
  $('promoBioText').value=text.bio;$('promoCaptionText').value=text.caption;
  $('promoLinkNote').textContent=url?'Use this permanent profile URL in your social bio: '+url:'Save and publish your artist profile before sharing a live link.';
 }
 for(const id of ['promoCity','promoBooking'])$(id).addEventListener('input',renderPromo);
 for(const [button,field] of [['copyPromoBio','promoBioText'],['copyPromoCaption','promoCaptionText']])$(button).onclick=()=>run($(button),async()=>{const input=$(field);try{await navigator.clipboard.writeText(input.value);status('Copied.')}catch{input.focus();input.select();status('Select and copy the highlighted text.')}});
 let user,profile;
 const sessionKey='ink-studio-session:'+cfg.url,store=v=>{try{if(v)sessionStorage.setItem(sessionKey,v);else sessionStorage.removeItem(sessionKey);window.dispatchEvent(new Event('ink-access-changed'))}catch{}};
 async function enter(token){show('studioLoading');try{api.token(token);user=await api.user();if(!S.isId(user.id))throw Error('Invalid artist session.');profile=await api.own(user.id);store(token);loadProfile();if(!profile){$('displayName').value=cleanPromo($('draftArtistName').value);for(const i of $('styles').querySelectorAll('input'))i.checked=i.value===$('draftArtistStyle').value;$('promoCity').value=cleanPromo($('draftArtistCity').value);$('promoBooking').value=$('draftArtistBooking').value;renderPromo()}if(imageDraftURL){URL.revokeObjectURL(imageDraftURL);imageDraftURL='';$('draftArtistImage').value='';$('draftArtPreview').removeAttribute('src');$('draftArtPreview').hidden=true;$('draftArtPlaceholder').hidden=false}for(const id of draftFields.slice(0,3))$(id).value='';$('draftArtistBooking').selectedIndex=0;renderDraft();show('dashboard');selectTab(location.hash.startsWith('#request-')?'requestPanel':profile?'todayPanel':'profilePanel');await refresh()}catch(e){if($('dashboard').hidden){api.token('');store('');show('authView')}throw e}}
 function loadProfile(){
  const a=profile||{};for(const [id,k,def] of [['handle','handle',''],['displayName','display_name',''],['bio','bio',''],['palette','palette','all'],['coverups','coverup_policy','case'],['minimum','minimum_amount',''],['currency','currency','USD'],['booking','booking_note',''],['prep','prep_aftercare',''],['studioAddress','studio_address',''],['preCare','pre_care_content',''],['afterCare','aftercare_content',''],['studioState','studio_state',''],['consentTerms','consent_terms','']])$(id).value=a[k]??def;
  $('consentReviewed').checked=!!a.consent_reviewed;stateGuide();$('published').checked=!!a.published;for(const i of $('styles').querySelectorAll('input'))i.checked=a.styles?.includes(i.value)||false;
  $('handle').readOnly=!!a.handle;
  $('profileLink').hidden=$('shareProfile').hidden=!a.published;$('profileCopyFallback').hidden=true;$('profileCopyURL').value='';
  $('profileLink').removeAttribute('href');if(a.published){$('profileLink').href='studio.html?profile='+encodeURIComponent(a.handle)}
  $('profilePreviewLink').hidden=!a.handle;if(a.handle)$('profilePreviewLink').href='studio.html?profile='+encodeURIComponent(a.handle)+'&preview=1';renderPromo();
 }
 $('shareProfile').onclick=()=>run($('shareProfile'),async()=>{
  if(!profile?.published)return;
  const url=$('profileLink').href;
  $('profileCopyFallback').hidden=true;
  try{if(navigator.share){await navigator.share({title:profile.display_name,url});status('Profile shared.');return}}catch(e){if(e.name==='AbortError'){status('Ready.');return}}
  try{await navigator.clipboard.writeText(url);status('Profile link copied.');return}catch{}
  $('profileCopyFallback').hidden=false;$('profileCopyURL').value=url;$('profileCopyURL').focus();$('profileCopyURL').select();status('Select and copy your profile link.');
 });
 function safePublic(v){if(/[\u0000-\u001f\u007f]/.test(v))throw Error('Use single-line public preferences.');return v.trim()}
 $('profilePanel').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{
  const prep=safePublic($('prep').value);if(/^[a-z][a-z0-9+.-]*:|^\/\//i.test(prep)){const u=new URL(prep);if(u.protocol!=='https:'||u.username||u.password)throw Error('Use a public HTTPS aftercare URL or plain note.')}
  const a={id:user.id,handle:profile?.handle||$('handle').value.trim(),display_name:safePublic($('displayName').value),bio:$('bio').value.trim(),styles:[...$('styles').querySelectorAll('input:checked')].map(i=>i.value),palette:$('palette').value,coverup_policy:$('coverups').value,minimum_amount:$('minimum').value?Number($('minimum').value):null,currency:$('currency').value,booking_note:safePublic($('booking').value),prep_aftercare:prep,studio_address:$('studioAddress').value.trim()||null,pre_care_content:$('preCare').value.trim()||null,aftercare_content:$('afterCare').value.trim()||null,studio_state:$('studioState').value||null,consent_terms:$('consentTerms').value.trim()||null,consent_reviewed:$('consentReviewed').checked&&!!$('studioState').value&&!!$('consentTerms').value.trim(),published:$('published').checked};
  if(!S.handle(a.handle)||!a.display_name)throw Error('Enter a valid handle and display name.');
  await api.saveProfile(a);profile=await api.own(user.id);loadProfile();status('Profile saved.');await refresh();if($('dashboard').dataset.tab==='profilePanel')await refreshPortfolio();
 })}
 const portfolioStatus=t=>$('portfolioStatus').textContent=t;
 async function refreshPortfolio(){const target=$('ownPortfolio'),owner=user?.id;target.replaceChildren();if(!profile){portfolioStatus('Save your artist profile first.');return}let rows;try{rows=await galleryRows(profile,true)}catch{portfolioStatus('Portfolio service unavailable. Flash and requests still work.');return}if(user?.id!==owner||$('dashboard').hidden)return;portfolioStatus(rows.length?'':'No portfolio photos yet.');
  for(const r of rows){const figure=el('figure'),image=el('img');image.src=r.src;image.alt=r.caption||portfolioKinds[r.kind];const caption=el('figcaption',r.caption||portfolioKinds[r.kind]);const input=el('input');input.value=r.caption;input.maxLength=120;input.setAttribute('aria-label','Caption for '+(r.caption||portfolioKinds[r.kind]));const position=el('input');position.type='number';position.min='0';position.max='1000000';position.value=r.position;position.setAttribute('aria-label','Display order for '+(r.caption||portfolioKinds[r.kind]));const save=btn('Save caption / order',async()=>{const n=Number(position.value);if(!Number.isInteger(n)||n<0||n>1000000)throw Error('Enter a whole-number display order.');await api.editPortfolio(r.id,{caption:safePublic(input.value),position:n});await refreshPortfolio()});const remove=btn('Remove photo',async()=>{if(!confirm('Remove this portfolio photo?'))return;await api.removePortfolioRow(r.id);try{await api.removePortfolioImage(r.image_path)}catch{await refreshPortfolio();portfolioStatus('Photo removed from gallery; storage cleanup could not be confirmed.');return}await refreshPortfolio()});figure.append(image,caption,input,position,save,remove);target.append(figure)}
 }
 $('portfolioForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{if(!profile)throw Error('Save your artist profile first.');const file=$('portfolioImage').files[0],ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file?.type];if(!ext||file.size>5*1024*1024)throw Error('Choose a JPEG, PNG or WebP up to 5 MB.');const caption=safePublic($('portfolioCaption').value),imageURL=URL.createObjectURL(file);try{const image=new Image();image.src=imageURL;await image.decode();if(image.naturalWidth*image.naturalHeight>50000000)throw Error('Image dimensions too large.')}finally{URL.revokeObjectURL(imageURL)}const id=S.uuid(),path=user.id+'/'+S.uuid()+'.'+ext;await api.uploadPortfolio(path,file);try{await api.addPortfolio({id,artist_id:user.id,image_path:path,caption,kind:$('portfolioKind').value})}catch(err){try{await api.removePortfolioImage(path)}catch{}throw err}$('portfolioForm').reset();await refreshPortfolio();status('Portfolio photo uploaded.')})};
 let editing=null;
 function resetFlash(){editing=null;$('flashForm').reset();$('flashImage').required=true;$('saveFlash').textContent='Upload flash';$('cancelFlashEdit').hidden=true;$('flashStatusLabel').hidden=true}
 $('cancelFlashEdit').onclick=resetFlash;
 function editFlash(f){
  editing=f;for(const [id,key] of [['flashTitle','title'],['flashType','availability_type'],['flashSize','suggested_size'],['flashStyle','style'],['flashColor','color_mode'],['fixedWidth','fixed_width'],['fixedHeight','fixed_height'],['flashPlacements','preferred_placements'],['flashPrice','starting_price'],['flashNotes','notes'],['flashStatus','status']])$(id).value=f[key]??'';
  $('fixedStyle').checked=!!f.fixed_style;$('fixedColor').checked=!!f.fixed_color;$('fixedSize').checked=f.fixed_width!=null;
  $('flashImage').value='';$('flashImage').required=false;$('saveFlash').textContent='Save listing';$('cancelFlashEdit').hidden=false;$('flashStatusLabel').hidden=false;$('flashSpecs').open=true;$('flashTitle').focus();$('flashForm').scrollIntoView({block:'start'});
 }
 $('flashForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{
  if(!profile)throw Error('Save your profile first.');
  const fixedSize=$('fixedSize').checked,w=Number($('fixedWidth').value),h=Number($('fixedHeight').value);
  if(fixedSize&&(!(w>0&&w<=150)||!(h>0&&h<=150)))throw Error('Enter both fixed dimensions.');
  if($('fixedStyle').checked&&!$('flashStyle').value||$('fixedColor').checked&&!$('flashColor').value)throw Error('Choose a value for each fixed specification.');
  const file=$('flashImage').files[0],id=editing?.id||S.uuid();let path=editing?.image_path,uploaded=false;
  if(file){const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];if(!ext||file.size>5*1024*1024)throw Error('Choose a JPEG, PNG or WebP up to 5 MB.');
   const object=URL.createObjectURL(file);try{const i=new Image();i.src=object;await i.decode();if(i.naturalWidth*i.naturalHeight>50000000)throw Error('Image dimensions too large.')}finally{URL.revokeObjectURL(object)}
   path=user.id+'/'+S.uuid()+'.'+ext;await api.upload(path,file);uploaded=true;
  }
  if(!path)throw Error('Choose artwork.');
  const specs={title:$('flashTitle').value.trim(),image_path:path,availability_type:$('flashType').value,status:editing?$('flashStatus').value:'available',suggested_size:$('flashSize').value.trim(),style:$('flashStyle').value,notes:$('flashNotes').value.trim(),fixed_style:$('fixedStyle').checked,color_mode:$('flashColor').value,fixed_color:$('fixedColor').checked,fixed_width:fixedSize?w:null,fixed_height:fixedSize?h:null,preferred_placements:$('flashPlacements').value.trim(),starting_price:$('flashPrice').value?Number($('flashPrice').value):null};
  const wasEditing=!!editing;
  try{if(editing||specs.fixed_style||specs.color_mode||fixedSize||specs.preferred_placements||specs.starting_price)await api.saveFlash(id,editing?.revision??(editing?1:null),specs);
   else await api.addFlash({p_id:id,p_title:specs.title,p_image_path:path,p_type:specs.availability_type,p_size:specs.suggested_size,p_style:specs.style,p_notes:specs.notes})}
  catch(e){if(uploaded){try{await api.remove(path)}catch{}}throw e}
  resetFlash();await refresh();status(wasEditing?'Listing saved.':'Flash uploaded.');
 })}
 function first(v){return Array.isArray(v)?v[0]:v}
 function appointmentPanel(r,d,n){
  if(d.status!=='accepted')return;
  const ap=first(r.studio_appointments),panel=el('section',undefined,'panel');panel.append(el('h3','Appointment'));n.append(panel);
  if(!ap){
   const form=el('form'),field=(label,type,value)=>{const l=el('label',label),i=el('input');i.type=type;i.value=value||'';i.required=true;l.append(i);form.append(l);return i};
   const start=field('Date and start time','datetime-local',''),duration=field('Duration (minutes)','number','120'),address=field('Studio address','text',profile.studio_address||'');
   duration.min='1';duration.max='1440';duration.step='1';address.maxLength=500;
   const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;form.append(el('p','Time zone: '+zone+' · device time. Check before confirming.','hint'));
   const verified=el('input');verified.type='checkbox';verified.disabled=!(r.client_email&&r.updates_consented_at);const l=el('label',undefined,'check');l.append(verified,document.createTextNode(verified.disabled?' No email opt-in available; share calendar and care manually.':' I verified this email directly with the client and they agreed to appointment/care messages.'));form.append(l);
   const follow=el('input');follow.type='checkbox';follow.disabled=verified.disabled;const fl=el('label',undefined,'check');fl.append(follow,document.createTextNode(' Optional next-morning aftercare check-in'));form.append(fl);
   const action=el('button','Confirm appointment','primary');action.type='submit';form.append(action);panel.append(form);
   if(!profile.studio_state||!profile.consent_reviewed||!profile.consent_terms)panel.append(el('p','Set studio jurisdiction and save reviewed consent terms in your profile before confirming.','hint'));
   form.onsubmit=e=>{e.preventDefault();run(action,async()=>{const dt=new Date(start.value);if(!Number.isFinite(+dt)||+dt<=Date.now())throw Error('Choose a future appointment time.');await api.confirmAppointment(r.id,dt.toISOString(),Number(duration.value),address.value.trim(),zone,verified.checked,follow.checked);await refresh();status('Appointment confirmed. Calendar file available; email delivery depends on provider setup.')})};
   return;
  }
  panel.append(el('p',ap.status==='confirmed'?'Appointment confirmed':ap.status==='completed'?'Session completed':'Appointment cancelled','state'),el('p',new Date(ap.starts_at).toLocaleString(undefined,{timeZone:ap.time_zone,timeZoneName:'short'})+' · '+ap.duration_minutes+' min'),el('p',ap.address));
  const download=()=>{const blob=new Blob([InkCalendar.calendar(ap)],{type:'text/calendar;charset=utf-8'}),url=URL.createObjectURL(blob),a=link('Calendar file',url);a.download='ink-link-appointment.ics';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)};
  if(ap.status==='confirmed'){panel.append(btn('Download calendar (.ics)',download),link('Open Google Calendar',InkCalendar.google(ap)));
   const share=btn('Share calendar',async()=>{const f=new File([InkCalendar.calendar(ap)],'ink-link-appointment.ics',{type:'text/calendar'});if(navigator.canShare?.({files:[f]}))await navigator.share({files:[f]});else download()});panel.append(share);
   const care=el('details');care.append(el('summary','Care packet'),el('p','Pre-care: '+(ap.prep||'Ask artist for preparation instructions.')),el('p','Aftercare: '+(ap.aftercare||'Ask artist for written and verbal instructions.')));panel.append(care);
  }
  const mail=ap.studio_mail_queue||[];if(mail.length)panel.append(el('p','Email queue: '+mail.map(x=>x.kind+' · '+x.state).join(' | '),'hint'));else panel.append(el('p','No automated emails queued.','hint'));
  const c=first(ap.studio_consents);
  if(c){panel.append(el('p','Consent signed · '+new Date(c.signed_at).toLocaleString(),'state'));const rec=el('details');rec.append(el('summary','Private signed record'),el('p','Signed by '+c.signer_name),el('p',c.needs_review?'Private health/skin discussion requested':'Client reports no concerns'),el('pre',JSON.stringify(c.snapshot,null,2)));panel.append(rec);
   if(c.artist_checked_at)panel.append(el('p','Artist ID and consent review recorded.'));
   else if(ap.status==='confirmed')panel.append(btn('Verify ID & consent review',async()=>{if(!confirm('Confirm you checked government ID, discussed health concerns, reviewed the signed terms, and completed applicable required records.'))return;await api.checkConsent(ap.id);await refresh()}));
  }else if(ap.status==='confirmed'){
   if(!ap.terms_reviewed)panel.append(el('p','Arrival link unavailable: this appointment lacks studio-reviewed terms. Use your existing compliant process; do not rely on this form.','hint'));
   else panel.append(btn('Create private arrival link',async()=>{const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');await api.arrivalLink(ap.id,token);const u=new URL('arrival.html',location.href);u.hash='arrival='+token;const result=el('div');result.append(link('Open arrival form',u.href),btn('Copy private link',async()=>{await navigator.clipboard.writeText(u.href);status('Private arrival link copied. Expires within two hours.')}),el('p','Only send to the intended client; creating another link invalidates the old one.','hint'));panel.append(result)}));
  }
  if(ap.status==='confirmed'){if(c?.artist_checked_at)panel.append(btn('Mark session completed',async()=>{if(!confirm('Mark this session completed?'))return;await api.finishAppointment(ap.id,'completed');await refresh();status('Session completed. Aftercare queued only if email consent and verification exist.')}));
   panel.append(btn('Cancel appointment',async()=>{if(!confirm('Cancel this appointment? Notify the client and remove any manually imported calendars.'))return;await api.finishAppointment(ap.id,'cancelled');await refresh();status('Appointment cancelled. Notify client directly.')}));
  }
 }
 function requestCard(r,ownedFlash){
  const d=Array.isArray(r.studio_decisions)?r.studio_decisions[0]:r.studio_decisions||{},n=el('article',undefined,'request');n.id='request-'+r.id;
  n.append(el('p',(d.status==='accepted'?'Design accepted · appointment '+(d.appointment_status||'unscheduled'):d.status==='discussing'?'Discussing':d.status==='declined'?'Declined':'Pending review')+' · '+new Date(r.created_at).toLocaleString(),'state'),el('h3',r.flash_id?'Flash request':'Custom request'));
  if(r.flash_id){
   // Resolve the authoritative linked ID against owner-scoped inventory, never load an image path supplied by the client.
   const listing=ownedFlash.find(f=>f.id===r.flash_id&&f.artist_id===user.id),snapshot=r.brief_payload?.flash;
   if(listing){const linked=el('div',undefined,'request-flash');const photo=img(listing),caption=el('div');photo.alt='Selected flash: '+listing.title;caption.append(el('strong',listing.title),el('p',snapshot?.revision!=null&&Number(snapshot.revision)!==Number(listing.revision??1)?'Current listing changed since this request. Check the original attachment.':'Linked flash design','hint'));linked.append(photo,caption);n.append(linked)}
   else n.append(el('p','Linked flash listing unavailable. Review the captured brief and any original attachment.','hint'));
  }
  n.append(el('p','Contact: '+r.contact_info),el('pre',r.brief_payload.message||'Brief unavailable'));
  if(r.client_email)n.append(el('p','Appointment email: '+r.client_email+(r.updates_consented_at?' · updates allowed':' · no update consent')));
  const details=el('details'),summary=el('summary','Structured request');details.append(summary,el('pre',JSON.stringify(r.brief_payload,null,2)));n.append(details);
  const attachments=el('div');n.append(btn('View private attachments',async()=>{attachments.replaceChildren();const files=await api.attachments(r.id);for(const f of files){if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(f.type))continue;const raw=Uint8Array.from(atob(f.data),x=>x.charCodeAt(0));const url=URL.createObjectURL(new Blob([raw],{type:f.type}));const a=link('Download '+f.role+' · '+f.name,url);a.download=f.name;attachments.append(a);if(['image/jpeg','image/png','image/webp'].includes(f.type)){const i=el('img');i.src=url;i.alt=f.role+' photo';attachments.append(i)}setTimeout(()=>URL.revokeObjectURL(url),300000)}if(!files.length)attachments.append(el('p','No attachments.'));status('Private attachments loaded.')}),attachments);
  if(d.artist_note)n.append(el('p','Artist note: '+d.artist_note));
  appointmentPanel(r,d,n);
  if(d.status!=='declined'&&!['confirmed','completed'].includes(d.appointment_status)){const note=el('textarea');note.setAttribute('aria-label','Artist decision note');note.maxLength=1000;note.value=d.artist_note||'';const actions=el('div',undefined,'actions');for(const [label,state] of (d.status==='accepted'?[['Release','declined']]:[['Accept','accepted'],['Discuss','discussing'],['Decline','declined']]))actions.append(btn(label,async()=>{await api.decide(r.id,state,note.value);await refresh();status('Decision saved. The private client pass is updated; opted-in alerts may follow.')}));n.append(note,actions)}
  return n;
 }
 async function refresh(){if(!profile)return;await api.refresh();const [fs,rs]=await Promise.all([api.flashes(user.id,true),api.requests(user.id)]);$('ownFlash').replaceChildren(...fs.map(f=>tile(f,profile,false)));$('requests').replaceChildren(...rs.map(r=>requestCard(r,fs)));renderToday(rs,fs);const target=location.hash.match(/^#request-[0-9a-f-]{36}$/)?.[0];if(target){selectTab('requestPanel');document.getElementById(target.slice(1))?.scrollIntoView({block:'start'})}if(!fs.length)$('ownFlash').append(el('p','Your flash designs will appear here.','hint'));if(!rs.length)$('requests').append(el('p','No incoming requests.','hint'))}
 function renderToday(rs,fs){
  const list=$('todayItems');if(!list)return;
  const pending=rs.filter(r=>['pending','discussing'].includes(first(r.studio_decisions)?.status));
  const upcoming=rs.filter(r=>{const a=first(r.studio_appointments);return a?.status==='confirmed'&&new Date(a.starts_at).toLocaleDateString(undefined,{timeZone:a.time_zone})===new Date().toLocaleDateString(undefined,{timeZone:a.time_zone})});
  list.replaceChildren();
  const summary=el('p',pending.length+' awaiting review · '+upcoming.length+' sessions today','hint');list.append(summary);
  if(pending.length){
   const queue=el('section',undefined,'today-queue');queue.append(el('h3','Awaiting review'));
   for(const r of pending.slice(0,6)){
    const d=first(r.studio_decisions),f=fs.find(f=>f.id===r.flash_id&&f.artist_id===user.id);
    const a=link('','#request-'+r.id,'today-request'),title=el('div',undefined,'today-title');
    if(f){const photo=img(f);photo.alt='';a.append(photo)}
    title.append(el('strong',f?.title||(r.flash_id?'Flash request':'Custom tattoo')),el('small',new Date(r.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})));
    a.append(title,el('span',d?.status==='discussing'?'Discussing':'Requested','today-stamp'));queue.append(a);
   }list.append(queue);
  }
  if(upcoming.length){const sessions=el('section',undefined,'today-queue');sessions.append(el('h3','Sessions today'));
   for(const r of upcoming){const a=first(r.studio_appointments);sessions.append(link(new Date(a.starts_at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit',timeZone:a.time_zone})+' · '+(r.client_name||'Appointment')+(first(a.studio_consents)?' · arrival form complete':''),'#request-'+r.id));}
   list.append(sessions);
  }
  if(fs.length){const gallery=el('section',undefined,'today-flash');gallery.append(el('h3','Your flash'));const grid=el('div',undefined,'today-art-grid');for(const f of fs.filter(f=>f.status!=='archived').slice(0,6)){const a=btn('',()=>openDetail(f,profile,false));a.className='today-art';a.setAttribute('aria-label','View studio flash: '+f.title);a.append(img(f));grid.append(a)}if(grid.children.length){gallery.append(grid);list.append(gallery)}}
  const push=$('artistPush');
  if(push&&!push.children.length&&window.INK_STUDIO_CONFIG?.vapidPublicKey&&window.InkPush?.supported())push.append(btn('Enable lock-screen alerts',async()=>{await InkPush.subscribe(api,null,window.INK_STUDIO_CONFIG.vapidPublicKey);status('Alerts enabled on this device.')}),btn('Turn off alerts',async()=>{await InkPush.unsubscribe(api,null);status('Alerts disabled.')}));
 }
 let nav=$('dashboard').querySelector('.studio-nav');
 function selectTab(id){
  if(!['todayPanel','requestPanel','flashPanel','profilePanel'].includes(id))return;
  $('dashboard').dataset.tab=id;$('portfolioPanel').hidden=$('promoPanel').hidden=id!=='profilePanel';if(id==='profilePanel')refreshPortfolio();
  for(const x of nav?.querySelectorAll('a')||[]){if(x.hash==='#'+id)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')}
 }
 if(nav)nav.addEventListener('click',e=>{const a=e.target.closest('a');if(!a)return;e.preventDefault();selectTab(a.hash.slice(1));if(location.hash)history.replaceState(null,'',location.pathname+location.search);if(matchMedia('(max-width:650px)').matches)window.scrollTo(0,0);else $(a.hash.slice(1))?.scrollIntoView({block:'start'})});
 $('todayItems').addEventListener('click',e=>{const a=e.target.closest('a');if(!a?.hash.startsWith('#request-'))return;e.preventDefault();selectTab('requestPanel');document.getElementById(a.hash.slice(1))?.scrollIntoView({block:'start'})});
 $('refresh').onclick=()=>run($('refresh'),refresh);
 $('signout').onclick=()=>run($('signout'),async()=>{try{if(window.InkPush?.supported())try{await InkPush.unsubscribe(api,null)}catch{}await api.logout()}finally{api.token('');store('');user=profile=null;$('promoCity').value='';$('promoBooking').selectedIndex=0;renderPromo();$('requests').replaceChildren();$('ownFlash').replaceChildren();$('todayItems').replaceChildren();show('authView');status('Signed out.')}})
 $('authForm').onsubmit=e=>{e.preventDefault();run(e.submitter,async()=>{const r=await api.signIn($('email').value,$('password').value);$('password').value='';await enter(r.access_token)})}
 $('register').onclick=()=>{if(!$('authForm').reportValidity())return;run($('register'),async()=>{const redirect=new URL('studio.html',location.href).href;const r=await api.signUp($('email').value,$('password').value,redirect);$('password').value='';if(r.access_token)await enter(r.access_token);else status('Check your email to confirm your account, then sign in.')})}
 const hash=new URLSearchParams(location.hash.slice(1)),callback=hash.get('access_token');if(callback)history.replaceState(null,'',location.pathname+location.search);
 try{const token=callback||sessionStorage.getItem(sessionKey);if(token)await enter(token);else show('authView')}catch(e){api.token('');store('');show('authView');status('Could not resume session. Sign in again.')}
})();
