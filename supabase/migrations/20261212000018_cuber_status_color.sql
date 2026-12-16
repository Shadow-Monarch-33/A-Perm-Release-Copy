-- Optional color for the same status note; no backfill and no audience changes.
alter table public.cuber_status_notes add column status_color text
  check (status_color in ('mint','lavender','sand','rose','ink'));

create function public.set_cuber_status_note(p_owner_id uuid, p_note text,
  p_duration_minutes integer, p_status_color text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner_id then
    raise exception 'Sign in to set your status';
  end if;
  -- Pure styling changes don't extend the status's existing lifetime.
  update public.cuber_status_notes set status_color=p_status_color
  where owner_id=p_owner_id and status_note=btrim(p_note)
    and note_duration_minutes=p_duration_minutes and note_expires_at > statement_timestamp();
  if found then return; end if;
  perform public.set_cuber_status_note(p_owner_id, p_note, p_duration_minutes);
  update public.cuber_status_notes set status_color=p_status_color where owner_id=p_owner_id;
end $$;
revoke all on function public.set_cuber_status_note(uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.set_cuber_status_note(uuid,text,integer,text) to authenticated;

create function public.read_cuber_card_with_status_color(p_share_id uuid)
returns table (display_name text, status_note text, activity text, status_color text)
language sql stable security definer set search_path='' as $$
  -- Keep admission and audience rules in the existing projection. No
  -- authorized status text means no color, including on expired notes.
  select p.display_name, p.status_note, p.activity,
    case when nullif(p.status_note,'') is not null then n.status_color end
  from public.read_cuber_card(p_share_id) p
  join public.public_cuber_cards c on c.share_id=p_share_id
  left join public.cuber_status_notes n on n.owner_id=c.owner_id
    and n.note_expires_at > statement_timestamp()
$$;

revoke all on function public.read_cuber_card_with_status_color(uuid) from public,anon,authenticated;
grant execute on function public.read_cuber_card_with_status_color(uuid) to anon,authenticated;

create or replace function public.social_profile(p_handle text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 v uuid:=auth.uid(); p aperm_social.profiles%rowtype; u public.user_profiles%rowtype;
 base jsonb; full_view boolean; show_stats boolean;
begin
 select pp.* into p from aperm_social.handles h join aperm_social.profiles pp on pp.id=h.owner_id where h.handle=lower(trim(p_handle));
 if not found or aperm_social.blocked(v,p.id) or (v is null and p.visibility='private') then return null; end if;
 base:=aperm_social.person(v,p.id); full_view:=aperm_social.can_view(v,p.id); show_stats:=aperm_social.permits(v,p.id,p.stats_audience);
 if full_view then select * into u from public.user_profiles where account_id=p.id; end if;
 return base||jsonb_build_object('bio',coalesce(u.bio,''),'mainMethod',coalesce(u.main_method,''),'favoriteEvent',u.favorite_event,
 'weeklyTarget',case when v=p.id then u.weekly_target end,
 'statusColor',case when aperm_social.permits(v,p.id,p.presence_audience) then
   (select n.status_color from public.cuber_status_notes n where n.owner_id=p.id and n.note_expires_at > statement_timestamp()) end,
 'statusNote',case when aperm_social.permits(v,p.id,p.presence_audience) then aperm_social.live_note(p.id) else '' end,
 'counts',case when aperm_social.permits(v,p.id,p.lists_audience) then
 (select jsonb_object_agg(kind,(select count(*) from aperm_social.member_ids(p.id,kind) m where aperm_social.list_member(v,p.id,m)))
 from unnest(array['friends','followers','following']) kind) end,
 'stats',case when show_stats then aperm_social.stats(p.id) end,
 'calendar',case when aperm_social.permits(v,p.id,p.calendar_audience) then aperm_social.calendar(p.id) end);
end $$;
