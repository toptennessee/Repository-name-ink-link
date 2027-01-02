-- Test fixtures only. Execute after Cycle 02 assertions.
begin;
insert into storage.objects(bucket_id,name) values('studio-flash','00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000014.png');
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select studio_save_flash('00000000-0000-4000-8000-000000000014',null,'{"title":"New fixed design","image_path":"00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000014.png","availability_type":"exclusive","status":"available","style":"blackwork","fixed_style":true,"color_mode":"blackwork","fixed_color":true,"fixed_width":3,"fixed_height":5}');
select studio_save_flash('00000000-0000-4000-8000-000000000014',1,'{"title":"Edited fixed design","image_path":"00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000014.png","availability_type":"exclusive","status":"available","style":"blackwork","fixed_style":true,"color_mode":"blackwork","fixed_color":true,"fixed_width":3,"fixed_height":5}');
do $$begin
 if (select revision from studio_flash where id='00000000-0000-4000-8000-000000000014')<>2 then raise exception 'Revision failed';end if;
 begin perform studio_save_flash('00000000-0000-4000-8000-000000000014',1,'{}'); raise exception 'Stale edit accepted';exception when raise_exception then if sqlerrm<>'Listing changed; refresh and retry' then raise;end if;end;
end $$;
set role anon;
do $$begin
 begin perform studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000041','{"message":"old","flash":{"revision":1}}','cycle03-stale','[]');raise exception 'Stale submit accepted';exception when raise_exception then if sqlerrm<>'Flash details changed; reopen the artist page' then raise;end if;end;
 begin perform studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000041','{"message":"wrong","flash":{"revision":2},"structured":{"styleCategory":"realism"}}','cycle03-wrong','[]');raise exception 'Fixed mismatch accepted';exception when raise_exception then if sqlerrm<>'Fixed flash style must be retained' then raise;end if;end;
 begin perform studio_submit('00000000-0000-4000-8000-000000000001',null,'00000000-0000-4000-8000-000000000043','{"message":"bot","website":"filled"}','cycle03-bot','[]');raise exception 'Honeypot request accepted';exception when raise_exception then if sqlerrm<>'Invalid submission' then raise;end if;end;
end $$;
select studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000042','{"message":"Fixed","flash":{"revision":2},"structured":{"styleCategory":"blackwork","colorMode":"blackwork","flashDimensions":{"width":3,"height":5}},"contact":{"email":"synthetic@example.invalid","appointment_updates":true}}','cycle03-client','[]');
-- Simulate a lost acknowledgment after committed exclusive hold. A retry
-- with stale specs must return the same receipt, never insert or change it.
do $$declare first_id uuid; second_id uuid;begin
 first_id:=studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000042','{"message":"retry stale","flash":{"revision":1}}','cycle03-client','[]');
 second_id:=studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000042','{"message":"changed draft","flash":{"revision":2}}','cycle03-client','[]');
 if first_id is distinct from second_id then raise exception 'Duplicate receipt after lost acknowledgement';end if;
 begin perform studio_submit('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000044','{"message":"competing hold","flash":{"revision":2}}','cycle03-other','[]');raise exception 'Competing hold accepted';exception when raise_exception then if sqlerrm<>'Flash is no longer available' then raise;end if;end;
end$$;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$begin
 if (select count(*) from studio_requests where flash_id='00000000-0000-4000-8000-000000000014')<>1 then raise exception 'Lost receipt caused duplicate request';end if;
 if (select count(*) from studio_attachments a join studio_requests r on a.request_id=r.id where r.flash_id='00000000-0000-4000-8000-000000000014')<>1 then raise exception 'Retry duplicated attachments';end if;
 if (select status from studio_flash where id='00000000-0000-4000-8000-000000000014') is distinct from 'requested' then raise exception 'Retry altered original hold';end if;
 if not exists(select 1 from studio_requests where submission_id='00000000-0000-4000-8000-000000000042' and brief_payload->>'message'='Fixed') then raise exception 'Retry changed original brief';end if;
 if not exists(select 1 from studio_requests where submission_id='00000000-0000-4000-8000-000000000042' and client_email='synthetic@example.invalid' and updates_consented_at is not null and brief_payload->'flash'->>'title'='Edited fixed design') then raise exception 'Snapshot or consent missing';end if;
 begin perform studio_save_flash('00000000-0000-4000-8000-000000000014',2,'{}');raise exception 'Active edit accepted';exception when raise_exception then if sqlerrm<>'Resolve active requests before editing this design' then raise;end if;end;
end $$;
select studio_decide(id,'accepted','Design approved') from studio_requests where submission_id='00000000-0000-4000-8000-000000000042';
do $$begin
 if not exists(select 1 from studio_decisions d join studio_requests r on d.request_id=r.id where r.submission_id='00000000-0000-4000-8000-000000000042' and d.status='accepted' and d.appointment_status='unscheduled' and d.scheduled_start is null) then raise exception 'Acceptance scheduled an appointment';end if;
end $$;
reset role;
rollback;
