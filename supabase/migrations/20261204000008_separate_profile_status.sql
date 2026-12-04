-- A status can be saved before publishing or kept after revoking a link.
create table public.cuber_status_notes (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  status_note text not null check (char_length(status_note) between 1 and 60),
  note_expires_at timestamptz not null,
  note_duration_minutes integer not null check (note_duration_minutes between 1 and 43200)
);
alter table public.cuber_status_notes enable row level security;
alter table public.cuber_status_notes force row level security;
revoke all on public.cuber_status_notes from public, anon, authenticated;
grant select on public.cuber_status_notes to authenticated;
create policy read_own_status_note on public.cuber_status_notes
  for select to authenticated using (owner_id = (select auth.uid()));

insert into public.cuber_status_notes (owner_id, status_note, note_expires_at, note_duration_minutes)
select owner_id, status_note, note_expires_at, note_duration_minutes
from public.public_cuber_cards
where status_note <> '' and note_expires_at > statement_timestamp();

create function public.set_cuber_status_note(p_owner_id uuid, p_note text, p_duration_minutes integer)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  note text := coalesce(btrim(p_note), '');
begin
  if viewer is null or viewer is distinct from p_owner_id then
    raise exception 'Sign in to set your status';
  end if;
  if note = '' then
    delete from public.cuber_status_notes where owner_id = viewer;
    return;
  end if;
  if char_length(note) > 60 or p_duration_minutes is null or p_duration_minutes not between 1 and 43200 then
    raise exception 'Invalid status text or duration';
  end if;
  insert into public.cuber_status_notes (owner_id, status_note, note_expires_at, note_duration_minutes)
  values (viewer, note, statement_timestamp() + make_interval(mins => p_duration_minutes), p_duration_minutes)
  on conflict (owner_id) do update set status_note = excluded.status_note,
    note_expires_at = excluded.note_expires_at, note_duration_minutes = excluded.note_duration_minutes;
end
$$;

create function public.save_cuber_profile_link(p_owner_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  display text := coalesce(btrim(p_name), '');
  id uuid;
begin
  if viewer is null or viewer is distinct from p_owner_id then
    raise exception 'Sign in to publish a profile';
  end if;
  if char_length(display) not between 1 and 60 then
    raise exception 'Invalid public name';
  end if;
  insert into public.public_cuber_cards (owner_id, display_name) values (viewer, display)
  on conflict (owner_id) do update set display_name = excluded.display_name
  returning share_id into id;
  return id;
end
$$;

-- Keep older callers compatible without restoring note visibility after Clear.
create or replace function public.save_cuber_card_with_duration(p_name text, p_note text, p_duration_minutes integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  id uuid;
begin
  id := public.save_cuber_profile_link(viewer, p_name);
  if not exists (
    select 1 from public.cuber_status_notes
    where owner_id = viewer and status_note = btrim(p_note)
      and note_duration_minutes = p_duration_minutes and note_expires_at > statement_timestamp()
  ) then
    perform public.set_cuber_status_note(viewer, p_note, p_duration_minutes);
  end if;
  return id;
end
$$;

create or replace function public.save_cuber_card(p_name text, p_note text)
returns uuid language sql security definer set search_path = '' as $$
  select public.save_cuber_card_with_duration(p_name, p_note, 1440)
$$;

alter table public.cuber_activity_preferences drop constraint cuber_activity_preferences_mode_check;
alter table public.cuber_activity_preferences add constraint cuber_activity_preferences_mode_check
  check (mode in ('automatic', 'online', 'idle', 'away', 'dnd', 'invisible'));

create or replace function public.set_cuber_activity(p_owner_id uuid, p_mode text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null or viewer is distinct from p_owner_id then
    raise exception 'Sign in to set your activity';
  end if;
  if p_mode is null or p_mode not in ('automatic', 'online', 'idle', 'away', 'dnd', 'invisible') then
    raise exception 'Invalid activity mode';
  end if;
  insert into public.cuber_activity_preferences (owner_id, mode)
  values (viewer, p_mode)
  on conflict (owner_id) do update set mode = excluded.mode;
  update public.public_cuber_cards set
    last_seen_at = statement_timestamp(), last_input_at = statement_timestamp()
  where owner_id = viewer;
end
$$;

-- No IDs, private profile details, or Invisible flag in the public response.
create or replace function public.read_cuber_card(p_share_id uuid)
returns table (display_name text, status_note text, activity text)
language sql stable security definer set search_path = '' as $$
  select c.display_name,
    case when n.note_expires_at > statement_timestamp() then n.status_note else '' end,
    case
      when p.mode = 'invisible' or c.last_seen_at is null or c.last_seen_at <= statement_timestamp() - interval '2 minutes' then 'offline'
      when p.mode in ('online', 'idle', 'away', 'dnd') then p.mode
      when c.last_input_at is null or c.last_input_at <= statement_timestamp() - interval '5 minutes' then 'idle'
      else 'online'
    end
  from public.public_cuber_cards c
  left join public.cuber_activity_preferences p on p.owner_id = c.owner_id
  left join public.cuber_status_notes n on n.owner_id = c.owner_id
  where c.share_id = p_share_id
$$;

revoke all on function public.set_cuber_status_note(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.save_cuber_profile_link(uuid, text) from public, anon, authenticated;
grant execute on function public.set_cuber_status_note(uuid, text, integer) to authenticated;
grant execute on function public.save_cuber_profile_link(uuid, text) to authenticated;
