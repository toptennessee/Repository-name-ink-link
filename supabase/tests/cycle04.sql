begin;
update studio_artists set studio_state='TX',studio_address='Synthetic studio',consent_terms='Synthetic reviewed terms',consent_reviewed=true,pre_care_content='Synthetic prep',aftercare_content='Synthetic care' where id='00000000-0000-4000-8000-000000000001';
set role anon;
select studio_submit('00000000-0000-4000-8000-000000000001',null,'00000000-0000-4000-8000-000000000051','{"message":"Synthetic","structured":{"idea":"Moth","scope":{"knownPlace":"Arm"}},"contact":{"name":"Synthetic Client","email":"qa@example.invalid","appointment_updates":true}}','qa@example.invalid','[]');
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select studio_decide(id,'accepted','Approved') from studio_requests where submission_id='00000000-0000-4000-8000-000000000051';
select studio_confirm_appointment(id,now()+interval '1 hour',120,'Synthetic studio','America/Chicago',true,true) from studio_requests where submission_id='00000000-0000-4000-8000-000000000051';
select studio_confirm_appointment(id,now()+interval '1 hour',120,'Synthetic studio','America/Chicago',true,true) from studio_requests where submission_id='00000000-0000-4000-8000-000000000051';
select studio_arrival_link(id,repeat('a',64)) from studio_appointments;
select studio_arrival_link(id,repeat('b',64)) from studio_appointments;
do $$begin
 if (select count(*) from studio_appointments)<>1 then raise exception 'Duplicate appointment';end if;
 if not exists(select 1 from studio_requests where client_name='Synthetic Client' and updates_consented_at is not null) then raise exception 'Missing client name or consent';end if;
 if (select count(*) from studio_mail_queue where kind='confirmation')<>1 then raise exception 'Duplicate mail';end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$begin
 if exists(select 1 from studio_appointments) or exists(select 1 from studio_consents) then raise exception 'Cross-artist leak';end if;
end $$;
set role anon;
do $$begin
 begin perform 1 from studio_consents;raise exception 'Direct consent leak';exception when insufficient_privilege then null;end;
 begin perform studio_arrival_preview(repeat('a',64));raise exception 'Rotated key still valid';exception when raise_exception then if sqlerrm<>'Arrival link unavailable' then raise;end if;end;
 begin perform studio_arrival_sign(repeat('b',64),'QA','{}',false,'arrival-v1');raise exception 'Incomplete signed record';exception when raise_exception then if sqlerrm<>'Complete every required acknowledgment' then raise;end if;end;
 if public.studio_arrival_preview(repeat('b',64))->>'name'<>'Synthetic Client' then raise exception 'Prefill missing';end if;
end $$;
select studio_arrival_sign(repeat('b',64),'Synthetic Client','{"adult":true,"sober":true,"risks":true,"care":true,"voluntary":true,"disclose":true,"terms":true}',true,'arrival-v1');
do $$begin
 begin perform studio_arrival_preview(repeat('b',64));raise exception 'Consumed key still valid';exception when raise_exception then if sqlerrm<>'Arrival link unavailable' then raise;end if;end;
 begin perform studio_claim_mail();raise exception 'Anonymous queue claim';exception when insufficient_privilege then null;end;
end $$;
reset role;
-- Simulate time passing for test fixture only.
update studio_appointments set starts_at=now()-interval '1 minute';
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select studio_check_consent(id) from studio_appointments;
select studio_finish_appointment(id,'completed') from studio_appointments;
select studio_finish_appointment(id,'completed') from studio_appointments;
do $$begin
 if (select count(*) from studio_mail_queue where kind='aftercare')<>1 or (select count(*) from studio_mail_queue where kind='checkin')<>1 then raise exception 'Idempotent aftercare failed';end if;
 if not exists(select 1 from studio_consents where needs_review and artist_checked_at is not null and snapshot->'clauses'->>'adult' is not null) then raise exception 'Signed evidence missing';end if;
end $$;
reset role;
set role service_role;
do $$declare q jsonb;begin q:=studio_claim_mail();if q->>'kind' is distinct from 'aftercare' then raise exception 'Worker did not claim aftercare';end if;
 perform studio_finish_mail((q->>'id')::uuid,true);
 if studio_claim_mail() is not null then raise exception 'Duplicate or early queue claim';end if;
end $$;
reset role;
rollback;
