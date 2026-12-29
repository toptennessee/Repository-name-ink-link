begin;
create table public.studio_artists (
 id uuid primary key references auth.users(id) on delete cascade,
 handle text unique not null check(handle ~ '^[a-z0-9][a-z0-9._-]{1,39}$'),
 display_name text not null check(length(trim(display_name)) between 1 and 80 and display_name !~ '[[:cntrl:]]'),
 bio text not null default '' check(length(bio)<=1000),
 styles text[] not null default '{}' check(styles <@ array['fine_line','blackwork','traditional','illustrative','realism','lettering','geometric','japanese']),
 palette text not null default 'all' check(palette in ('all','black_gray','color')),
 coverup_policy text not null default 'case' check(coverup_policy in ('yes','case','no')),
 minimum_amount numeric(12,2) check(minimum_amount>0 and minimum_amount<=1000000),
 currency text not null default 'USD' check(currency in ('USD','CAD','GBP','EUR','AUD')),
 booking_note text not null default '' check(length(booking_note)<=240 and booking_note !~ '[[:cntrl:]]'),
 prep_aftercare text not null default '' check(length(prep_aftercare)<=500 and prep_aftercare !~ '[[:cntrl:]]'),
 published boolean not null default false
);
create table public.studio_flash (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid not null references public.studio_artists(id) on delete cascade,
 title text not null check(length(title) between 1 and 100),
 image_path text not null check(image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
 availability_type text not null check(availability_type in ('exclusive','repeatable')),
 status text not null default 'available' check(status in ('available','requested','reserved','archived')),
 suggested_size text not null default '' check(length(suggested_size)<=100),
 style text not null default '' check(style in ('','fine_line','blackwork','traditional','illustrative','realism','lettering','geometric','japanese')),
 notes text not null default '' check(length(notes)<=500),
 hold_until timestamptz,
 unique(id,artist_id),
 check(split_part(image_path,'/',1)=artist_id::text),
 check((status='requested')=(hold_until is not null)),
 check(availability_type='exclusive' or status in ('available','archived'))
);
create table public.studio_requests (
 id uuid primary key default gen_random_uuid(),
 artist_id uuid not null references public.studio_artists(id) on delete cascade,
 flash_id uuid,
 submission_id uuid not null,
 brief_payload jsonb not null check(jsonb_typeof(brief_payload)='object' and octet_length(brief_payload::text)<=262144),
 contact_info text not null check(length(contact_info) between 3 and 254),
 created_at timestamptz not null default now(),
 unique(artist_id,submission_id),
 foreign key(flash_id,artist_id) references public.studio_flash(id,artist_id)
);
create table public.studio_decisions (
 request_id uuid primary key references public.studio_requests(id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','accepted','discussing','declined')),
 artist_note text not null default '' check(length(artist_note)<=1000),
 decided_at timestamptz
);
-- Private original and marked files are transactionally stored with the request.
-- No anonymous storage upload: a failed reservation cannot leave an orphan.
create table public.studio_attachments (
 request_id uuid primary key references public.studio_requests(id) on delete cascade,
 files jsonb not null check(jsonb_typeof(files)='array' and jsonb_array_length(files)<=8 and octet_length(files::text)<=12582912)
);
create index studio_requests_recent on public.studio_requests(artist_id,created_at desc);
create index studio_requests_flash on public.studio_requests(flash_id);
alter table public.studio_artists enable row level security;
alter table public.studio_flash enable row level security;
alter table public.studio_requests enable row level security;
alter table public.studio_decisions enable row level security;
alter table public.studio_attachments enable row level security;
revoke all on public.studio_artists,public.studio_flash,public.studio_requests,public.studio_decisions,public.studio_attachments from anon,authenticated;
grant select on public.studio_artists,public.studio_flash to anon,authenticated;
grant insert,update on public.studio_artists to authenticated;
grant select on public.studio_requests,public.studio_decisions,public.studio_attachments to authenticated;
create policy artist_read on public.studio_artists for select using(published or id=auth.uid());
create policy artist_create on public.studio_artists for insert to authenticated with check(id=auth.uid());
create policy artist_edit on public.studio_artists for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy flash_read on public.studio_flash for select using(artist_id=auth.uid() or (status<>'archived' and exists(select 1 from public.studio_artists a where a.id=artist_id and a.published)));
create policy request_read on public.studio_requests for select to authenticated using(artist_id=auth.uid());
create policy decision_read on public.studio_decisions for select to authenticated using(exists(select 1 from public.studio_requests r where r.id=request_id and r.artist_id=auth.uid()));
create policy attachment_read on public.studio_attachments for select to authenticated using(exists(select 1 from public.studio_requests r where r.id=request_id and r.artist_id=auth.uid()));
-- Serialize all artist mutations in one lock order (artist then flash). Expired
-- holds are released and their prior requests declined before another claim.
create function public.studio_expire(p_artist uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.studio_decisions d set status='declined',artist_note='Request hold expired.',decided_at=now()
 from public.studio_requests r,public.studio_flash f
 where d.request_id=r.id and r.flash_id=f.id and f.artist_id=p_artist and f.status='requested' and f.hold_until<=now() and d.status in ('pending','discussing');
 update public.studio_flash set status='available',hold_until=null where artist_id=p_artist and status='requested' and hold_until<=now();
end $$;
create function public.studio_add_flash(p_id uuid,p_title text,p_image_path text,p_type text,p_size text,p_style text,p_notes text) returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();
begin
 if a is null then raise exception 'Sign in required'; end if;
 perform 1 from public.studio_artists where id=a for update;
 if not found then raise exception 'Save profile first'; end if;
 if not exists(select 1 from storage.objects where bucket_id='studio-flash' and name=p_image_path) then raise exception 'Image missing'; end if;
 insert into public.studio_flash(id,artist_id,title,image_path,availability_type,suggested_size,style,notes) values(p_id,a,p_title,p_image_path,p_type,p_size,p_style,p_notes);
 return p_id;
end $$;
create function public.studio_set_flash(p_flash uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); f public.studio_flash;
begin
 if a is null or p_status not in ('available','archived') then raise exception 'Invalid action'; end if;
 perform 1 from public.studio_artists where id=a for update;
 perform public.studio_expire(a);
 select * into f from public.studio_flash where id=p_flash and artist_id=a for update;
 if not found then raise exception 'Flash not found'; end if;
 if f.status in ('requested','reserved') then raise exception 'Resolve the linked request first'; end if;
 update public.studio_flash set status=p_status where id=f.id;
end $$;
create function public.studio_submit(p_artist uuid,p_flash uuid,p_submission uuid,p_brief jsonb,p_contact text,p_files jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.studio_artists; f public.studio_flash; rid uuid; item jsonb;
begin
 select * into a from public.studio_artists where id=p_artist and published for update;
 if not found then raise exception 'Artist unavailable'; end if;
 select id into rid from public.studio_requests where artist_id=p_artist and submission_id=p_submission;
 if found then return rid; end if;
 if p_submission is null or p_contact is null or length(trim(p_contact)) not between 3 and 254 or p_brief is null or jsonb_typeof(p_brief)<>'object' or length(coalesce(p_brief->>'message',''))<1 or octet_length(p_brief::text)>262144 or p_files is null or jsonb_typeof(p_files)<>'array' or jsonb_array_length(p_files)>8 or octet_length(p_files::text)>12582912 then raise exception 'Invalid request or attachment limit'; end if;
 for item in select value from jsonb_array_elements(p_files) loop
  if jsonb_typeof(item)<>'object' or coalesce(item->>'type','') not in ('image/jpeg','image/png','image/webp','image/heic','image/heif') or coalesce(item->>'data','') !~ '^[A-Za-z0-9+/]+={0,2}$' or length(coalesce(item->>'name',''))>255 or coalesce(item->>'role','') not in ('original','marked') then raise exception 'Invalid attachment'; end if;
 end loop;
 -- Bounded anonymous endpoint; contact is not authenticated. Additional edge
 -- CAPTCHA/IP controls required before enabling an unrestricted public rollout.
 if (select count(*) from public.studio_requests where artist_id=p_artist and created_at>now()-interval '1 hour')>=30 or
 (select count(*) from public.studio_requests where artist_id=p_artist and lower(contact_info)=lower(trim(p_contact)) and created_at>now()-interval '1 hour')>=3 then raise exception 'Request limit reached. Try later.'; end if;
 perform public.studio_expire(p_artist);
 if p_flash is not null then
  select * into f from public.studio_flash where id=p_flash and artist_id=p_artist for update;
  if not found or f.status<>'available' then raise exception 'Flash is no longer available'; end if;
 end if;
 insert into public.studio_requests(artist_id,flash_id,submission_id,brief_payload,contact_info) values(p_artist,p_flash,p_submission,p_brief,trim(p_contact)) returning id into rid;
 insert into public.studio_decisions(request_id) values(rid);
 insert into public.studio_attachments(request_id,files) values(rid,p_files);
 if p_flash is not null and f.availability_type='exclusive' then
  update public.studio_flash set status='requested',hold_until=now()+interval '24 hours' where id=f.id;
 end if;
 return rid;
end $$;
create function public.studio_decide(p_request uuid,p_status text,p_note text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); r public.studio_requests; d public.studio_decisions; f public.studio_flash;
begin
 if a is null or p_status not in ('accepted','discussing','declined') then raise exception 'Invalid decision'; end if;
 perform 1 from public.studio_artists where id=a for update;
 perform public.studio_expire(a);
 select * into r from public.studio_requests where id=p_request and artist_id=a;
 if not found then raise exception 'Request not found'; end if;
 select * into d from public.studio_decisions where request_id=r.id for update;
 if d.status='declined' or (d.status='accepted' and p_status<>'declined') then raise exception 'Decision already final'; end if;
 if r.flash_id is not null then
  select * into f from public.studio_flash where id=r.flash_id for update;
  if f.availability_type='exclusive' then
   if (d.status='accepted' and f.status<>'reserved') or (d.status<>'accepted' and f.status<>'requested') then raise exception 'Hold no longer active'; end if;
   update public.studio_flash set status=case p_status when 'accepted' then 'reserved' when 'declined' then 'available' else 'requested' end,
    hold_until=case when p_status='discussing' then now()+interval '24 hours' else null end where id=f.id;
  end if;
 end if;
 update public.studio_decisions set status=p_status,artist_note=coalesce(p_note,''),decided_at=now() where request_id=r.id;
end $$;
create function public.studio_refresh() returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid();
begin
 if a is null then raise exception 'Sign in required'; end if;
 perform 1 from public.studio_artists where id=a for update;
 perform public.studio_expire(a);
end $$;
revoke execute on function public.studio_expire(uuid),public.studio_add_flash(uuid,text,text,text,text,text,text),public.studio_set_flash(uuid,text),public.studio_submit(uuid,uuid,uuid,jsonb,text,jsonb),public.studio_decide(uuid,text,text),public.studio_refresh() from public,anon,authenticated;
grant execute on function public.studio_submit(uuid,uuid,uuid,jsonb,text,jsonb) to anon,authenticated;
grant execute on function public.studio_add_flash(uuid,text,text,text,text,text,text),public.studio_set_flash(uuid,text),public.studio_decide(uuid,text,text),public.studio_refresh() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('studio-flash','studio-flash',true,5242880,array['image/jpeg','image/png','image/webp']),
 ('studio-private','studio-private',false,10485760,array['image/jpeg','image/png','image/webp','image/heic','image/heif']);
create policy studio_flash_upload on storage.objects for insert to authenticated with check(bucket_id='studio-flash' and (storage.foldername(name))[1]=auth.uid()::text);
create policy studio_flash_owner_read on storage.objects for select to authenticated using(bucket_id='studio-flash' and (storage.foldername(name))[1]=auth.uid()::text);
create policy studio_flash_orphan_delete on storage.objects for delete to authenticated using(bucket_id='studio-flash' and (storage.foldername(name))[1]=auth.uid()::text and not exists(select 1 from public.studio_flash f where f.image_path=name));
create policy studio_private_owner_read on storage.objects for select to authenticated using(bucket_id='studio-private' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
