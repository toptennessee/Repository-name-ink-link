(function(root){
'use strict';
const uuid=()=>crypto.randomUUID();
const styles={fine_line:'Fine line',blackwork:'Blackwork',traditional:'Traditional',illustrative:'Illustrative',realism:'Realism',lettering:'Lettering',geometric:'Geometric',japanese:'Japanese'};
const isId=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const handle=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{1,39}$/.test(v);
const effectiveStatus=(f,now=Date.now())=>f.status==='requested'&&Date.parse(f.hold_until)<=now?'available':f.status;
function config(c){
 try{
  const u=new URL(c.url),k=c.key;
  if(u.protocol!=='https:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!k)return null;
  if(!k.startsWith('sb_publishable_')){
   const v=JSON.parse(atob(k.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
   if(v.role!=='anon')return null;
  }
  return {url:u.origin,key:k};
 }catch{return null}
}
function client(c,fetcher=root.fetch.bind(root)){
 const cfg=config(c);if(!cfg)throw Error('Studio backend is not configured.');
 let token='';
 const call=async(path,{method='GET',body,headers={},auth=false,signal}={})=>{
  if(auth&&!token)throw Error('Sign in required.');
  const h={apikey:cfg.key,...headers};
  if(auth)h.Authorization='Bearer '+token;else if(!cfg.key.startsWith('sb_publishable_'))h.Authorization='Bearer '+cfg.key;
  if(body!==undefined&&!(body instanceof Blob)){h['Content-Type']='application/json';body=JSON.stringify(body)}
  const res=await fetcher(cfg.url+path,{method,headers:h,body,signal:signal||AbortSignal.timeout(45000)});
  const raw=await res.text();let data;try{data=JSON.parse(raw)}catch{data=raw}
  if(!res.ok)throw Error(typeof data==='object'&&data?(data.message||data.msg||data.error_description||'Request failed'):('Request failed ('+res.status+')'));
  return data;
 };
 const get=(table,query,auth=false)=>call('/rest/v1/'+table+'?'+new URLSearchParams(query),{auth});
 const rpc=(name,body,auth=false)=>call('/rest/v1/rpc/'+name,{method:'POST',body,auth});
 return {cfg,token:v=>{token=v||''}, signIn:(email,password)=>call('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}}),
 signUp:(email,password,redirect)=>call('/auth/v1/signup?redirect_to='+encodeURIComponent(redirect),{method:'POST',body:{email,password}}),
 logout:()=>call('/auth/v1/logout',{method:'POST',auth:true}),user:()=>call('/auth/v1/user',{auth:true}),
 artist:async(slug)=>(await get('studio_artists',{handle:'eq.'+slug,published:'eq.true',select:'id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,prep_aftercare,published'}))[0],
 own:async(id)=>(await get('studio_artists',{id:'eq.'+id,select:'*'},true))[0],
 portfolio:(id,auth=false)=>get('studio_portfolio',{artist_id:'eq.'+id,select:'id,artist_id,image_path,caption,kind,position,created_at',order:'position.asc,created_at.asc,id.asc'},auth),
 uploadPortfolio:(path,file)=>call('/storage/v1/object/studio-portfolio/'+path,{method:'POST',body:file,auth:true,headers:{'Content-Type':file.type,'x-upsert':'false'}}),
 addPortfolio:row=>call('/rest/v1/studio_portfolio',{method:'POST',body:row,auth:true,headers:{Prefer:'return=minimal'}}),
 editPortfolio:(id,fields)=>call('/rest/v1/studio_portfolio?id=eq.'+encodeURIComponent(id),{method:'PATCH',body:fields,auth:true,headers:{Prefer:'return=minimal'}}),
 removePortfolioRow:id=>call('/rest/v1/studio_portfolio?id=eq.'+encodeURIComponent(id),{method:'DELETE',auth:true,headers:{Prefer:'return=minimal'}}),
 removePortfolioImage:path=>call('/storage/v1/object/studio-portfolio',{method:'DELETE',body:{prefixes:[path]},auth:true}),
 portfolioURL:async(path,auth=false)=>{if(!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path))throw Error('Invalid portfolio image path');const result=await call('/storage/v1/object/sign/studio-portfolio/'+path,{method:'POST',body:{expiresIn:60},auth});const signed=result?.signedURL;if(typeof signed!=='string'||!signed.startsWith('/object/sign/studio-portfolio/'+path+'?'))throw Error('Invalid signed image link');const u=new URL('/storage/v1'+signed,cfg.url);if(u.origin!==cfg.url)throw Error('Invalid image origin');return u.href;},
 flashes:(id,auth=false)=>get('studio_flash',{artist_id:'eq.'+id,select:'*',order:'title.asc'},auth),
 requests:id=>get('studio_requests',{artist_id:'eq.'+id,select:'*,studio_decisions(*),studio_appointments(*,studio_consents(*),studio_mail_queue(*))',order:'created_at.desc',limit:'100'},true),
 attachments:async id=>(await get('studio_attachments',{request_id:'eq.'+id,select:'files'},true))[0]?.files||[],
 saveProfile:body=>call('/rest/v1/studio_artists?on_conflict=id',{method:'POST',body,auth:true,headers:{Prefer:'resolution=merge-duplicates,return=minimal'}}),
 upload:(path,file)=>call('/storage/v1/object/studio-flash/'+path,{method:'POST',body:file,auth:true,headers:{'Content-Type':file.type,'x-upsert':'false'}}),
 remove:path=>call('/storage/v1/object/studio-flash',{method:'DELETE',body:{prefixes:[path]},auth:true}),
 image:path=>cfg.url+'/storage/v1/object/public/studio-flash/'+path.split('/').map(encodeURIComponent).join('/'),
 saveFlash:(id,revision,specs)=>rpc('studio_save_flash',{p_id:id,p_revision:revision,p_specs:specs},true),
 addFlash:body=>rpc('studio_add_flash',body,true),
 setFlash:(id,status)=>rpc('studio_set_flash',{p_flash:id,p_status:status},true),
 refresh:()=>rpc('studio_refresh',{},true),
 decide:(id,status,note)=>rpc('studio_decide',{p_request:id,p_status:status,p_note:note},true),
 confirmAppointment:(id,start,duration,address,zone,verified,followup)=>rpc('studio_confirm_appointment',{p_request:id,p_start:start,p_duration:duration,p_address:address,p_zone:zone,p_verified:verified,p_followup:followup},true),
 arrivalLink:(id,token)=>rpc('studio_arrival_link',{p_appointment:id,p_token:token},true),
 arrivalPreview:token=>rpc('studio_arrival_preview',{p_token:token}),
 arrivalSign:(token,name,checks,review,version)=>rpc('studio_arrival_sign',{p_token:token,p_name:name,p_checks:checks,p_review:review,p_version:version}),
 checkConsent:id=>rpc('studio_check_consent',{p_appointment:id},true),
 finishAppointment:(id,status)=>rpc('studio_finish_appointment',{p_appointment:id,p_status:status},true),
 pushRegister:(token,endpoint,p256dh,auth)=>rpc('studio_push_register',{p_token:token,p_endpoint:endpoint,p_p256dh:p256dh,p_auth:auth},token===null),
 pushRemove:(token,endpoint)=>rpc('studio_push_remove',{p_token:token,p_endpoint:endpoint},token===null),
 passView:token=>rpc('studio_pass_view',{p_token:token}),
 passArrival:(token,arrival)=>rpc('studio_pass_arrival',{p_token:token,p_arrival:arrival}),
 submit:body=>rpc('studio_submit',body)
 };
}
function intakeURL(base,a,f){
 const url=new URL('index.html',base),p=url.searchParams;
 p.set('artist_v','1');p.set('artist',a.display_name);p.set('coverups',a.coverup_policy);p.set('palette',a.palette||'all');
 if(a.styles?.length)p.set('styles',[...new Set(a.styles)].join(','));
 if(a.minimum_amount)p.set('min',String(a.minimum_amount));p.set('min_currency',a.currency||'USD');
 if(a.booking_note)p.set('note',a.booking_note);if(a.prep_aftercare)p.set('prep',a.prep_aftercare);
 p.set('studio_profile',a.handle);if(f)p.set('studio_flash',f.id);
 return url.href;
}
async function encodeFiles(items){
 const files=items.flatMap((r,i)=>[{file:r.file,index:i,role:'original'},...(r.markedFile?[{file:r.markedFile,index:i,role:'marked'}]:[])]);
 if(files.reduce((n,r)=>n+r.file.size,0)>8*1024*1024)throw Error('Attachments exceed the 8 MiB Studio submission limit. Reduce file sizes or use Send Brief; your draft is unchanged.');
 return Promise.all(files.map(async r=>{
  const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(r.file)});
  const type=r.file.type||(/\.heic$/i.test(r.file.name)?'image/heic':'');
  if(!['image/jpeg','image/png','image/webp','image/heic','image/heif'].includes(type))throw Error('Unsupported attachment type. Use Send Brief instead.');
  return {name:r.file.name.slice(0,255),type,role:r.role,index:r.index,data};
 }));
}
function flashContext(f,currency){return [f.fixed_width!=null?'Fixed size: '+f.fixed_width+' × '+f.fixed_height+' in':f.suggested_size?'Suggested size: '+f.suggested_size:'',f.style?(styles[f.style]||f.style)+(f.fixed_style?' (fixed)':' (suggested)'):'',f.color_mode?({blackwork:'Blackwork',black_gray:'Black & grey',limited_color:'Limited color',full_color:'Full color'}[f.color_mode])+(f.fixed_color?' (fixed)':' (suggested)'):'',f.preferred_placements?'Preferred placement: '+f.preferred_placements:'',f.starting_price?'From '+currency+' '+f.starting_price+' (not a quote)':''].filter(Boolean)}
root.InkStudio={flashContext,config,client,uuid,styles,isId,handle,effectiveStatus,intakeURL,encodeFiles};
if(typeof module!=='undefined')module.exports=root.InkStudio;
})(typeof window!=='undefined'?window:globalThis);
