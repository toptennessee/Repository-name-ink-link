const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium,webkit,devices}=require('playwright');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64');
const aid='00000000-0000-4000-8000-000000000001',fid='00000000-0000-4000-8000-000000000011',rid='00000000-0000-4000-8000-000000000021';
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.split('/').pop()||'index.html';if(!['index.html','studio.html','studio.css','studio.js','studio-api.js','studio-config.js','studio-bridge.js','studio-calendar.js','arrival.html','arrival.js'].includes(name)){res.statusCode=404;return res.end()}res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html; charset=utf-8');res.end(fs.readFileSync(path.join(__dirname,name)))});
async function exercise(engine,opts,url){
 const browser=await engine.launch({headless:true}),ctx=await browser.newContext(opts),page=await ctx.newPage();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'',key:''}"}));
 await page.goto(url+'studio.html');await page.locator('#unconfigured').waitFor({state:'visible'});await page.getByRole('link',{name:'Open tattoo planner'}).click();await page.locator('#idea').waitFor();
 await page.goto(url+'index.html?studio_profile=sample.artist&artist=Example%20Studio');await page.getByText('Studio is not connected.',{exact:false}).waitFor();await page.locator('#idea').fill('Fallback works');for(let i=0;i<3;i++)await page.locator('#forward').click();assert(await page.locator('#copy').isVisible());
 let profile=null,flash=[],requests=[],files=[],upload=false,arrivalToken=null;
 await ctx.unroute('**/studio-config.js');
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'https://mock.example',key:'sb_publishable_synthetic'}"}));
 await ctx.route('https://mock.example/**',async route=>{
  const req=route.request(),u=new URL(req.url()),method=req.method(),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,DELETE,OPTIONS'};
  const respond=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(u.pathname.includes('/storage/v1/object/public/'))return route.fulfill({status:200,headers,contentType:'image/png',body:png});
  if(u.pathname==='/auth/v1/token')return respond({access_token:'test-token'});
  if(u.pathname==='/auth/v1/signup')return respond({user:{id:aid}});
  if(u.pathname==='/auth/v1/user')return respond({id:aid,email:'artist@example.test'});
  if(u.pathname==='/auth/v1/logout')return respond({});
  if(u.pathname==='/rest/v1/studio_artists'){if(method==='POST'){profile=req.postDataJSON();return respond(null)}return respond(profile?[profile]:[])}
  if(u.pathname==='/rest/v1/studio_flash')return respond(flash);
  if(u.pathname==='/rest/v1/studio_requests')return respond(requests);
  if(u.pathname==='/rest/v1/studio_attachments')return respond([{files}]);
  if(u.pathname.startsWith('/storage/v1/object/studio-flash/')){upload=true;return respond({Key:'image'})}
  const p=req.postDataJSON()||{};
  switch(u.pathname.split('/').pop()){
   case 'studio_refresh':return respond(null);
   case 'studio_add_flash':assert(upload);flash.push({id:p.p_id,artist_id:aid,title:p.p_title,image_path:p.p_image_path,availability_type:p.p_type,status:'available',suggested_size:p.p_size,style:p.p_style,notes:p.p_notes});return respond(p.p_id);
   case 'studio_save_flash':{const f=flash.find(x=>x.id===p.p_id);assert(f);Object.assign(f,p.p_specs,{revision:(f.revision||1)+1});return respond(f.id)}
   case 'studio_submit':assert.equal(p.p_artist,aid);assert.equal(p.p_flash,flash[0].id);assert.match(p.p_brief.message,/Moth/);assert.match(p.p_brief.structured.idea,/Moth/);assert(p.p_files.length>=1);files=p.p_files;requests.push({id:rid,flash_id:p.p_flash,artist_id:aid,created_at:new Date().toISOString(),contact_info:p.p_contact,brief_payload:p.p_brief,studio_decisions:{status:'pending',artist_note:''}});flash[0].status='requested';flash[0].hold_until=new Date(Date.now()+86400000).toISOString();return respond(rid);
   case 'studio_decide':requests[0].studio_decisions.status=p.p_status;flash[0].status=p.p_status==='accepted'?'reserved':'available';return respond(null);
   case 'studio_confirm_appointment':{const r=requests[0];r.studio_decisions.appointment_status='confirmed';r.studio_appointments={id:rid,status:'confirmed',starts_at:p.p_start,confirmed_at:new Date().toISOString(),time_zone:p.p_zone,duration_minutes:p.p_duration,address:p.p_address,artist_name:profile.display_name,terms_reviewed:true,prep:'Test prep',aftercare:'Test care',studio_consents:[],studio_mail_queue:[]};return respond(rid)}
   case 'studio_arrival_link':arrivalToken=p.p_token;return respond(null);
   case 'studio_arrival_preview':assert.equal(p.p_token,arrivalToken);return respond({artist:profile.display_name,state:'TX',starts_at:requests[0].studio_appointments.starts_at,time_zone:requests[0].studio_appointments.time_zone,placement:'Arm',design:'Moth',name:'Synthetic Client',terms:'Synthetic reviewed terms',aftercare:'Test care',version:'arrival-v1',clauses:Object.fromEntries(['adult','sober','risks','care','voluntary','disclose','terms'].map(k=>[k,'Test '+k]))});
   case 'studio_arrival_sign':assert.equal(p.p_token,arrivalToken);assert(Object.values(p.p_checks).every(Boolean));requests[0].studio_appointments.studio_consents=[{signed_at:new Date().toISOString(),signer_name:p.p_name,needs_review:p.p_review,snapshot:{terms:'Synthetic reviewed terms'}}];arrivalToken=null;return respond(rid);
   case 'studio_check_consent':requests[0].studio_appointments.studio_consents[0].artist_checked_at=new Date().toISOString();return respond(null);
   case 'studio_finish_appointment':requests[0].studio_appointments.status=p.p_status;requests[0].studio_decisions.appointment_status=p.p_status;return respond(null);
   case 'studio_set_flash':flash.find(f=>f.id===p.p_flash).status=p.p_status;return respond(null);
   default:return respond({message:'Unexpected '+u.pathname},400);
  }
 });
 await page.goto(url+'studio.html');await page.locator('#email').fill('artist@example.test');await page.locator('#password').fill('synthetic-password');await page.locator('#register').click();await page.getByText('Check your email',{exact:false}).waitFor();await page.locator('#password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('#dashboard').waitFor();
 await page.locator('#handle').fill('sample.artist');await page.locator('#displayName').fill('Example Studio');await page.locator('#published').check();await page.locator('#profilePanel details').first().evaluate(e=>e.open=true);await page.locator('#studioAddress').fill('Synthetic studio address');await page.locator('#studioState').selectOption('TX');await page.locator('#consentTerms').fill('Synthetic reviewed terms');await page.locator('#consentReviewed').check();await page.getByRole('button',{name:'Save profile'}).click();await page.locator('#profileLink').waitFor();
 await page.locator('#flashTitle').fill('Moth flash');await page.locator('#flashSize').fill('3 × 5 in');await page.locator('#flashImage').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:png});await page.getByRole('button',{name:'Upload flash'}).click();await page.locator('#ownFlash .tile').waitFor();
 // Artwork-first gallery: no visible metadata outside the badge, details/controls on tap.
 const ownTile=page.locator('#ownFlash .tile').first();
 assert.equal(await ownTile.locator('img').count(),1);
 assert.match(await ownTile.locator('.tile-badge').innerText(),/Available\s+Exclusive/);
 assert.equal(await page.locator('#ownFlash').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);
 assert.equal(await ownTile.evaluate(e=>getComputedStyle(e).aspectRatio),'4 / 5');
 assert.equal(await ownTile.locator('img').evaluate(e=>getComputedStyle(e).objectFit),'contain');
 await ownTile.click();await page.locator('#flashDetail').waitFor();
 assert(await page.getByRole('heading',{name:'Moth flash'}).isVisible());
 assert(await page.getByText('Suggested size: 3 × 5 in').isVisible());
 await page.getByRole('button',{name:'Edit listing'}).click();await page.locator('#flashNotes').fill('Edited without replacing artwork');await page.getByRole('button',{name:'Save listing'}).click();await page.getByText('Listing saved.').waitFor();assert.equal(flash[0].notes,'Edited without replacing artwork');await ownTile.click();await page.getByRole('button',{name:'Archive',exact:true}).click();
 await page.locator('#flashDetail').waitFor({state:'hidden'});
 await page.locator('#ownFlash .tile-badge[data-state=archived]').waitFor();
 await ownTile.click();await page.getByRole('button',{name:'Make available',exact:true}).click();
 await page.locator('#ownFlash .tile-badge[data-state=available]').waitFor();
 await ownTile.click();await page.getByRole('button',{name:'Close flash details'}).click();
 assert.equal(await page.locator('#flashDetail').isVisible(),false);
 if(engine.name()==='chromium'){await page.setViewportSize({width:1000,height:844});assert.equal(await page.locator('#ownFlash').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);await page.setViewportSize({width:390,height:844})}
 await page.locator('#flashTitle').fill('Repeatable star');await page.locator('#flashType').selectOption('repeatable');await page.locator('#flashImage').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:png});await page.getByRole('button',{name:'Upload flash'}).click();await page.getByRole('button',{name:'Repeatable star · Available · Repeatable'}).waitFor();
 assert.equal(await page.locator('#ownFlash .tile').count(),2);await page.getByRole('button',{name:'Repeatable star · Available · Repeatable'}).click();await page.getByRole('button',{name:'Edit listing'}).click();await page.locator('#flashStyle').selectOption('blackwork');await page.locator('#fixedStyle').check();await page.locator('#flashColor').selectOption('blackwork');await page.locator('#fixedColor').check();await page.locator('#fixedSize').check();await page.locator('#fixedWidth').fill('3');await page.locator('#fixedHeight').fill('5');await page.getByRole('button',{name:'Save listing'}).click();await page.getByText('Listing saved.').waitFor();
 const publicPage=await ctx.newPage();publicPage.on('pageerror',e=>errors.push(e.message));await publicPage.goto(url+'studio.html?profile=sample.artist');await publicPage.getByRole('button',{name:'Moth flash · Available · Exclusive'}).waitFor();assert.equal(await publicPage.locator('#publicFlash .tile').count(),2);
 assert.equal(await publicPage.locator('#publicFlash').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);
 assert.equal(await publicPage.getByRole('link',{name:'Request this flash'}).count(),0);
 await publicPage.getByRole('button',{name:/Moth flash ·/}).click();await publicPage.getByRole('heading',{name:'Moth flash'}).waitFor();await publicPage.getByRole('link',{name:'Request this flash'}).click();await publicPage.getByText('Flash reference attached',{exact:true}).waitFor({timeout:15000});await publicPage.locator('#formSteps button').nth(1).waitFor();
 await publicPage.waitForFunction(()=>document.querySelector('#formSteps button:nth-child(2)').getAttribute('aria-current')==='step');
 assert.equal(await publicPage.locator('#idea').inputValue(),'Selected artist flash: Moth flash');
 assert.equal(await publicPage.locator('#designSource').inputValue(),'flash');
 assert.equal(await publicPage.locator('#widthIn').inputValue(),'');
 // Back remains available for optional notes, while the linked flash identity is preserved.
 await publicPage.locator('#formSteps button').first().click();
 await publicPage.locator('#idea').fill('Selected artist flash: Moth flash; Moth with botanical details');
 await publicPage.locator('#saveLocalDraft').click();await publicPage.getByText('Draft saved on this device',{exact:false}).waitFor();
 await publicPage.reload();await publicPage.getByText('A draft is saved on this device.',{exact:false}).waitFor();
 await publicPage.locator('#studioBridgeBanner strong').waitFor();
 assert.equal(await publicPage.locator('#idea').inputValue(),'');
 await publicPage.locator('#resumeLocalDraft').click();await publicPage.getByText('Draft restored.',{exact:false}).waitFor();
 assert.equal(await publicPage.locator('#idea').inputValue(),'Selected artist flash: Moth flash; Moth with botanical details');
 for(let i=0;i<3;i++)await publicPage.locator('#forward').click();await publicPage.locator('#studioSubmitPanel input').first().fill('client@example.test');await publicPage.locator('#studioShareConsent').check();await publicPage.getByRole('button',{name:'Submit request'}).click();await publicPage.getByText('Request received.',{exact:false}).waitFor();await publicPage.evaluate(async()=>{await draftTransaction('remove',null,storedDraftId)});await publicPage.goto(url+'studio.html?profile=sample.artist');await publicPage.locator('#publicFlash .tile-badge[data-state=requested]').waitFor();await publicPage.getByRole('button',{name:/Moth flash ·/}).click();assert(await publicPage.getByText('This design is currently on hold.').isVisible());assert.equal(await publicPage.getByRole('link',{name:'Request this flash'}).count(),0);await publicPage.getByRole('button',{name:'Close flash details'}).click();
 await page.locator('#refresh').click();await page.getByText('Contact: client@example.test').waitFor();await page.getByRole('button',{name:'View private attachments'}).click();await page.getByText('Download original',{exact:false}).waitFor();await page.getByRole('button',{name:'Accept',exact:true}).click();await page.locator('#requests .state').filter({hasText:'accepted'}).waitFor();assert.equal(flash[0].status,'reserved');
 const future=new Date(Date.now()+3600000);future.setMinutes(future.getMinutes()-future.getTimezoneOffset());await page.locator('#requests input[type=datetime-local]').fill(future.toISOString().slice(0,16));await page.getByRole('button',{name:'Confirm appointment'}).click();await page.getByText('Appointment confirmed',{exact:true}).waitFor();assert(await page.getByRole('button',{name:'Download calendar (.ics)'}).isVisible());
 await page.getByRole('button',{name:'Create private arrival link'}).click();const arrivalURL=await page.getByRole('link',{name:'Open arrival form'}).getAttribute('href');const arrival=await ctx.newPage();arrival.on('pageerror',e=>errors.push(e.message));await arrival.goto(arrivalURL);await arrival.locator('#arrivalForm').waitFor();assert.equal(await arrival.locator('#arrivalName').inputValue(),'Synthetic Client');assert.equal(new URL(arrival.url()).hash,'');for(const input of await arrival.locator('#arrivalChecks input').all())await input.check();await arrival.locator('#needsReview').selectOption('yes');await arrival.getByRole('button',{name:'Sign arrival form'}).click();await arrival.getByText('Arrival form signed.',{exact:false}).waitFor();await page.locator('#refresh').click();await page.getByText('Consent signed',{exact:false}).waitFor();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Verify ID & consent review'}).click();await page.getByText('Artist ID and consent review recorded.').waitFor();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Mark session completed'}).click();await page.getByText('Session completed',{exact:true}).waitFor();

 await publicPage.goto(url+'studio.html?profile=sample.artist');await publicPage.locator('#publicFlash .tile-badge[data-state=reserved]').waitFor();await publicPage.getByRole('button',{name:/Moth flash ·/}).click();await publicPage.getByText('This design is not available for requests.').waitFor();assert.equal(await publicPage.getByRole('link',{name:'Request this flash'}).count(),0);await publicPage.getByRole('button',{name:'Close flash details'}).click();assert(await publicPage.getByRole('link',{name:'Plan a custom tattoo'}).isVisible());await publicPage.locator('#flashFilter').selectOption('reserved');assert.equal(await publicPage.locator('#publicFlash .tile').count(),1);await publicPage.locator('#flashFilter').selectOption('available');await publicPage.getByRole('button',{name:'Repeatable star · Available · Repeatable'}).click();assert(await publicPage.getByRole('link',{name:'Request this flash'}).isVisible());await publicPage.getByRole('button',{name:'Close flash details'}).click();assert.equal(await publicPage.evaluate(()=>document.documentElement.scrollWidth),await publicPage.evaluate(()=>innerWidth));await publicPage.getByRole('button',{name:'Repeatable star · Available · Repeatable'}).click();await publicPage.getByRole('link',{name:'Request this flash'}).click();await publicPage.waitForFunction(()=>document.querySelector('#formSteps button:nth-child(2)').getAttribute('aria-current')==='step');await publicPage.locator('#forward').click();assert.equal(await publicPage.locator('#style').inputValue(),'blackwork');assert.equal(await publicPage.locator('#colorMode').inputValue(),'blackwork');assert.equal(await publicPage.locator('#widthIn').inputValue(),'3');assert.equal(await publicPage.locator('#style').isVisible(),false);await publicPage.locator('#forward').click();assert(!((await publicPage.locator('#packetText').innerText()).includes('Blackwork / Blackwork')));assert.deepEqual(errors,[]);
 console.log(engine.name()+': disconnected fallback, artist registration/sign-in, profile, upload, public flash, exact intake attachment + submission, private mailbox and acceptance passed (mock API)');
 }finally{await browser.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';try{await exercise(chromium,{viewport:{width:390,height:844},isMobile:true,hasTouch:true},url);await exercise(webkit,devices['iPhone 13'],url)}finally{server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
