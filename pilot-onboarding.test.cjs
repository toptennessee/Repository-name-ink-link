const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{webkit,devices}=require('playwright'),packets=require('./pilot-packets.cjs');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAQklEQVR4nGPQ0NAwMDCwsLBwcHDw8PAICAiIiIhISEjIyMgoKCioqKhoaGjo6OiYMGHCjBkzFixYwDCqYVTD8NUAAIObLBDDNKseAAAAAElFTkSuQmCC','base64');
const accounts=packets.map(p=>({id:crypto.randomUUID(),email:p.routing.email,packet:p,profile:null,flash:[],portfolio:[],requests:[]}));
const server=http.createServer((req,res)=>{const name=new URL(req.url,'http://localhost').pathname.slice(1);if(!/^[a-z0-9-]+\.(html|js|css|png|webmanifest)$/.test(name)||!fs.existsSync(path.join(__dirname,name))){res.statusCode=404;return res.end()}res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':name.endsWith('.png')?'image/png':'text/html; charset=utf-8');res.end(fs.readFileSync(path.join(__dirname,name)))});
async function mock(ctx){
 await ctx.route('**/studio-config.js',r=>r.fulfill({contentType:'text/javascript',body:"window.INK_STUDIO_CONFIG={url:'https://mock.example',key:'sb_publishable_synthetic'}"}));
 await ctx.route('https://mock.example/**',async r=>{
  const q=r.request(),u=new URL(q.url()),m=q.method(),headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,PATCH,DELETE,OPTIONS'};
  const send=(data,status=200)=>r.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
  if(m==='OPTIONS')return r.fulfill({status:204,headers});
  const owner=accounts.find(a=>q.headers().authorization==='Bearer '+a.id);
  const byId=id=>accounts.find(a=>a.id===id);
  const filter=k=>u.searchParams.get(k)?.slice(3);
  if(u.pathname.startsWith('/storage/v1/object/sign/studio-portfolio/')){
   if(m==='GET')return r.fulfill({status:200,headers,contentType:'image/png',body:png});
   const path=u.pathname.split('/studio-portfolio/')[1],a=byId(path.split('/')[0]);if(!a||!a.portfolio.some(x=>x.image_path===path)||!(a===owner||a.profile?.published))return send({message:'Denied'},403);return send({signedURL:'/object/sign/studio-portfolio/'+path+'?token=synthetic'})
  }
  if(u.pathname.startsWith('/storage/v1/object/studio-portfolio/')){assert(u.pathname.includes(owner.id));return send({Key:'image'})}
  if(u.pathname==='/storage/v1/object/studio-portfolio')return send(null);
  if(u.pathname==='/rest/v1/studio_portfolio'){
   if(m==='POST'){const row=q.postDataJSON();assert.equal(row.artist_id,owner.id);owner.portfolio.push({...row,position:row.position||0,created_at:new Date().toISOString()});return send(null)}
   if(m==='PATCH'){const row=owner.portfolio.find(x=>x.id===filter('id'));assert(row);Object.assign(row,q.postDataJSON());return send(null)}
   if(m==='DELETE'){owner.portfolio=owner.portfolio.filter(x=>x.id!==filter('id'));return send(null)}
   const a=byId(filter('artist_id'));return send(a&&(a===owner||a.profile?.published)?a.portfolio:[]);
  }
  if(u.pathname.includes('/storage/v1/object/public/'))return r.fulfill({status:200,headers,contentType:'image/png',body:png});
  if(u.pathname==='/auth/v1/signup')return send({user:{id:accounts.find(a=>a.email===q.postDataJSON().email).id}});
  if(u.pathname==='/auth/v1/token')return send({access_token:accounts.find(a=>a.email===q.postDataJSON().email).id});
  if(u.pathname==='/auth/v1/user')return send({id:owner.id,email:owner.email});
  if(u.pathname==='/auth/v1/logout')return send({});
  if(u.pathname==='/rest/v1/studio_artists'){
   if(m==='POST'){assert.equal(q.postDataJSON().id,owner.id);owner.profile=q.postDataJSON();return send(null)}
   if(filter('id'))return send(owner?.id===filter('id')&&owner.profile?[owner.profile]:[]);
   const a=accounts.find(a=>a.profile?.handle===filter('handle')&&a.profile.published);if(!a)return send([]);
   const {id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,prep_aftercare,published}=a.profile;return send([{id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,prep_aftercare,published}]);
  }
  if(u.pathname==='/rest/v1/studio_flash'){const a=byId(filter('artist_id'));return send(a&&(a===owner||a.profile?.published)?a.flash:[])}
  if(u.pathname==='/rest/v1/studio_requests')return send(owner?.id===filter('artist_id')?owner.requests:[]);
  if(u.pathname.startsWith('/storage/v1/object/studio-flash/')){assert(u.pathname.includes(owner.id));return send({Key:'image'})}
  const p=q.postDataJSON()||{};
  switch(u.pathname.split('/').pop()){
   case 'studio_refresh':return send(null);
   case 'studio_set_flash':{const f=owner.flash.find(f=>f.id===p.p_flash);f.status=p.p_status;return send(null)}
   case 'studio_pass_view':{const h=crypto.createHash('sha256').update(p.p_token).digest('hex');for(const a of accounts){const request=a.requests.find(r=>r.brief_payload._pass_hash===h);if(request)return send({artist:a.profile.display_name,decision:request.studio_decisions.status,appointment:null})}return send({message:'Pass unavailable'},400)}
   case 'studio_decide':{const r=owner.requests.find(r=>r.id===p.p_request);assert(r);r.studio_decisions.status=p.p_status;return send(null)}
   case 'studio_save_flash':{assert(owner);assert(p.p_specs.image_path.startsWith(owner.id+'/'));const f=owner.flash.find(x=>x.id===p.p_id);if(f)Object.assign(f,p.p_specs,{revision:f.revision+1});else owner.flash.push({id:p.p_id,artist_id:owner.id,revision:1,...p.p_specs});return send(p.p_id)}
   case 'studio_submit':{const a=byId(p.p_artist);assert(a?.profile.published);const f=a.flash.find(f=>f.id===p.p_flash);if(p.p_flash&&!f)return send({message:'Wrong artist'},400);if(f?.status!=='available'&&f)return send({message:'Flash is no longer available'},400);if(f?.availability_type==='exclusive'){f.status='requested';f.hold_until=new Date(Date.now()+86400000).toISOString()}const id=crypto.randomUUID();a.requests.push({id,flash_id:p.p_flash,artist_id:a.id,created_at:new Date().toISOString(),contact_info:p.p_contact,brief_payload:p.p_brief,studio_decisions:{status:'pending',artist_note:''}});return send(id)}
   default:return send({message:'Unexpected '+u.pathname},400);
  }
 });
 // No network calls may escape the local test or fake API.
 await ctx.route('**/*',r=>{const u=new URL(r.request().url());return /^(127\.0\.0\.1|mock\.example)$/.test(u.hostname)||['blob:','data:'].includes(u.protocol)?r.fallback():r.abort()});
}
async function run(browser,base,a){
 const ctx=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});await mock(ctx);
 const page=await ctx.newPage();page.setDefaultTimeout(12000);page.on('pageerror',e=>console.error('PILOT_PAGE_ERROR',e.message));page.on('requestfailed',r=>console.error('PILOT_REQUEST_FAILED',r.url(),r.failure()));const P=a.packet,started=Date.now(),segments={};let last=started,actions=0;
 const phase=k=>{segments[k]=Date.now()-last;last=Date.now()};
 const fill=async(id,v)=>{actions++;await page.locator('#'+id).fill(String(v))},select=async(id,v)=>{actions++;await page.locator('#'+id).selectOption(v)},click=async(loc)=>{actions++;await loc.click()};
 try{
 await page.goto(base+'studio.html');await fill('email',P.routing.email);await fill('password','synthetic-password');await click(page.locator('#register'));await page.getByText('Check your email',{exact:false}).waitFor();await fill('password','synthetic-password');await click(page.getByRole('button',{name:'Sign in',exact:true}));await page.locator('#dashboard').waitFor();phase('accountMock');
 await fill('handle',P.identity.handle);await fill('displayName',P.identity.name);await fill('bio',P.bioStyles.bio);for(const s of P.bioStyles.styles){actions++;await page.locator('#styles input[value='+s+']').check()}
 await select('palette',P.bioStyles.palette);await select('coverups',P.boundaries.coverups);await fill('minimum',P.boundaries.minimum);await select('currency',P.boundaries.currency);await fill('booking',P.boundaries.booking);await fill('prep',P.boundaries.prep);
 await click(page.getByRole('button',{name:'Save profile'}));await page.locator('#profilePreviewLink').waitFor();assert.equal(a.profile.published,false);assert.equal(a.profile.display_name,P.identity.name);phase('profile');
 await page.locator('#portfolioImage').setInputFiles({name:'synthetic-healed.png',mimeType:'image/png',buffer:png});await page.locator('#portfolioCaption').fill(P.identity.name+' healed');await page.getByRole('button',{name:'Upload portfolio photo'}).click();await page.locator('#ownPortfolio figure').waitFor();assert.equal(a.portfolio.length,1);await page.locator('#ownPortfolio input[type=number]').fill('2');await page.getByRole('button',{name:'Save caption / order'}).click();await page.getByText('Ready.',{exact:true}).waitFor();assert.equal(a.portfolio[0].position,2);phase('portfolio');
 await click(page.getByRole('navigation',{name:'Studio sections'}).getByRole('link',{name:'Flash',exact:true}));
 for(const f of P.flash){await fill('flashTitle',f.title);await select('flashType',f.type);await fill('flashSize',f.size);await select('flashStyle',f.style);actions++;await page.locator('#flashImage').setInputFiles({name:f.title+'.png',mimeType:'image/png',buffer:png});if(!(await page.locator('#flashSpecs').evaluate(e=>e.open)))await click(page.locator('#flashSpecs summary'));await fill('flashPrice',f.price);await fill('flashPlacements',f.placement);await click(page.getByRole('button',{name:'Upload flash'}));await page.waitForFunction(()=>document.querySelector('#status').textContent!=='Working…');console.log('PILOT_UPLOAD',f.title,await page.locator('#status').textContent(),a.flash.length);assert.equal(await page.locator('#status').textContent(),'Flash uploaded.');await page.getByRole('button',{name:new RegExp('^'+f.title+' ·')}).waitFor();assert(a.flash.some(x=>x.title===f.title&&x.starting_price===f.price&&x.preferred_placements===f.placement))}
 phase('flash');
 await page.goto(base+'studio.html?profile='+P.identity.handle+'&preview=1');await page.locator('#publicFlash .tile').first().waitFor();assert.equal(await page.locator('#publicFlash .tile').count(),3);assert(await page.getByText('Unpublished draft',{exact:false}).isVisible());await page.getByRole('heading',{name:'Portfolio',exact:true}).waitFor();assert(await page.getByText(P.identity.name+' healed',{exact:false}).isVisible());
 const client=await browser.newContext({...devices['iPhone 13'],serviceWorkers:'block'});await mock(client);const pub=await client.newPage();await pub.goto(base+'studio.html?profile='+P.identity.handle);await pub.getByRole('heading',{name:'Artist page unavailable'}).waitFor();
 await page.goto(base+'studio.html');await page.locator('#dashboard').waitFor();await click(page.getByRole('navigation',{name:'Studio sections'}).getByRole('link',{name:'Studio',exact:true}));actions++;await page.locator('#published').check();await click(page.getByRole('button',{name:'Save profile'}));await page.locator('#profileLink').waitFor();await pub.reload();await pub.locator('#publicFlash .tile').first().waitFor();assert.equal(await pub.locator('#publicFlash .tile').count(),3);assert.equal(await pub.locator('#publicFlash').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),2);assert.equal(await pub.evaluate(()=>document.documentElement.scrollWidth),await pub.evaluate(()=>innerWidth));assert(await pub.getByRole('link',{name:'Request a Custom Tattoo'}).isVisible());await pub.getByRole('heading',{name:'Portfolio',exact:true}).waitFor();assert.equal(await pub.locator('#publicHubExtras .hub-gallery figure').count(),1);
 await pub.getByRole('link',{name:'Request a Custom Tattoo'}).click();await pub.locator('#idea').fill('Synthetic custom request for '+P.identity.name);for(let i=0;i<3;i++)await pub.locator('#forward').click();await pub.locator('#studioSubmitPanel input').first().fill(P.identity.handle+'-client@example.test');await pub.locator('#studioShareConsent').check();await pub.getByRole('button',{name:'Submit request'}).click();await pub.getByText('Request received.',{exact:false}).waitFor();assert.equal(a.requests.length,1);assert.equal(a.requests[0].artist_id,a.id);
 const passURL=await pub.getByRole('link',{name:'Open your private tattoo pass'}).getAttribute('href');const pass=await client.newPage();await pass.goto(passURL);await pass.getByText('Request submitted',{exact:true}).waitFor();
 await page.getByRole('navigation',{name:'Studio sections'}).getByRole('link',{name:'Requests',exact:true}).click();await page.locator('#refresh').click();await page.getByText('Contact: '+P.identity.handle+'-client@example.test').waitFor();await page.getByRole('button',{name:'Accept',exact:true}).click();await page.locator('#requests .state').filter({hasText:'accepted'}).waitFor();
 await pass.reload();await pass.locator('#passList').getByText('Approved',{exact:true}).waitFor();await pass.locator('#passList button').first().click();await pass.locator('#passTimeline [aria-current=step]').filter({hasText:'Design accepted'}).waitFor();
 await pub.goto(base+'studio.html?profile='+P.identity.handle);await pub.getByRole('button',{name:new RegExp('^'+P.flash[0].title+' ·')}).click();await pub.getByRole('link',{name:'Request this flash'}).click();await pub.waitForFunction(()=>document.querySelector('#formSteps button:nth-child(2)').getAttribute('aria-current')==='step');await pub.locator('#forward').click();await pub.locator('#forward').click();await pub.locator('#studioSubmitPanel input').first().fill(P.identity.handle+'-flash@example.test');await pub.locator('#studioShareConsent').check();await pub.getByRole('button',{name:'Submit request'}).click();await pub.getByText('Request received.',{exact:false}).waitFor();assert.equal(a.requests.length,2);assert.equal(a.requests[1].flash_id,a.flash[0].id);
 await pub.goto(base+'studio.html?profile='+P.identity.handle);await pub.locator('#publicFlash .tile-badge[data-state=requested]').waitFor();
 await page.locator('#refresh').click();await page.getByRole('navigation',{name:'Studio sections'}).getByRole('link',{name:'Flash',exact:true}).click();
 await page.getByRole('button',{name:new RegExp('^'+P.flash[1].title+' ·')}).click();await page.getByRole('button',{name:'Edit listing'}).click();await page.locator('#flashNotes').fill('Synthetic revised note');await page.getByRole('button',{name:'Save listing'}).click();await page.getByText('Listing saved.').waitFor();await page.getByRole('button',{name:new RegExp('^'+P.flash[1].title+' ·')}).click();await page.getByRole('button',{name:'Archive',exact:true}).click();await page.locator('#ownFlash .tile-badge[data-state=archived]').waitFor();
 await page.getByRole('navigation',{name:'Studio sections'}).getByRole('link',{name:'Studio',exact:true}).click();page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Remove photo'}).click();await page.getByText('No portfolio photos yet.').waitFor();assert.equal(a.portfolio.length,0);await pub.reload();await pub.locator('#publicFlash .tile').first().waitFor();assert.equal(await pub.getByRole('heading',{name:'Portfolio',exact:true}).count(),0);await page.locator('#signout').click();await page.locator('#authView').waitFor();await page.locator('#email').fill(P.routing.email);await page.locator('#password').fill('synthetic-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('#dashboard').waitFor();
 await client.close();
 phase('QAAndLink');
 console.log('PILOT '+JSON.stringify({handle:P.identity.handle,scriptElapsedMs:Date.now()-started,ownerActions:actions,segments,missing:['real email verification not timed'],mock:true}));
 }catch(e){console.error('PILOT_FAILURE',P.identity.handle,await page.locator('#status').textContent().catch(()=>''),await page.locator('#flashForm').evaluate(e=>[...e.elements].map(x=>({id:x.id,valid:x.validity?.valid,message:x.validationMessage}))).catch(()=>[]));throw e}finally{await ctx.close()}
}
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await webkit.launch();try{for(const a of accounts)await run(browser,'http://127.0.0.1:'+server.address().port+'/',a)}finally{await browser.close();server.close()}})().catch(e=>{console.error(e);process.exitCode=1});
