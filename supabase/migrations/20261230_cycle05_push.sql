begin;
-- No direct client table access. Capability/owner RPCs enforce ownership.
create table public.studio_push_subscriptions(
 id uuid primary key default gen_random_uuid(),
 artist_id uuid references public.studio_artists(id) on delete cascade,
 request_id uuid references public.studio_requests(id) on delete cascade,
 endpoint text unique not null check(length(endpoint) between 20 and 2048),
 p256dh text not null check(p256dh ~ '^[A-Za-z0-9_-]{87}$'),
 auth_secret text not null check(auth_secret ~ '^[A-Za-z0-9_-]{22}$'),
 created_at timestamptz not null default now(),
 check((artist_id is null)<>(request_id is null))
);
create table public.studio_push_queue(
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.studio_push_subscriptions(id) on delete cascade,
 request_id uuid not null references public.studio_requests(id) on delete cascade,
 kind text not null check(kind in ('request','decision','confirmed','prep','arrival','consent','completed','cancelled')),
 due_at timestamptz not null default now(),
 expires_at timestamptz not null,
 state text not null default 'pending' check(state in ('pending','sending','sent','failed','expired','cancelled')),
 claimed_at timestamptz
);
create index studio_push_artist on public.studio_push_subscriptions(artist_id);
create index studio_push_request on public.studio_push_subscriptions(request_id);
create index studio_push_due on public.studio_push_queue(due_at) where state='pending';
alter table public.studio_push_subscriptions enable row level security;
alter table public.studio_push_queue enable row level security;
revoke all on public.studio_push_subscriptions,public.studio_push_queue from public,anon,authenticated;

-- Exact HTTPS push-provider host allowlist, no userinfo/port/fragment/redirect.
create function public.studio_push_endpoint_ok(p text) returns boolean language sql immutable set search_path='' as $$
 select coalesce(p ~ '^https://(fcm[.]googleapis[.]com|updates[.]push[.]services[.]mozilla[.]com|web[.]push[.]apple[.]com|[a-z0-9-]+[.]push[.]apple[.]com)/[A-Za-z0-9_./~%+=?&:-]+$' and length(p)<=2048,false)
$$;
create function public.studio_push_register(p_token text,p_endpoint text,p_p256dh text,p_auth text) returns void language plpgsql security definer set search_path='' as $$
declare aid uuid; rid uuid; existing public.studio_push_subscriptions;
begin
 if not public.studio_push_endpoint_ok(p_endpoint) or p_p256dh is null or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth is null or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Invalid push subscription';end if;
 if p_token is null then
  aid:=auth.uid();if aid is null or not exists(select 1 from public.studio_artists where id=aid) then raise exception 'Artist sign-in required';end if;
  perform 1 from public.studio_artists where id=aid for update;
 else
  if p_token !~ '^[0-9a-f]{64}$' then raise exception 'Pass unavailable';end if;
  select id into rid from public.studio_requests where pass_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and created_at>now()-interval '1 year' for update;
  if not found then raise exception 'Pass unavailable';end if;
 end if;
 select * into existing from public.studio_push_subscriptions where endpoint=p_endpoint for update;
 if found then
  if existing.artist_id is distinct from aid or existing.request_id is distinct from rid then raise exception 'Subscription is already associated with another identity';end if;
  update public.studio_push_subscriptions set p256dh=p_p256dh,auth_secret=p_auth where id=existing.id;
 else
  if (select count(*) from public.studio_push_subscriptions s where (aid is not null and s.artist_id=aid) or (rid is not null and s.request_id=rid))>=8 then raise exception 'Device limit reached';end if;
  insert into public.studio_push_subscriptions(artist_id,request_id,endpoint,p256dh,auth_secret) values(aid,rid,p_endpoint,p_p256dh,p_auth);
 end if;
end $$;
create function public.studio_push_remove(p_token text,p_endpoint text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_token is null then
  if auth.uid() is null then raise exception 'Artist sign-in required';end if;
  delete from public.studio_push_subscriptions where endpoint=p_endpoint and artist_id=auth.uid();
 else
  if p_token !~ '^[0-9a-f]{64}$' then raise exception 'Pass unavailable';end if;
  delete from public.studio_push_subscriptions s using public.studio_requests r where s.endpoint=p_endpoint and s.request_id=r.id and r.pass_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');
 end if;
end $$;
create function public.studio_push_enqueue(p_request uuid,p_artist uuid,p_kind text,p_due timestamptz,p_expiry timestamptz,p_artist_target boolean) returns void language sql security definer set search_path='' as $$
 insert into public.studio_push_queue(subscription_id,request_id,kind,due_at,expires_at)
 select s.id,p_request,p_kind,p_due,p_expiry from public.studio_push_subscriptions s
 where (p_artist_target and s.artist_id=p_artist) or (not p_artist_target and s.request_id=p_request)
$$;
create function public.studio_push_event() returns trigger language plpgsql security definer set search_path='' as $$
declare aid uuid; rid uuid;
begin
 if TG_TABLE_NAME='studio_requests' then
  perform public.studio_push_enqueue(new.id,new.artist_id,'request',now(),now()+interval '1 hour',true);
 elsif TG_TABLE_NAME='studio_decisions' then
  if new.status is distinct from old.status then
   select artist_id into aid from public.studio_requests where id=new.request_id;
   perform public.studio_push_enqueue(new.request_id,aid,'decision',now(),now()+interval '1 day',false);
  end if;
 elsif TG_TABLE_NAME='studio_appointments' then
  if TG_OP='INSERT' then
   perform public.studio_push_enqueue(new.request_id,new.artist_id,'confirmed',now(),least(new.starts_at,now()+interval '1 day'),false);
   if new.starts_at>now()+interval '24 hours' then perform public.studio_push_enqueue(new.request_id,new.artist_id,'prep',new.starts_at-interval '24 hours',new.starts_at-interval '2 hours',false);end if;
   if new.starts_at>now()+interval '2 hours' then perform public.studio_push_enqueue(new.request_id,new.artist_id,'arrival',new.starts_at-interval '2 hours',new.starts_at,false);end if;
  elsif new.status is distinct from old.status and new.status in ('cancelled','completed') then
   update public.studio_push_queue set state='cancelled' where request_id=new.request_id and state='pending' and kind in ('confirmed','prep','arrival');
   perform public.studio_push_enqueue(new.request_id,new.artist_id,new.status,now(),now()+interval '1 day',false);
  end if;
 elsif TG_TABLE_NAME='studio_consents' then
  select artist_id,request_id into aid,rid from public.studio_appointments where id=new.appointment_id;
  perform public.studio_push_enqueue(rid,aid,'consent',now(),now()+interval '1 hour',true);
 end if;
 return new;
end $$;
create trigger studio_push_event_request after insert on public.studio_requests for each row execute function public.studio_push_event();
create trigger studio_push_event_decision after update on public.studio_decisions for each row execute function public.studio_push_event();
create trigger studio_push_event_appointment after insert or update on public.studio_appointments for each row execute function public.studio_push_event();
create trigger studio_push_event_consent after insert on public.studio_consents for each row execute function public.studio_push_event();
create function public.studio_push_claim() returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.studio_push_queue; s public.studio_push_subscriptions;
begin
 update public.studio_push_queue set state='expired' where state='pending' and expires_at<=now();
 update public.studio_push_queue set state='failed' where state='sending' and claimed_at<now()-interval '5 minutes';
 select * into q from public.studio_push_queue where state='pending' and due_at<=now() and expires_at>now() order by due_at for update skip locked limit 1;
 if not found then return null;end if;
 select * into s from public.studio_push_subscriptions where id=q.subscription_id;
 if not found then return null;end if;
 update public.studio_push_queue set state='sending',claimed_at=now() where id=q.id;
 return jsonb_build_object('id',q.id,'kind',q.kind,'artist',s.artist_id is not null,'request_id',q.request_id,'endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth_secret);
end $$;
create function public.studio_push_finish(p_id uuid,p_status text) returns void language plpgsql security definer set search_path='' as $$
begin
 if p_status='gone' then delete from public.studio_push_subscriptions where id=(select subscription_id from public.studio_push_queue where id=p_id and state='sending');
 elsif p_status in ('sent','failed') then update public.studio_push_queue set state=p_status where id=p_id and state='sending';
 else raise exception 'Invalid receipt';end if;
end $$;
revoke all on function public.studio_push_endpoint_ok(text),public.studio_push_register(text,text,text,text),public.studio_push_remove(text,text),public.studio_push_enqueue(uuid,uuid,text,timestamptz,timestamptz,boolean),public.studio_push_event(),public.studio_push_claim(),public.studio_push_finish(uuid,text) from public,anon,authenticated;
grant execute on function public.studio_push_register(text,text,text,text),public.studio_push_remove(text,text) to anon,authenticated;
grant execute on function public.studio_push_claim(),public.studio_push_finish(uuid,text) to service_role;
commit;
