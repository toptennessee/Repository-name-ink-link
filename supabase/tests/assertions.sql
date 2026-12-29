do $$
begin
 if (select count(*) from studio_requests where flash_id='00000000-0000-4000-8000-000000000011')<>1 then raise exception 'Exclusive race failed'; end if;
 if (select status from studio_flash where id='00000000-0000-4000-8000-000000000011')<>'requested' then raise exception 'Hold missing'; end if;
end $$;
set role anon;
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000021','{"message":"Repeatable one"}','example-one','[]');
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000022','{"message":"Repeatable two"}','example-two','[]');
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000012','00000000-0000-4000-8000-000000000022','{"message":"Retry"}','example-two','[]');
do $$begin
 begin perform 1 from studio_requests; raise exception 'Anonymous contact leakage'; exception when insufficient_privilege then null; end;
 begin update studio_flash set status='available'; raise exception 'Anonymous mutation'; exception when insufficient_privilege then null; end;
 end $$;
reset role;
do $$begin
 if (select count(*) from studio_requests where flash_id='00000000-0000-4000-8000-000000000012')<>2 then raise exception 'Repeatable or idempotency failed';end if;
 if (select status from studio_flash where id='00000000-0000-4000-8000-000000000012')<>'available' then raise exception 'Repeatable locked';end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$begin
 if exists(select 1 from studio_requests) or exists(select 1 from studio_attachments) or exists(select 1 from studio_decisions) then raise exception 'Cross artist private leakage';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
select studio_decide(id,'discussing','Discuss size') from studio_requests where flash_id='00000000-0000-4000-8000-000000000011';
select studio_decide(id,'accepted','Accepted') from studio_requests where flash_id='00000000-0000-4000-8000-000000000011';
do $$begin if (select status from studio_flash where id='00000000-0000-4000-8000-000000000011')<>'reserved' then raise exception 'Accept failed';end if;end $$;
select studio_decide(id,'declined','Released') from studio_requests where flash_id='00000000-0000-4000-8000-000000000011';
do $$begin if (select status from studio_flash where id='00000000-0000-4000-8000-000000000011')<>'available' then raise exception 'Release failed';end if;end $$;
reset role;
set role anon;
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000033','{"message":"Expiry"}','example-expiry','[]');
reset role;
update studio_flash set hold_until=now()-interval '1 hour' where id='00000000-0000-4000-8000-000000000011';
set role anon;
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000034','{"message":"New after expiry"}','example-new','[]');
reset role;
do $$begin
 if (select d.status from studio_decisions d join studio_requests r on r.id=d.request_id where r.submission_id='00000000-0000-4000-8000-000000000033')<>'declined' then raise exception 'Expiry failed';end if;
end $$;
