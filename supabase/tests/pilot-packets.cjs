// Runs ONLY against the disposable PostgreSQL service in the existing test workflow.
const {spawn,spawnSync}=require('node:child_process'),crypto=require('node:crypto'),assert=require('node:assert/strict'),packets=require('../../pilot-packets.cjs');
const id=(i,n)=>'70000000-0000-4000-8000-'+String(100*i+n).padStart(12,'0');
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
const execute=sql=>{const r=spawnSync('psql',['-v','ON_ERROR_STOP=1','-c',sql],{encoding:'utf8'});if(r.status!==0)throw Error(r.stderr);return r.stdout};
const concurrent=sql=>new Promise((resolve,reject)=>{const p=spawn('psql',['-v','ON_ERROR_STOP=1','-c',sql]);let output='';p.stdout.on('data',d=>output+=d);p.stderr.on('data',d=>output+=d);p.on('error',reject);p.on('close',status=>resolve({status,output}))});
const assertSql=(condition,msg)=>'do $$begin if not ('+condition+') then raise exception '+quote(msg)+';end if;end$$;';
const asOwner=i=>"set role authenticated;select set_config('request.jwt.claim.sub','"+id(i,1)+"',false);";
const submit=(i,flash,n,contact)=>"set role anon;select studio_submit('"+id(i,1)+"',"+(flash?"'"+flash+"'":"null")+",'"+id(i,n)+"','{\"message\":\"Synthetic pilot request\"}',"+quote(contact)+",'[]');";
(async()=>{
 assert.equal(process.env.PGDATABASE,'studio');assert.equal(process.env.PGHOST,'localhost');assert.equal(process.env.PGPASSWORD,'test-only');
 for(let i=1;i<=2;i++){
 const p=packets[i-1],a=id(i,1);
 execute("insert into auth.users(id) values('"+a+"');"+asOwner(i)+"insert into studio_artists(id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,prep_aftercare,published) values("+[a,p.identity.handle,p.identity.name,p.bioStyles.bio].map(quote).join(',')+",array["+p.bioStyles.styles.map(quote)+"],"+[p.bioStyles.palette,p.boundaries.coverups,p.boundaries.minimum,p.boundaries.currency,p.boundaries.booking,p.boundaries.prep].map(quote).join(',')+",false);");
 for(let f=0;f<p.flash.length;f++){const x=p.flash[f],fid=id(i,10+f);execute(asOwner(i)+"insert into storage.objects(bucket_id,name) values('studio-flash',"+quote(a+'/'+fid+'.png')+");select studio_save_flash('"+fid+"',null,"+quote(JSON.stringify({title:x.title,image_path:a+'/'+fid+'.png',availability_type:x.type,status:'available',suggested_size:x.size,style:x.style,preferred_placements:x.placement,starting_price:x.price}))+"::jsonb);")}
 execute("set role anon;"+assertSql("not exists(select id from studio_artists where id='"+a+"')",'Draft artist leak')+assertSql("not exists(select id from studio_flash where artist_id='"+a+"')",'Draft flash leak'));
 assert.notEqual(spawnSync('psql',['-v','ON_ERROR_STOP=1','-c',submit(i,null,20,'draft@example.test')]).status,0);
 execute(asOwner(i)+"update studio_artists set published=true where id='"+a+"';");
 execute("set role anon;"+assertSql("(select count(id) from studio_flash where artist_id='"+a+"')=3",'Published flash missing'));
 const exclusive=id(i,10),repeat=id(i,11);
 const race=await Promise.all([concurrent(submit(i,exclusive,21,'race1@example.test')),concurrent(submit(i,exclusive,22,'race2@example.test'))]);
 assert.equal(race.filter(r=>r.status===0).length,1);assert(race.some(r=>r.output.includes('Flash is no longer available')));
 execute(submit(i,repeat,23,'repeat1@example.test'));execute(submit(i,repeat,24,'repeat2@example.test'));const token=(i===1?'1':'2').repeat(64),digest=crypto.createHash('sha256').update(token).digest('hex');
 execute("set role anon;select studio_submit('"+a+"',null,'"+id(i,25)+"',"+quote(JSON.stringify({message:'Synthetic custom',_pass_hash:digest}))+",'custom@example.test','[]');");
 execute("set role anon;"+assertSql("studio_pass_view("+quote(token)+")->>'artist'="+quote(p.identity.name),"Wrong pass artist")+assertSql("studio_pass_view("+quote(token)+")->>'decision'='pending'","Pass not pending"));
 execute(asOwner(i)+"select studio_decide(id,'accepted','Synthetic approval') from studio_requests where submission_id='"+id(i,25)+"';");
 execute("set role anon;"+assertSql("studio_pass_view("+quote(token)+")->>'decision'='accepted'","Pass not updated")+assertSql("not (studio_pass_view("+quote(token)+") ?| array['contact_info','brief_payload','pass_hash','artist_note'])","Private details in pass"));
 console.log('PILOT_DB_PASS '+p.identity.handle+': pending → accepted, private payload omitted');
 execute(asOwner(i)+assertSql("(select count(*) from studio_requests where artist_id='"+a+"')=4",'Owner routing failed')+assertSql("(select count(*) from studio_requests where artist_id<>'"+a+"')=0",'Other owner request leak')+assertSql("(select status from studio_flash where id='"+exclusive+"')='requested'",'Exclusive hold absent')+assertSql("(select status from studio_flash where id='"+repeat+"')='available'",'Repeatable blocked'));
 console.log('PILOT_DB '+p.identity.handle+': unpublished private; three public listings after test publication; one exclusive winner; two repeatable; one custom; four owner requests');
 }
 for(let i=1;i<=2;i++){const a=id(i,1),other=id(3-i,1);execute(asOwner(i)+assertSql("not exists(select 1 from studio_artists where id='"+other+"')",'Other profile leak')+assertSql("not exists(select 1 from studio_requests where artist_id='"+other+"')",'Other request leak')+assertSql("(select count(*) from studio_attachments)=4",'Attachment owner separation failed')+assertSql("(select count(*) from studio_decisions)=4",'Decision owner separation failed'))}
 const anon=spawnSync('psql',['-v','ON_ERROR_STOP=1','-c','set role anon;select contact_info from studio_requests']);assert.notEqual(anon.status,0);
 const bad=spawnSync('psql',['-v','ON_ERROR_STOP=1','-c',"set role anon;select studio_pass_view(repeat('f',64))"]);assert.notEqual(bad.status,0);assert(bad.stderr.toString().includes('Pass unavailable'));
 console.log('PILOT_DB cross-owner profile/request/attachment/decision separation and anonymous contact protection passed');
})().catch(e=>{console.error(e);process.exitCode=1});
