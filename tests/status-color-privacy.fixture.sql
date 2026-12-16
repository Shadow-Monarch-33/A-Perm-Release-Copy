-- Execute only on an isolated development DB with migration 18 applied.
begin;
insert into auth.users(id,email) values ('57dd8e0a-4137-4e01-85a2-ee54bde539a8','status-color-fixture@local.test');
select set_config('request.jwt.claim.sub','57dd8e0a-4137-4e01-85a2-ee54bde539a8',true);
select public.set_cuber_status_note(auth.uid(),'Working on PLL',180);
select public.save_cuber_profile_link(auth.uid(),'Fixture');
insert into aperm_social.profiles(id,handle,display_name,visibility,presence_audience)
values(auth.uid(),'fixture_status_color','Fixture','private','only_me');
insert into aperm_social.handles(handle,owner_id) values('fixture_status_color',auth.uid());
create temp table saved_expiry as select note_expires_at,owner_id from public.cuber_status_notes where owner_id=auth.uid();
select public.set_cuber_status_note(auth.uid(),'Working on PLL',180,'ink');
do $$
declare fixture_owner uuid:=auth.uid(); link_id uuid; social jsonb;
begin
 select share_id into strict link_id from public.public_cuber_cards c where c.owner_id=fixture_owner;
 if not exists (select 1 from public.read_cuber_card_with_status_color(link_id) p where p.status_color='ink') then
   raise exception 'Published color missing for owner';
 end if;
 if not exists (select 1 from public.cuber_status_notes n join saved_expiry e using(note_expires_at)
     where n.owner_id=fixture_owner and n.status_note='Working on PLL' and n.note_duration_minutes=180)
 then raise exception 'Pure color edit changed text, duration or expiry'; end if;
 perform set_config('request.jwt.claim.sub','',true);
 if exists (select 1 from public.read_cuber_card_with_status_color(link_id)) then
   raise exception 'Guest saw a private profile';
 end if;
 update aperm_social.profiles set visibility='public' where id=fixture_owner;
 if not exists (select 1 from public.read_cuber_card_with_status_color(link_id) p
   where coalesce(p.status_note,'')='' and p.status_color is null and p.activity='offline') then
   raise exception 'Guest saw restricted status or color on UUID link';
 end if;
 social:=public.social_profile('fixture_status_color');
 if social->>'statusColor' is not null or coalesce(social->>'statusNote','')<>'' then
   raise exception 'Guest saw restricted status or color on Social profile';
 end if;
 perform set_config('request.jwt.claim.sub',fixture_owner::text,true);
 perform public.set_cuber_status_note(fixture_owner,'Working on PLL',180,null);
 if not exists (select 1 from public.cuber_status_notes n join saved_expiry e using(note_expires_at)
     where n.owner_id=fixture_owner and n.status_color is null)
 then raise exception 'Reset did not preserve expiry'; end if;
end $$;
rollback;
