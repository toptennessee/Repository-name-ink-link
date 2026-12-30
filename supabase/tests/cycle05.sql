begin;
insert into auth.users(id) values('a217cb67-707a-44d5-8777-670f466fc211');
insert into public.studio_artists(id,handle,display_name,studio_state,studio_address,consent_reviewed,consent_terms,published) values('a217cb67-707a-44d5-8777-670f466fc211','ink-pass-synthetic','Synthetic Pass Test','TX','Synthetic address',true,'Synthetic reviewed terms',true);
set local role anon;
select public.studio_submit('a217cb67-707a-44d5-8777-670f466fc211',null,'a217cb67-707a-44d5-8777-670f466fc212',jsonb_build_object('message','Synthetic test','_pass_hash',encode(sha256(convert_to(repeat('a',64),'UTF8')),'hex')),'synthetic@example.invalid','[]');
do $$begin
 if public.studio_pass_view(repeat('a',64))->>'decision'<>'pending' then raise exception 'Expected pending';end if;
 begin perform public.studio_pass_view(repeat('b',64));raise exception 'bad token accepted';exception when others then if SQLERRM<>'Pass unavailable' then raise;end if;end;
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
rollback;
