-- A named account can open Social without creating a public cuber card.
create function public.social_ensure_private() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  existing jsonb;
  handle_key text;
  display text;
begin
  if actor is null then raise exception 'Sign in to open Social.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
  existing := public.social_me();
  if existing is not null then return existing; end if;
  select n.canonical, coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'),''),
    nullif(btrim(u.raw_user_meta_data->>'full_name'),''), n.username)
    into handle_key, display
  from aperm_social.account_usernames n join auth.users u on u.id=n.account_id
  where n.account_id=actor;
  if handle_key is null then return null; end if;
  display := btrim(left(regexp_replace(display, '[[:cntrl:]]', '', 'g'), 60));
  insert into aperm_social.profiles(id, handle, display_name)
    values(actor, handle_key, coalesce(nullif(display,''), handle_key));
  insert into aperm_social.handles(handle, owner_id) values(handle_key, actor);
  return public.social_me();
end $$;

create function public.social_set_discoverable(p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid();
begin
  if actor is null or p_enabled is null then raise exception 'Sign in to edit Social privacy.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
  perform aperm_social.limit_action(actor,'settings',40,3600);
  update aperm_social.profiles set discoverable=p_enabled where id=actor;
  if not found then raise exception 'Open Social before changing discoverability.'; end if;
  return p_enabled;
end $$;

revoke all on function public.social_ensure_private(), public.social_set_discoverable(boolean) from public, anon, authenticated;
grant execute on function public.social_ensure_private(), public.social_set_discoverable(boolean) to authenticated;
