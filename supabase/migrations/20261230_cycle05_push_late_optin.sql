begin;
-- A device opting in after scheduling receives future reminders, not stale backfill.
create function public.studio_push_late_optin() returns trigger language plpgsql security definer set search_path='' as $$
declare ap public.studio_appointments;
begin
 if new.request_id is null then return new;end if;
 select * into ap from public.studio_appointments where request_id=new.request_id and status='confirmed';
 if not found then return new;end if;
 if ap.starts_at>now()+interval '24 hours' then
  insert into public.studio_push_queue(subscription_id,request_id,kind,due_at,expires_at) values(new.id,new.request_id,'prep',ap.starts_at-interval '24 hours',ap.starts_at-interval '2 hours');
 end if;
 if ap.starts_at>now()+interval '2 hours' then
  insert into public.studio_push_queue(subscription_id,request_id,kind,due_at,expires_at) values(new.id,new.request_id,'arrival',ap.starts_at-interval '2 hours',ap.starts_at);
 end if;
 return new;
end $$;
revoke all on function public.studio_push_late_optin() from public,anon,authenticated;
create trigger studio_push_late_optin after insert on public.studio_push_subscriptions for each row execute function public.studio_push_late_optin();
commit;
