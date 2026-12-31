-- Candidate additive migration; run only in disposable test DB until approved.
begin;
create table public.studio_portfolio (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid not null references public.studio_artists(id) on delete cascade,
  image_path text not null unique,
  caption text not null default '' check (length(caption)<=120 and caption !~ '[[:cntrl:]]'),
  kind text not null default 'healed' check(kind in ('healed','fresh','practice','design')),
  position int not null default 0 check(position between 0 and 1000000),
  created_at timestamptz not null default now(),
  check(image_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'),
  check(split_part(image_path,'/',1)=artist_id::text)
);
alter table public.studio_portfolio enable row level security;
grant select on public.studio_portfolio to anon,authenticated;
grant insert(id,artist_id,image_path,caption,kind,position),update(caption,kind,position),delete on public.studio_portfolio to authenticated;
create policy portfolio_public_read on public.studio_portfolio for select to anon using (
 exists(select 1 from public.studio_artists a where a.id=artist_id and a.published)
);
create policy portfolio_owner_read on public.studio_portfolio for select to authenticated using (artist_id=(select auth.uid()));
create policy portfolio_owner_insert on public.studio_portfolio for insert to authenticated with check (
 artist_id=(select auth.uid()) and exists(select 1 from storage.objects o where o.bucket_id='studio-portfolio' and o.name=image_path)
);
create policy portfolio_owner_edit on public.studio_portfolio for update to authenticated using (artist_id=(select auth.uid())) with check (artist_id=(select auth.uid()));
create policy portfolio_owner_remove on public.studio_portfolio for delete to authenticated using (artist_id=(select auth.uid()));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('studio-portfolio','studio-portfolio',false,5242880,array['image/jpeg','image/png','image/webp']);
create policy portfolio_storage_upload on storage.objects for insert to authenticated with check (
 bucket_id='studio-portfolio' and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$' and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists(select 1 from public.studio_artists a where a.id=(select auth.uid()))
);
create policy portfolio_storage_owner_read on storage.objects for select to authenticated using (
 bucket_id='studio-portfolio' and (storage.foldername(name))[1]=(select auth.uid())::text
);
create policy portfolio_storage_published_read on storage.objects for select to anon using (
 bucket_id='studio-portfolio' and exists(
  select 1 from public.studio_portfolio p
  join public.studio_artists a on a.id=p.artist_id
  where p.image_path=storage.objects.name and a.published
 )
);
create policy portfolio_storage_owner_remove on storage.objects for delete to authenticated using (
 bucket_id='studio-portfolio' and (storage.foldername(name))[1]=(select auth.uid())::text
 and not exists(select 1 from public.studio_portfolio p where p.image_path=name)
);
commit;
