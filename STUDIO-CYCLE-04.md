# Cycle 04 setup and guardrails

The production frontend works without email credentials. Calendar downloads and manual sharing are available for confirmed appointments. Calendar files use RFC 5545 UTC timestamps, UTF-8 line folding, escaped values, stable UID, and two display VALARMs (24h and 2h). Import is required; calendar applications may ignore embedded alerts. A Google Calendar template does not carry the VALARMs. No private bearer link, client health data or client name is in the calendar file.

Arrival is an adult-only studio-reviewed electronic acknowledgment, not a universal legal waiver. Choosing a state selects jurisdiction guidance; artists must enter their own reviewed clauses and complete required records separately, including local rules. TX/FL/NY guidance sources are linked in the code; CA/other states require local verification. No minor pathway, ID images, date of birth or detailed health history is collected. A signed form does not independently verify identity or fitness to tattoo. Short-lived token in URL fragment is hashed at rest, rotated by the artist, and consumed on signature. State, terms and plain acknowledgment text are snapshotted. A studio must maintain its own legally required record retention and privacy policies.

## Email activation (not activated automatically)
1. Create a Resend sending-only API key and verify the sending domain.
2. In Supabase Edge Function Secrets, set RESEND_API_KEY, STUDIO_MAIL_FROM (verified sender), and STUDIO_WORKER_SECRET (random secret at least 32 bytes). Never put these in GitHub/browser. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase.
3. Deploy studio-mail with verify_jwt=false (it enforces the separate worker secret). Schedule POST every 5 minutes in Supabase Cron, using Vault for the secret. No public caller is allowed to claim jobs. Example SQL (replace project URL if needed; first create Vault secret named ink_studio_worker_secret through trusted dashboard; never paste actual secret into versioned SQL):

```sql
select cron.schedule('ink-studio-mail','*/5 * * * *',$$
 select net.http_post(
  url:='https://sqwycflwedmhplkgjgdh.supabase.co/functions/v1/studio-mail',
  headers:=jsonb_build_object('Content-Type','application/json','x-studio-worker-secret',
    (select decrypted_secret from vault.decrypted_secrets where name='ink_studio_worker_secret')),
  body:='{}'::jsonb
 );
$$);
```

Enable pg_cron/pg_net/Vault via dashboard if not enabled. Confirm the sender and authorization with a synthetic email you control first. Do not activate until email privacy/consent and production sender are verified. Queue expires stale jobs; no automatic backfill. Claim uses SKIP LOCKED; external send uses stable provider idempotency key, failed/uncertain sends require manual review. A cancellation prevents new queued sends; a send already claimed/in flight could still deliver. No provider credentials or scheduled job required for calendar/arrival workflow. Artist copy is manual calendar sharing, not automated email. No arrival token is sent by email; generate on arrival. Calendar cancellation/rescheduling must be communicated manually; cancel and make a new request for a changed appointment.

Auth configuration: Site URL https://toptennessee.github.io/Repository-name-ink-link/ ; allowed redirect exactly https://toptennessee.github.io/Repository-name-ink-link/studio.html . Keep confirmation enabled; verify dashboard settings and real email redirect separately.

Rollback: revert frontend commit on main, keep additive schema and signed evidence; pause worker schedule if enabled. Do not drop live appointments or consent records.
