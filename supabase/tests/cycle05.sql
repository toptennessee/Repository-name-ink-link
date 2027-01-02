begin;
insert into auth.users(id) values('a217cb67-707a-44d5-8777-670f466fc211');
insert into public.studio_artists(id,handle,display_name,studio_state,studio_address,consent_reviewed,consent_terms,published) values('a217cb67-707a-44d5-8777-670f466fc211','ink-pass-synthetic','Synthetic Pass Test','TX','Synthetic address',true,'Synthetic reviewed terms',true);
set local role anon;
select public.studio_submit('a217cb67-707a-44d5-8777-670f466fc211',null,'a217cb67-707a-44d5-8777-670f466fc212',jsonb_build_object('message','Synthetic test','_pass_hash',encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex')),'synthetic@example.invalid','[]');
do $$begin
 if public.studio_pass_view(repeat('a',64))->>'decision'<>'pending' then raise exception 'Expected pending';end if;
 begin perform public.studio_pass_view(repeat('b',64));raise exception 'bad token accepted';exception when others then if SQLERRM<>'Pass unavailable' then raise;end if;end;
end$$;
do $$begin
 begin perform public.studio_pass_arrival(repeat('a',64),repeat('c',64));raise exception 'Pending request minted arrival key';exception when others then if SQLERRM<>'Arrival unavailable' then raise;end if;end;
 begin perform public.studio_pass_view('short');raise exception 'Malformed capability accepted';exception when others then if SQLERRM<>'Pass unavailable' then raise;end if;end;
 begin perform public.studio_pass_view(null);raise exception 'Null capability accepted';exception when others then if SQLERRM<>'Pass unavailable' then raise;end if;end;
end$$;
reset role;
select set_config('request.jwt.claim.sub','a217cb67-707a-44d5-8777-670f466fc211',true);
select public.studio_decide((select id from public.studio_requests where submission_id='a217cb67-707a-44d5-8777-670f466fc212'),'accepted','Private artist note');
select public.studio_confirm_appointment((select id from public.studio_requests where submission_id='a217cb67-707a-44d5-8777-670f466fc212'),now()+interval '1 hour',60,'Synthetic address','America/Chicago',false,false);
set local role anon;
select public.studio_pass_arrival(repeat('a',64),repeat('c',64));
do $$declare j jsonb:=public.studio_pass_view(repeat('a',64));begin
 if j->>'decision'<>'accepted' or not ((j->'appointment'->>'arrival_ready')::boolean) or j::text like '%Private artist note%' or j::text like '%synthetic@example.invalid%' or public.studio_arrival_preview(repeat('c',64)) is null then raise exception 'Pass isolation or transition failed';end if;
end$$;
-- Deliberately fail transitions, then assert state and capability survive.
select public.studio_pass_arrival(repeat('a',64),repeat('d',64));
do $$declare checks jsonb:='{"adult":true,"sober":true,"risks":true,"care":true,"voluntary":true,"disclose":true,"terms":true}';begin
 begin perform public.studio_arrival_preview(repeat('c',64));raise exception 'Rotated capability still opens';exception when others then if SQLERRM<>'Arrival link unavailable' then raise;end if;end;
 begin perform public.studio_arrival_sign(repeat('d',64),'Synthetic',checks,false,'stale-version');raise exception 'Stale consent accepted';exception when others then if SQLERRM<>'Complete every required acknowledgment' then raise;end if;end;
 begin perform public.studio_arrival_sign(repeat('d',64),'Synthetic',checks-'adult',false,'arrival-v1');raise exception 'Incomplete consent accepted';exception when others then if SQLERRM<>'Complete every required acknowledgment' then raise;end if;end;
 if public.studio_arrival_preview(repeat('d',64)) is null then raise exception 'Failed signature consumed valid key';end if;
 if (public.studio_pass_view(repeat('a',64))->'appointment'->>'signed')::boolean is distinct from false then raise exception 'Failed signature altered pass';end if;
end$$;
reset role;
-- Move only the synthetic appointment outside its arrival window.
update public.studio_appointments set starts_at=now()+interval '3 hours'
where request_id=(select id from public.studio_requests where submission_id='a217cb67-707a-44d5-8777-670f466fc212');
set local role anon;
do $$begin
 if (public.studio_pass_view(repeat('a',64))->'appointment'->>'arrival_ready')::boolean is distinct from false then raise exception 'Early arrival marked ready';end if;
 begin perform public.studio_pass_arrival(repeat('a',64),repeat('e',64));raise exception 'Early arrival issued';exception when others then if SQLERRM<>'Arrival unavailable' then raise;end if;end;
end$$;
reset role;
update public.studio_requests set created_at=now()-interval '1 year 1 day' where submission_id='a217cb67-707a-44d5-8777-670f466fc212';
set local role anon;
do $$begin
 begin perform public.studio_pass_view(repeat('a',64));raise exception 'Expired pass accepted';exception when others then if SQLERRM<>'Pass unavailable' then raise;end if;end;
 begin perform public.studio_pass_arrival(repeat('a',64),repeat('e',64));raise exception 'Expired pass minted arrival';exception when others then if SQLERRM<>'Arrival unavailable' then raise;end if;end;
end$$;
reset role;
rollback;
