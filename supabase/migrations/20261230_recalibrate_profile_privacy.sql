begin;
-- Studio scheduling/address and reviewed consent defaults are not public artist-profile data.
revoke select on public.studio_artists from public,anon;
grant select(id,handle,display_name,bio,styles,palette,coverup_policy,minimum_amount,currency,booking_note,prep_aftercare,published) on public.studio_artists to anon;
drop policy artist_read on public.studio_artists;
create policy artist_public_read on public.studio_artists for select to anon using(published);
create policy artist_owner_read on public.studio_artists for select to authenticated using(id=(select auth.uid()));
commit;
