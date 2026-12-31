-- Run only after prior disposable DB pilot tests.
begin;
grant usage on schema storage to anon;
grant select on storage.objects to anon;
insert into auth.users(id) values ('80000000-0000-4000-8000-000000000001'),('80000000-0000-4000-8000-000000000002');
insert into studio_artists(id,handle,display_name,published) values ('80000000-0000-4000-8000-000000000001','portfolio.test.a','Portfolio A',false),('80000000-0000-4000-8000-000000000002','portfolio.test.b','Portfolio B',true);
set role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-4000-8000-000000000001',false);
insert into storage.objects(bucket_id,name) values('studio-portfolio','80000000-0000-4000-8000-000000000001/80000000-0000-4000-8000-000000000011.png');
insert into studio_portfolio(id,artist_id,image_path,caption,kind) values('80000000-0000-4000-8000-000000000021','80000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001/80000000-0000-4000-8000-000000000011.png','Owner A','healed');
do $$begin
 if (select count(*) from studio_portfolio)<>1 then raise exception 'Owner cannot see own portfolio';end if;
 begin insert into storage.objects(bucket_id,name) values('studio-portfolio','80000000-0000-4000-8000-000000000002/80000000-0000-4000-8000-000000000012.png');raise exception 'Cross-owner upload allowed';exception when insufficient_privilege then null;end;
 update studio_portfolio set caption='Revised',position=2 where id='80000000-0000-4000-8000-000000000021';
 if not exists(select 1 from studio_portfolio where caption='Revised' and position=2) then raise exception 'Owner edit failed';end if;
end$$;
select set_config('request.jwt.claim.sub','80000000-0000-4000-8000-000000000002',false);
do $$begin
 if exists(select 1 from studio_portfolio) then raise exception 'Cross-owner portfolio read';end if;
 if exists(select 1 from storage.objects where bucket_id='studio-portfolio') then raise exception 'Cross-owner image read';end if;
 update studio_portfolio set caption='Unauthorized';if found then raise exception 'Cross-owner update';end if;
 delete from studio_portfolio;if found then raise exception 'Cross-owner delete';end if;
 delete from storage.objects where bucket_id='studio-portfolio';if found then raise exception 'Cross-owner object delete';end if;
end$$;
reset role;set role anon;
do $$begin
 if exists(select 1 from studio_portfolio) then raise exception 'Anonymous draft row leak';end if;
 if exists(select 1 from storage.objects where bucket_id='studio-portfolio') then raise exception 'Anonymous draft asset leak';end if;
end$$;
reset role;update studio_artists set published=true where id='80000000-0000-4000-8000-000000000001';set role anon;
do $$begin
 if (select count(*) from studio_portfolio)<>1 or (select count(*) from storage.objects where bucket_id='studio-portfolio')<>1 then raise exception 'Published portfolio not accessible';end if;
 if exists(select 1 from studio_flash where id='80000000-0000-4000-8000-000000000021') then raise exception 'Portfolio became flash';end if;
end$$;
reset role;set role authenticated;
select set_config('request.jwt.claim.sub','80000000-0000-4000-8000-000000000001',false);
delete from studio_portfolio where id='80000000-0000-4000-8000-000000000021';
delete from storage.objects where bucket_id='studio-portfolio' and name='80000000-0000-4000-8000-000000000001/80000000-0000-4000-8000-000000000011.png';
reset role;set role anon;
do $$begin if exists(select 1 from studio_portfolio) or exists(select 1 from storage.objects where bucket_id='studio-portfolio') then raise exception 'Deleted portfolio remains visible';end if;end$$;
reset role;
rollback;
