begin;
alter table public.studio_artists
 add column studio_address text check(length(studio_address)<=500),
 add column pre_care_content text check(length(pre_care_content)<=2000),
 add column aftercare_content text check(length(aftercare_content)<=2000);
alter table public.studio_flash
 add column revision integer not null default 1 check(revision>0),
 add column fixed_style boolean not null default false,
 add column color_mode text not null default '' check(color_mode in ('','blackwork','black_gray','limited_color','full_color')),
 add column fixed_color boolean not null default false,
 add column fixed_width numeric(6,2),
 add column fixed_height numeric(6,2),
 add column preferred_placements text not null default '' check(length(preferred_placements)<=240),
 add column starting_price numeric(12,2) check(starting_price>0 and starting_price<=1000000),
 add constraint flash_fixed_style check(not fixed_style or style<>''),
 add constraint flash_fixed_color check(not fixed_color or color_mode<>''),
 add constraint flash_fixed_dimensions check((fixed_width is null and fixed_height is null) or (fixed_width is not null and fixed_height is not null and fixed_width>0 and fixed_height>0 and fixed_width<=150 and fixed_height<=150));
alter table public.studio_requests
 add column client_email text check(client_email is null or (length(client_email)<=254 and client_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 add column updates_consented_at timestamptz,
 add constraint request_consent_email check(updates_consented_at is null or client_email is not null);
alter table public.studio_decisions
 add column appointment_status text not null default 'unscheduled' check(appointment_status in ('unscheduled','confirmed','cancelled','completed')),
 add column scheduled_start timestamptz,
 add column duration_minutes integer check(duration_minutes between 1 and 1440),
 add column scheduled_address text check(length(scheduled_address)<=500),
 add constraint appointment_confirmed_details check(appointment_status='unscheduled' or (scheduled_start is not null and duration_minutes is not null and nullif(trim(scheduled_address),'') is not null)),
 add constraint appointment_requires_acceptance check(appointment_status not in ('confirmed','completed') or status='accepted');

-- Same lock order as submission and decision RPCs. Active requests retain
-- their listing and cannot be invalidated by an artist edit.
create function public.studio_save_flash(p_id uuid,p_revision integer,p_specs jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); f public.studio_flash; path text:=p_specs->>'image_path'; new_status text:=p_specs->>'status';
begin
 if a is null then raise exception 'Sign in required'; end if;
 perform 1 from public.studio_artists where id=a for update;
 if not found then raise exception 'Save profile first'; end if;
 perform public.studio_expire(a);
 select * into f from public.studio_flash where id=p_id and artist_id=a for update;
 if p_revision is null then
  if found then raise exception 'Listing already exists'; end if;
 else
  if not found or f.revision<>p_revision then raise exception 'Listing changed; refresh and retry'; end if;
  if f.status in ('requested','reserved') or exists(select 1 from public.studio_requests r join public.studio_decisions d on d.request_id=r.id where r.flash_id=p_id and d.status in ('pending','discussing','accepted')) then raise exception 'Resolve active requests before editing this design'; end if;
 end if;
 if new_status is null or new_status not in ('available','archived') then raise exception 'Invalid availability'; end if;
 if path is null or split_part(path,'/',1)<>a::text or not exists(select 1 from storage.objects where bucket_id='studio-flash' and name=path) then raise exception 'Image missing'; end if;
 insert into public.studio_flash(id,artist_id,title,image_path,availability_type,status,suggested_size,style,notes,fixed_style,color_mode,fixed_color,fixed_width,fixed_height,preferred_placements,starting_price)
 values(p_id,a,trim(p_specs->>'title'),path,p_specs->>'availability_type',new_status,coalesce(p_specs->>'suggested_size',''),coalesce(p_specs->>'style',''),coalesce(p_specs->>'notes',''),coalesce((p_specs->>'fixed_style')::boolean,false),coalesce(p_specs->>'color_mode',''),coalesce((p_specs->>'fixed_color')::boolean,false),(p_specs->>'fixed_width')::numeric,(p_specs->>'fixed_height')::numeric,coalesce(p_specs->>'preferred_placements',''),(p_specs->>'starting_price')::numeric)
 on conflict(id) do update set title=excluded.title,image_path=excluded.image_path,availability_type=excluded.availability_type,status=excluded.status,suggested_size=excluded.suggested_size,style=excluded.style,notes=excluded.notes,fixed_style=excluded.fixed_style,color_mode=excluded.color_mode,fixed_color=excluded.fixed_color,fixed_width=excluded.fixed_width,fixed_height=excluded.fixed_height,preferred_placements=excluded.preferred_placements,starting_price=excluded.starting_price,revision=public.studio_flash.revision+1
 where public.studio_flash.artist_id=a and public.studio_flash.revision=p_revision;
 if not found then raise exception 'Listing changed; refresh and retry'; end if;
 return p_id;
end $$;
revoke all on function public.studio_save_flash(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.studio_save_flash(uuid,integer,jsonb) to authenticated;

-- Existing submit RPC is still the atomic entry point. Validate new request
-- metadata inside its transaction, including legacy-call compatibility.
create function public.studio_request_guard() returns trigger language plpgsql set search_path='' as $$
declare f public.studio_flash; s jsonb:=new.brief_payload->'structured'; meta jsonb:=new.brief_payload->'flash'; c jsonb:=new.brief_payload->'contact'; 
begin
 if (select count(*) from public.studio_requests where artist_id=new.artist_id and created_at>now()-interval '1 day')>=100 then raise exception 'Daily request limit reached; contact artist directly'; end if;
 if coalesce(new.brief_payload->>'website','')<>'' then raise exception 'Invalid submission'; end if;
 new.client_email:=nullif(trim(c->>'email'),'');
 if c->'appointment_updates'='true'::jsonb then
  if new.client_email is null then raise exception 'Email required for appointment updates'; end if;
  new.updates_consented_at:=now();
 end if;
 -- Retain consent in dedicated private columns; remove duplicate metadata.
 new.brief_payload:=new.brief_payload-'contact'-'website';
 if new.flash_id is not null then
  select * into f from public.studio_flash where id=new.flash_id and artist_id=new.artist_id;
  if (meta ? 'revision' and (meta->>'revision')::int is distinct from f.revision) or (not coalesce(meta ? 'revision',false) and (f.revision>1 or f.fixed_style or f.fixed_color or f.fixed_width is not null)) then raise exception 'Flash details changed; reopen the artist page'; end if;
  if f.fixed_style and s->>'styleCategory' is distinct from f.style then raise exception 'Fixed flash style must be retained'; end if;
  if f.fixed_color and s->>'colorMode' is distinct from f.color_mode then raise exception 'Fixed flash palette must be retained'; end if;
  if f.fixed_width is not null and ((s->'flashDimensions'->>'width')::numeric is distinct from f.fixed_width or (s->'flashDimensions'->>'height')::numeric is distinct from f.fixed_height) then raise exception 'Fixed flash dimensions must be retained'; end if;
  new.brief_payload:=jsonb_set(new.brief_payload,'{flash}',to_jsonb(f)-'hold_until',true);
 end if;
 return new;
end $$;
revoke all on function public.studio_request_guard() from public,anon,authenticated;
create trigger studio_request_guard before insert on public.studio_requests for each row execute function public.studio_request_guard();
commit;
