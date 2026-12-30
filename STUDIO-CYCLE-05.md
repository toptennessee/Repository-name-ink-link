# Cycle 05 — private pass and installable shell checkpoint

Baseline main: 1b765e508bc8464b0ae0499b677d15f5d8df2d83 (Cycle 04 mail receipt fix). Existing database and booking workflow preserved.

## Delivered in this checkpoint
- Manifest and original icon assets for Studio and client Pass; scope and start URLs are relative to GitHub Pages project root. Service worker network-first static shell only, versioned cache, no API traffic, query URLs, or private request data in CacheStorage. A disconnected shell is not an offline booking engine.
- New request submission generates a cryptographically random 256-bit pass capability; only digest is persisted, the original brief remains intact. Link uses a fragment instead of a query parameter and is removed from URL after read. One latest pass saved locally, with copy and forget controls. Save the private link; installation or storage clearing can lose it. Existing requests have no pass until a migration/reissue mechanism is designed.
- A narrowly projected DB RPC returns only decision and appointment info, not contact, artist-only notes, clinical details, attachments or signed records. Token expires one year after submission; possession grants access. The pass polls while visible every 20 seconds, not WebSocket realtime. Arrival form may be minted during the existing two-hour window; minting replaces a prior arrival link, and signing still consumes it. Artists must verify ID and consent separately.
- Calendar download with existing alarms (calendar import and alarm handling are platform dependent), aftercare shown when session completed, no false promise of calendar auto-installation.
- Mobile bottom navigation provides anchor access to Today, Requests, Flash, Studio while preserving all sections and existing artist controls. Today shows today's confirmed sessions and pending/discussing count. It is not yet a fully separate screen architecture or optimistic drawer workflow.

## Verification and remaining gates
- Live migration applied and synthetic transaction rolled back after checking pending → accepted → appointment with arrival-ready state, invalid-token rejection and exclusion of private artist note/contact. Prior data untouched.
- Eight targeted Node checks passed. Local Playwright executable unavailable (missing /usr/lib/chromium/chromium); mock browser suite expanded without removing assertions, GitHub Actions must verify Chromium and WebKit, physical iPhone testing pending.
- Push delivery is not active: no VAPID secrets, subscription registration or dispatcher are configured. Do not silently call a pass or a calendar reminder a push message. Email remains restricted to Resend pilot until a verified sender domain; scheduler remains paused. No alert channel guarantees delivery.
- Rollback frontend by reverting this commit; additive SQL may remain safely in place. Do not drop signed records or request rows. No real client data is used in tests.
