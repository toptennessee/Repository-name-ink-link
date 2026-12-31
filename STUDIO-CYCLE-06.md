# Ink Link · reusable artist hub

Baseline main: 5b248d411ddd235e810b4933aa310f57b0a54efd. The existing studio already has one shared request engine, artist-owned database profiles, flash ownership, RLS, and client intake. This cycle adds the missing reusable portfolio and pricing presentation layer. No production data, backend credentials, ownership, RLS, appointments, passes, or booking logic are changed.

## Onboard an artist without editing UI code

1. Copy the TENNSTABS directory pattern (`artists/tennstabs/artist.json`) to `artists/<handle>/artist.json`. The handle must exactly match the artist's Studio profile. The displayName and bio are preview defaults only; the published database profile controls live identity, bio, preferences, minimum, and routing.
2. Add artist-approved JPEG, PNG or WebP photos into that directory. Only publish artwork/photos the artist has permission to share; no private client records. Example portfolio entry: `{"image":"healed-one.webp","title":"Healed blackwork","type":"healed"}`. Types: healed, fresh, practice, design. Optional logo is a filename in the same folder. Price guide entry: `{"label":"Small work","detail":"Ask for quote"}`. No amounts invented. These are estimates only; live minimum and flash prices remain in Studio.
3. Open `studio.html?profile=<handle>&preview=1` to inspect the config. Preview does not call the backend, accept bookings, or show a fake flash inventory.
4. Artist signs in to Studio, saves and publishes their matching profile, and uploads flash in the Flash panel. Share `studio.html?profile=<handle>` only after verifying it shows the correct artist and opens the correct intake. Exclusive availability, holds, flash photos and prices remain managed in the database, not a static JSON file.
5. Test on a real phone; verify a synthetic request is received by the intended owner before promoting the link. Do not change an established handle without a redirect/migration plan.

TENNSTABS is a pilot config with no provided portfolio or pricing, so those sections are omitted rather than filled with stock work or fictitious amounts. The live database query on Dec 31 found top.tennessee published and no tennstabs row. No alias or ownership assumption was made. Preview is not a live booking page. To activate use a verified TENNSTABS profile or explicitly confirm a migration from the existing profile; no changes to that profile were made.

## No-loss and verification boundaries

- Existing artist profiles without a config still work. Missing, malformed, or slow optional config cannot block the original booking route beyond a bounded five-second fetch.
- Config cannot specify a request destination, private secret, cross-artist gallery path, or an external image. Legitimate flash availability and booking routing are authoritative in Supabase. A missing or mismatched published profile fails closed; general intake remains separate.
- Public configuration and images are intentionally public; no credentials, medical details, or private content belong in them.
- Four new validation tests and eighteen prior unit tests passed locally. Local browser executable failed to launch (missing binary); CI executes both Chromium and WebKit plus existing studio and database regressions. Verify the production smoke job on merge. Real iPhone and timed end-to-end artist onboarding remain pending; the second synthetic config demonstrates code-free variation but is not a measured production onboarding.
- Rollback: revert the frontend commit; no migration or data rollback needed. No client records changed.
