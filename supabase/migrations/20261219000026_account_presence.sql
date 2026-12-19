-- Private, disposable presence. No direct client access, even for the owner.
create table aperm_social.account_presence (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null,
  last_input_at timestamptz not null
);
alter table aperm_social.account_presence enable row level security;
alter table aperm_social.account_presence force row level security;
revoke all on aperm_social.account_presence from public, anon, authenticated, service_role;

create function public.pulse_account_presence(p_input_age_seconds integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  seen timestamptz := statement_timestamp();
begin
  if actor is null then
    raise exception 'Sign in to update presence' using errcode = '42501';
  end if;
  if p_input_age_seconds is null or p_input_age_seconds not between 0 and 3600 then
    raise exception 'Invalid input age' using errcode = '22023';
  end if;

  insert into aperm_social.account_presence as prior (owner_id, last_seen_at, last_input_at)
  values (actor, seen, seen - make_interval(secs => p_input_age_seconds))
  on conflict (owner_id) do update set
    last_seen_at = excluded.last_seen_at,
    last_input_at = greatest(prior.last_input_at, excluded.last_input_at)
  where prior.last_seen_at <= excluded.last_seen_at - interval '10 seconds';
end
$$;
revoke all on function public.pulse_account_presence(integer) from public, anon, authenticated, service_role;
grant execute on function public.pulse_account_presence(integer) to authenticated;

-- The existing projections still gate this internal helper by audience and
-- relationship. An old client can keep presence alive after a new one closes.
create or replace function aperm_social.activity(o uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when p.mode = 'invisible' or (h.owner_id is null and c.owner_id is null) then 'offline'
    when p.mode in ('online','idle','away','dnd') then p.mode
    when coalesce(h.last_input_at, c.last_input_at) > statement_timestamp() - interval '5 minutes' then 'online'
    else 'idle'
  end
  from (select o as owner_id) subject
  left join public.cuber_activity_preferences p using (owner_id)
  left join aperm_social.account_presence h on h.owner_id = o
    and h.last_seen_at > statement_timestamp() - interval '2 minutes'
  left join public.public_cuber_cards c on c.owner_id = o and h.owner_id is null
    and c.last_seen_at > statement_timestamp() - interval '2 minutes'
$$;
revoke all on function aperm_social.activity(uuid) from public, anon, authenticated, service_role;
