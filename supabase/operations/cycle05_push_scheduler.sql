-- Supabase hosted only; Vault secret must be inserted securely before executing.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
revoke all on table net.http_request_queue from public,anon,authenticated;
revoke all on table net._http_response from public,anon,authenticated;
select cron.schedule('ink-studio-push','* * * * *',$$
select net.http_post(url:='https://sqwycflwedmhplkgjgdh.supabase.co/functions/v1/studio-push',
headers:=jsonb_build_object('Content-Type','application/json','x-studio-push-secret',
(select decrypted_secret from vault.decrypted_secrets where name='ink_studio_push_worker_secret')),body:='{}'::jsonb)
where exists(select 1 from public.studio_push_queue where (state='pending' and due_at<=now()) or (state='sending' and claimed_at<now()-interval '5 minutes'))
$$);
-- Pause independently of email: select cron.unschedule('ink-studio-push');
