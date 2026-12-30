begin;
-- A client creates a 256-bit capability locally. Only its SHA-256 digest is retained.
alter table public.studio_requests add column pass_hash text unique check(pass_hash is null or pass_hash ~ '^[0-9a-f]{64}$');
create function public.studio_capture_pass() returns trigger language plpgsql set search_path='' as $$
begin
 if new.brief_payload ? '_pass_hash' then
  if coalesce(new.brief_payload->>'_pass_hash','') !~ '^[0-9a-f]{64}$' then raise exception 'Invalid pass digest'; end if;
  new.pass_hash:=new.brief_payload->>'_pass_hash';
  new.brief_payload:=new.brief_payload-'_pass_hash';
 end if;
 return new;
end $$;
revoke all on function public.studio_capture_pass() from public,anon,authenticated;
create trigger studio_capture_pass before insert on public.studio_requests for each row execute function public.studio_capture_pass();

-- Explicit projection: never expose contact, brief, attachments, private notes, signatures or terms.
create function public.studio_pass_view(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.studio_requests; a public.studio_artists; d public.studio_decisions; ap public.studio_appointments; signed boolean;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Pass unavailable';end if;
 select * into r from public.studio_requests where pass_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and created_at>now()-interval '1 year';
 if not found then raise exception 'Pass unavailable';end if;
 select * into a from public.studio_artists where id=r.artist_id;
 select * into d from public.studio_decisions where request_id=r.id;
 select * into ap from public.studio_appointments where request_id=r.id;
 signed:=exists(select 1 from public.studio_consents where appointment_id=ap.id);
 return jsonb_build_object('artist',a.display_name,'decision',coalesce(d.status,'pending'),'created_at',r.created_at,
 'appointment',case when ap.id is null then null else jsonb_build_object('id',ap.id,'status',ap.status,'starts_at',ap.starts_at,'duration_minutes',ap.duration_minutes,'address',ap.address,'time_zone',ap.time_zone,'artist_name',ap.artist_name,'prep',ap.prep,'aftercare',case when ap.status='completed' then ap.aftercare else '' end,'signed',signed,'arrival_ready',ap.status='confirmed' and not signed and ap.terms_reviewed and now() between ap.starts_at-interval '2 hours' and ap.starts_at+make_interval(mins=>ap.duration_minutes)+interval '2 hours') end);
end $$;
-- A pass may mint an arrival capability only for its own confirmed appointment during the existing window.
create function public.studio_pass_arrival(p_token text,p_arrival text) returns void language plpgsql security definer set search_path='' as $$
declare ap public.studio_appointments; r public.studio_requests;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_arrival is null or p_arrival !~ '^[0-9a-f]{64}$' then raise exception 'Arrival unavailable';end if;
 select * into r from public.studio_requests where pass_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and created_at>now()-interval '1 year';
 if not found then raise exception 'Arrival unavailable';end if;
 perform 1 from public.studio_artists where id=r.artist_id for update;
 select * into ap from public.studio_appointments where request_id=r.id and status='confirmed' for update;
 if not found or not ap.terms_reviewed or now()<ap.starts_at-interval '2 hours' or now()>ap.starts_at+make_interval(mins=>ap.duration_minutes)+interval '2 hours' or exists(select 1 from public.studio_consents where appointment_id=ap.id) then raise exception 'Arrival unavailable';end if;
 insert into public.studio_arrival_keys(appointment_id,token_hash,expires_at) values(ap.id,encode(sha256(convert_to(p_arrival,'UTF8')),'hex'),least(now()+interval '2 hours',ap.starts_at+make_interval(mins=>ap.duration_minutes)+interval '2 hours'))
 on conflict(appointment_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at;
end $$;
revoke all on function public.studio_pass_view(text),public.studio_pass_arrival(text,text) from public,anon,authenticated;
grant execute on function public.studio_pass_view(text),public.studio_pass_arrival(text,text) to anon,authenticated;
commit;
