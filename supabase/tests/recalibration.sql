begin;
insert into auth.users(id) values('a217cb67-707a-44d5-8777-670f466fc221'),('a217cb67-707a-44d5-8777-670f466fc222');
insert into public.studio_artists(id,handle,display_name,published,studio_address,consent_terms) values
('a217cb67-707a-44d5-8777-670f466fc221','ink-audit-synthetic-a','Synthetic A',true,'Synthetic private location','Synthetic private terms'),
('a217cb67-707a-44d5-8777-670f466fc222','ink-audit-synthetic-b','Synthetic B',true,'Synthetic second location','Synthetic second terms');
insert into public.studio_flash(id,artist_id,title,image_path,availability_type) values
('a217cb67-707a-44d5-8777-670f466fc223','a217cb67-707a-44d5-8777-670f466fc221','Synthetic artwork','a217cb67-707a-44d5-8777-670f466fc221/a217cb67-707a-44d5-8777-670f466fc223.png','repeatable');
set local role anon;
do $$begin
 if not exists(select id,handle,display_name,published from public.studio_artists where handle='ink-audit-synthetic-a') then raise exception 'Public projection missing';end if;
 if not exists(select 1 from public.studio_flash where id='a217cb67-707a-44d5-8777-670f466fc223') then raise exception 'Public flash hidden';end if;
 begin perform studio_address from public.studio_artists;raise exception 'Anonymous private address leak';exception when insufficient_privilege then null;end;
 begin perform consent_terms from public.studio_artists;raise exception 'Anonymous terms leak';exception when insufficient_privilege then null;end;
end$$;
reset role;
select set_config('request.jwt.claim.sub','a217cb67-707a-44d5-8777-670f466fc221',true);
set local role authenticated;
do $$begin
 if not exists(select studio_address from public.studio_artists where handle='ink-audit-synthetic-a') then raise exception 'Owner profile inaccessible';end if;
 if exists(select studio_address from public.studio_artists where handle='ink-audit-synthetic-b') then raise exception 'Cross artist private profile leakage';end if;
end$$;
reset role;
rollback;
