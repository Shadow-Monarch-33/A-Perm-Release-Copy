-- Availability is a private account preference, including before publishing.
create table public.cuber_activity_preferences (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  mode text not null check (mode in ('automatic', 'online', 'idle', 'away'))
);
alter table public.cuber_activity_preferences enable row level security;
alter table public.cuber_activity_preferences force row level security;
revoke all on public.cuber_activity_preferences from public, anon, authenticated;
grant select on public.cuber_activity_preferences to authenticated;
create policy read_own_activity_preference on public.cuber_activity_preferences
  for select to authenticated using (owner_id = (select auth.uid()));

create function public.set_cuber_activity(p_owner_id uuid, p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null or viewer is distinct from p_owner_id then
    raise exception 'Sign in to set your activity';
  end if;
  if p_mode is null or p_mode not in ('automatic', 'online', 'idle', 'away') then
    raise exception 'Invalid activity mode';
  end if;
  insert into public.cuber_activity_preferences (owner_id, mode)
  values (viewer, p_mode)
  on conflict (owner_id) do update set mode = excluded.mode;
  -- Choosing a status is itself activity. Existing opt-in still controls sharing.
  update public.public_cuber_cards set
    last_seen_at = statement_timestamp(), last_input_at = statement_timestamp()
  where owner_id = viewer;
end
$$;
revoke all on function public.set_cuber_activity(uuid, text) from public, anon, authenticated;
grant execute on function public.set_cuber_activity(uuid, text) to authenticated;

-- The unlisted public endpoint still returns only the same three fields.
create or replace function public.read_cuber_card(p_share_id uuid)
returns table (display_name text, status_note text, activity text)
language sql stable security definer set search_path = '' as $$
  select c.display_name,
    case when c.note_expires_at > statement_timestamp() then c.status_note else '' end,
    case
      when c.last_seen_at is null or c.last_seen_at <= statement_timestamp() - interval '2 minutes' then 'offline'
      when p.mode in ('online', 'idle', 'away') then p.mode
      when c.last_input_at is null or c.last_input_at <= statement_timestamp() - interval '5 minutes' then 'idle'
      else 'online'
    end
  from public.public_cuber_cards c
  left join public.cuber_activity_preferences p on p.owner_id = c.owner_id
  where c.share_id = p_share_id
$$;
