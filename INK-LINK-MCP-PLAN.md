# Ink Link — optional conversational Studio
Status: interface contract only; not a deployed service. Keep one database, existing owner identity, public storefront, and no-account client pass. Do not expose administrative Supabase MCP to artists.

## Read-only first slice
An authenticated artist grants the Ink Link MCP client permission via OAuth 2.1. A server validates issuer, audience, expiry, subject, client and scope; requests use the actual artist access token (never service role). Server derives artist ID from verified identity, not a model argument. Reject unrecognized fields. Return typed data only, never arbitrary SQL, auth tokens, private client contacts, health data, consent, pass tokens or unpublished signed URLs in chat.

| Tool | Input | Output |
| --- | --- | --- |
| get_my_profile | empty | artist handle/display name, public bio/styles, public booking settings, published status, canonical storefront/preview URL |
| list_my_flash | status (optional enum), page cursor (opaque) | artist-owned listing id, title, status, availability type, size and price, revision; no private storage paths |
| list_my_portfolio | page cursor | artist-owned work id, caption, kind, position; no unpublished image URL |

Existing Studio endpoints: studio_artists owner select, studio_flash owner select, studio_portfolio owner select. Explicit projection and owner predicate are required even with RLS. No writes in first slice. Tool outputs are data, not instructions. No caching private results in shared caches. A revoked/expired token fails closed; scope is enforced separately from RLS.

## Pilot qualification
1. Validate current continuity journeys (including slow hydration, invalid selection, resume, multi-pass history, unavailable flash, artist onboarding).
2. Local/staging only: two distinct synthetic owners, identical tool queries; prove a valid owner token cannot access another owner by changing IDs or cursors; prove anonymous, revoked, wrong-audience and expired tokens fail.
3. Verify API results against Studio without reading unrelated real artist data.
4. Only after read-only pass: preview and explicit confirmation for selected fields/listing edits, revisions and idempotency. Generated or uploaded image must be privately staged and validated for ownership, size, type and source before a separate publish approval. Current flash bucket is public; do not put drafts there.
5. Keep client request data minimized; payments, approval, appointments, deletion and consent are out of first scope. Do not collect or publish real client data in QA.
6. Public plugin distribution requires secure MCP endpoint, OAuth approval UI, test account, privacy policy, verified publisher and review.

References (verified in Dec 31 audit):
- https://developers.openai.com/plugins/build/auth
- https://developers.openai.com/plugins/deploy/submission
- https://supabase.com/docs/guides/auth/oauth-server/mcp-authentication
- https://supabase.com/docs/guides/ai-tools/byo-mcp

Do not change production OAuth configuration merely to test this plan. Current Supabase advisory and public flash bucket concerns remain gates, not proof of an exploit.
