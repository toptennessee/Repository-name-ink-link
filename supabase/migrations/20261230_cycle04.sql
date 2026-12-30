begin;
alter table public.studio_artists add column studio_state text check(studio_state ~ '^[A-Z]{2}$'), add column consent_terms text check(length(consent_terms)<=8000), add column consent_reviewed boolean not null default false;
alter table public.studio_requests add column client_name text check(length(client_name)<=120);
create function public.studio_capture_name() returns trigger language plpgsql set search_path='' as $$
begin new.client_name:=nullif(trim(new.brief_payload->'contact'->>'name'),''); return new; end $$;
revoke all on function public.studio_capture_name() from public,anon,authenticated;
create trigger studio_capture_name before insert on public.studio_requests for each row execute function public.studio_capture_name();

create table public.studio_appointments(
 id uuid primary key default gen_random_uuid(), request_id uuid unique not null references public.studio_requests(id) on delete cascade,
 artist_id uuid not null references public.studio_artists(id) on delete cascade,
 status text not null default 'confirmed' check(status in ('confirmed','cancelled','completed')),
 starts_at timestamptz not null, duration_minutes integer not null check(duration_minutes between 1 and 1440),
 address text not null check(length(trim(address)) between 1 and 500),
 time_zone text not null, jurisdiction text not null,
 artist_name text not null, prep text not null default '', aftercare text not null default '',
 terms text not null default '', terms_reviewed boolean not null default false,
 email_verified boolean not null default false, followup boolean not null default false,
 confirmed_at timestamptz not null default now(), completed_at timestamptz,
 check(jurisdiction ~ '^[A-Z]{2}$')
);
create table public.studio_arrival_keys(
 appointment_id uuid primary key references public.studio_appointments(id) on delete cascade,
 token_hash text unique not null check(length(token_hash)=64), expires_at timestamptz not null
);
create table public.studio_consents(
 appointment_id uuid primary key references public.studio_appointments(id) on delete cascade,
 signer_name text not null check(length(trim(signer_name)) between 2 and 120),
 signed_at timestamptz not null default now(), template_version text not null,
 snapshot jsonb not null, needs_review boolean not null,
 artist_checked_at timestamptz
);
create table public.studio_mail_queue(
 id uuid primary key default gen_random_uuid(), appointment_id uuid not null references public.studio_appointments(id) on delete cascade,
 kind text not null check(kind in ('confirmation','prep','arrival','aftercare','checkin')),
 due_at timestamptz not null, expires_at timestamptz not null, state text not null default 'pending' check(state in ('pending','sending','sent','failed','expired','cancelled')),
 claimed_at timestamptz, attempts integer not null default 0, sent_at timestamptz, unique(appointment_id,kind)
);
create index studio_appts_owner on public.studio_appointments(artist_id);
create index studio_mail_due on public.studio_mail_queue(due_at) where state='pending';
alter table public.studio_appointments enable row level security;
alter table public.studio_arrival_keys enable row level security;
alter table public.studio_consents enable row level security;
alter table public.studio_mail_queue enable row level security;
revoke all on public.studio_appointments,public.studio_arrival_keys,public.studio_consents,public.studio_mail_queue from public,anon,authenticated;
grant select on public.studio_appointments,public.studio_consents,public.studio_mail_queue to authenticated;
create policy studio_appointment_owner on public.studio_appointments for select to authenticated using(artist_id=(select auth.uid()));
create policy studio_consent_owner on public.studio_consents for select to authenticated using(exists(select 1 from public.studio_appointments a where a.id=appointment_id and a.artist_id=(select auth.uid())));
create policy studio_mail_owner on public.studio_mail_queue for select to authenticated using(exists(select 1 from public.studio_appointments a where a.id=appointment_id and a.artist_id=(select auth.uid())));
-- All state mutations share the artist lock used by reservation/decision RPCs.
create function public.studio_confirm_appointment(p_request uuid,p_start timestamptz,p_duration integer,p_address text,p_zone text,p_verified boolean,p_followup boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); a public.studio_artists; r public.studio_requests; ap public.studio_appointments; v_id uuid;
begin
 if owner is null then raise exception 'Sign in required';end if;
 select * into a from public.studio_artists where id=owner for update;
 select * into r from public.studio_requests where id=p_request and artist_id=owner;
 if not found or not exists(select 1 from public.studio_decisions where request_id=p_request and status='accepted') then raise exception 'Accept the design first';end if;
 select * into ap from public.studio_appointments where request_id=p_request;
 if found then
  if ap.status='confirmed' and ap.starts_at=p_start and ap.duration_minutes=p_duration and ap.address=trim(p_address) and ap.time_zone=p_zone then return ap.id;end if;
  raise exception 'Appointment already exists; cancel and create a new request for a changed session';
 end if;
 if p_start is null or p_start<=now() or p_duration is null or p_duration not between 1 and 1440 or nullif(trim(p_address),'') is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_zone) or a.studio_state is null or a.studio_state not in ('AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY') then raise exception 'Choose future time, duration, studio address, time zone and state';end if;
 if not a.consent_reviewed or nullif(trim(a.consent_terms),'') is null then raise exception 'Save studio-reviewed consent terms before confirming an appointment';end if;
 if exists(select 1 from public.studio_appointments where artist_id=owner and status='confirmed' and starts_at<p_start+make_interval(mins=>p_duration) and starts_at+make_interval(mins=>duration_minutes)>p_start) then raise exception 'Appointment overlaps an existing session';end if;
 if p_verified and (r.client_email is null or r.updates_consented_at is null) then raise exception 'Email and client opt-in required';end if;
 insert into public.studio_appointments(request_id,artist_id,starts_at,duration_minutes,address,time_zone,jurisdiction,artist_name,prep,aftercare,terms,terms_reviewed,email_verified,followup)
 values(p_request,owner,p_start,p_duration,trim(p_address),p_zone,a.studio_state,a.display_name,coalesce(a.pre_care_content,''),coalesce(a.aftercare_content,a.prep_aftercare,''),coalesce(a.consent_terms,''),a.consent_reviewed and nullif(trim(a.consent_terms),'') is not null,coalesce(p_verified,false),coalesce(p_followup,false)) returning id into v_id;
 update public.studio_decisions set appointment_status='confirmed',scheduled_start=p_start,duration_minutes=p_duration,scheduled_address=trim(p_address) where request_id=p_request;
 if p_verified then
  insert into public.studio_mail_queue(appointment_id,kind,due_at,expires_at) values(v_id,'confirmation',now(),least(p_start,now()+interval '1 hour'));
  if p_start>now()+interval '24 hours' then insert into public.studio_mail_queue(appointment_id,kind,due_at,expires_at) values(v_id,'prep',p_start-interval '24 hours',p_start-interval '2 hours');end if;
  if p_start>now()+interval '2 hours' then insert into public.studio_mail_queue(appointment_id,kind,due_at,expires_at) values(v_id,'arrival',p_start-interval '2 hours',p_start);end if;
 end if;
 return v_id;
end $$;
create function public.studio_arrival_link(p_appointment uuid,p_token text) returns void language plpgsql security definer set search_path='' as $$
declare a public.studio_appointments; owner uuid:=auth.uid();
begin
 if owner is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid arrival link';end if;
 perform 1 from public.studio_artists where id=owner for update;
 select * into a from public.studio_appointments where id=p_appointment and artist_id=owner and status='confirmed' for update;
 if not found or not a.terms_reviewed or now()<a.starts_at-interval '2 hours' or now()>a.starts_at+make_interval(mins=>a.duration_minutes)+interval '2 hours' or exists(select 1 from public.studio_consents where appointment_id=a.id) then raise exception 'Arrival form requires reviewed studio terms and an active appointment within its arrival window';end if;
 insert into public.studio_arrival_keys(appointment_id,token_hash,expires_at) values(a.id,encode(sha256(convert_to(p_token,'UTF8')),'hex'),least(now()+interval '2 hours',a.starts_at+make_interval(mins=>a.duration_minutes)+interval '2 hours'))
 on conflict(appointment_id) do update set token_hash=excluded.token_hash,expires_at=excluded.expires_at;
end $$;
-- A short-lived, high entropy bearer token only reveals a minimal arrival snapshot.
create function public.studio_arrival_preview(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.studio_appointments; r public.studio_requests;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Arrival link unavailable';end if;
 select ap.* into a from public.studio_arrival_keys k join public.studio_appointments ap on ap.id=k.appointment_id where k.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and k.expires_at>now() and ap.status='confirmed';
 if not found or exists(select 1 from public.studio_consents where appointment_id=a.id) then raise exception 'Arrival link unavailable';end if;
 select * into r from public.studio_requests where id=a.request_id;
 return jsonb_build_object('artist',a.artist_name,'state',a.jurisdiction,'starts_at',a.starts_at,'time_zone',a.time_zone,'placement',left(coalesce(r.brief_payload->'structured'->'scope'->>'knownPlace','To confirm'),300),'design',left(coalesce(r.brief_payload->'flash'->>'title',r.brief_payload->'structured'->>'idea','To confirm'),350),'name',coalesce(r.client_name,''),'terms',a.terms,'aftercare',a.aftercare,'version','arrival-v1','clauses',jsonb_build_object('adult','I am at least 18 and have government-issued photo ID for the artist to inspect.','sober','I am able to make an informed decision and am not impaired.','risks','I understand tattooing is permanent and may involve pain, bleeding, infection, allergic reactions and scarring. I can ask questions before proceeding.','disclose','I will disclose relevant health, medication, allergy and skin concerns privately to the artist before proceeding.','care','I have reviewed the studio care information and will ask the artist about anything unclear.','voluntary','I freely consent to discuss and receive the agreed tattoo, and may stop before or during the procedure.','terms','I have read and agree to the studio-supplied terms above.'));
end $$;
create function public.studio_arrival_sign(p_token text,p_name text,p_checks jsonb,p_review boolean,p_version text) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.studio_appointments; k public.studio_arrival_keys; snap jsonb;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_version is distinct from 'arrival-v1' or p_review is null or p_name is null or length(trim(p_name)) not between 2 and 120 or p_checks is null or not (p_checks @> '{"adult":true,"sober":true,"risks":true,"care":true,"voluntary":true,"disclose":true,"terms":true}'::jsonb) then raise exception 'Complete every required acknowledgment';end if;
 -- Lock order matches artist arrival-link issuance / appointment completion.
 select ap.* into a from public.studio_arrival_keys r join public.studio_appointments ap on ap.id=r.appointment_id where r.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');
 if not found then raise exception 'Arrival link unavailable';end if;
 perform 1 from public.studio_artists where id=a.artist_id for update;
 select * into a from public.studio_appointments where id=a.id and status='confirmed' for update;
 if not found then raise exception 'Arrival link unavailable';end if;
 select * into k from public.studio_arrival_keys where appointment_id=a.id and token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and expires_at>now() for update;
 if not found then raise exception 'Arrival link unavailable';end if;
 snap:=public.studio_arrival_preview(p_token);
 insert into public.studio_consents(appointment_id,signer_name,template_version,snapshot,needs_review) values(a.id,trim(p_name),p_version,snap||jsonb_build_object('checks',jsonb_build_object('adult',true,'sober',true,'risks',true,'care',true,'voluntary',true,'disclose',true,'terms',true)),p_review);
 delete from public.studio_arrival_keys where appointment_id=a.id;
 return a.id;
end $$;
create function public.studio_check_consent(p_appointment uuid) returns void language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid();
begin
 if owner is null then raise exception 'Sign in required';end if;
 perform 1 from public.studio_artists where id=owner for update;
 update public.studio_consents c set artist_checked_at=coalesce(artist_checked_at,now()) from public.studio_appointments a where c.appointment_id=a.id and a.id=p_appointment and a.artist_id=owner and a.status='confirmed';
 if not found then raise exception 'Signed consent not found';end if;
end $$;
create function public.studio_finish_appointment(p_appointment uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare a public.studio_appointments; owner uuid:=auth.uid(); r public.studio_requests; next_morning timestamptz;
begin
 if owner is null or p_status is null or p_status not in ('cancelled','completed') then raise exception 'Invalid action';end if;
 perform 1 from public.studio_artists where id=owner for update;
 select * into a from public.studio_appointments where id=p_appointment and artist_id=owner for update;
 if not found then raise exception 'Appointment not found';end if;
 if a.status=p_status then return;end if;
 if a.status<>'confirmed' then raise exception 'Appointment already closed';end if;
 if p_status='completed' and (now()<a.starts_at or not exists(select 1 from public.studio_consents where appointment_id=a.id and artist_checked_at is not null)) then raise exception 'Session must have started; verify signed consent and ID first';end if;
 update public.studio_appointments set status=p_status,completed_at=case when p_status='completed' then now() end where id=a.id;
 update public.studio_decisions set appointment_status=p_status where request_id=a.request_id;
 delete from public.studio_arrival_keys where appointment_id=a.id;
 update public.studio_mail_queue set state='cancelled' where appointment_id=a.id and state='pending';
 select * into r from public.studio_requests where id=a.request_id;
 if p_status='completed' and a.email_verified and r.updates_consented_at is not null and r.client_email is not null then
  insert into public.studio_mail_queue(appointment_id,kind,due_at,expires_at) values(a.id,'aftercare',now(),now()+interval '1 hour') on conflict do nothing;
  if a.followup then next_morning:=((date_trunc('day',now() at time zone a.time_zone)+interval '1 day 9 hours') at time zone a.time_zone);insert into public.studio_mail_queue(appointment_id,kind,due_at,expires_at) values(a.id,'checkin',next_morning,next_morning+interval '3 hours') on conflict do nothing;end if;
 end if;
end $$;
-- Existing release action cannot silently invalidate a confirmed session.
create function public.studio_appointment_decision_guard() returns trigger language plpgsql set search_path='' as $$
begin if old.appointment_status in ('confirmed','completed') and new.status is distinct from old.status then raise exception 'Cancel the confirmed appointment before releasing the design';end if;return new;end $$;
revoke all on function public.studio_appointment_decision_guard() from public,anon,authenticated;
create trigger studio_appointment_decision_guard before update on public.studio_decisions for each row execute function public.studio_appointment_decision_guard();

-- Service-only worker. Expired jobs are never backfilled. Uncertain sends require
-- human review instead of automatic duplicate delivery.
create function public.studio_claim_mail() returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.studio_mail_queue; a public.studio_appointments; r public.studio_requests;
begin
 update public.studio_mail_queue set state='expired' where state='pending' and expires_at<=now();
 update public.studio_mail_queue set state='failed' where state='sending' and claimed_at<now()-interval '5 minutes';
 select m.* into q from public.studio_mail_queue m join public.studio_appointments ap on ap.id=m.appointment_id join public.studio_requests req on req.id=ap.request_id where m.state='pending' and m.due_at<=now() and m.expires_at>now() and ap.email_verified and req.client_email is not null and req.updates_consented_at is not null and ((m.kind in ('confirmation','prep','arrival') and ap.status='confirmed') or (m.kind in ('aftercare','checkin') and ap.status='completed')) order by m.due_at for update of m skip locked limit 1;
 if not found then return null;end if;
 update public.studio_mail_queue set state='sending',claimed_at=now(),attempts=attempts+1 where id=q.id;
 select * into a from public.studio_appointments where id=q.appointment_id;
 select * into r from public.studio_requests where id=a.request_id;
 return jsonb_build_object('id',q.id,'kind',q.kind,'to',r.client_email,'appointment',to_jsonb(a)-'terms');
end $$;
create function public.studio_finish_mail(p_id uuid,p_sent boolean) returns void language plpgsql security definer set search_path='' as $$
begin update public.studio_mail_queue set state=case when p_sent then 'sent' else 'failed' end,sent_at=case when p_sent then now() end where id=p_id and state='sending';end $$;
revoke all on function public.studio_confirm_appointment(uuid,timestamptz,integer,text,text,boolean,boolean),public.studio_arrival_link(uuid,text),public.studio_arrival_preview(text),public.studio_arrival_sign(text,text,jsonb,boolean,text),public.studio_check_consent(uuid),public.studio_finish_appointment(uuid,text),public.studio_claim_mail(),public.studio_finish_mail(uuid,boolean) from public,anon,authenticated;
grant execute on function public.studio_confirm_appointment(uuid,timestamptz,integer,text,text,boolean,boolean),public.studio_arrival_link(uuid,text),public.studio_check_consent(uuid),public.studio_finish_appointment(uuid,text) to authenticated;
grant execute on function public.studio_arrival_preview(text),public.studio_arrival_sign(text,text,jsonb,boolean,text) to anon,authenticated;
grant execute on function public.studio_claim_mail(),public.studio_finish_mail(uuid,boolean) to service_role;
commit;
