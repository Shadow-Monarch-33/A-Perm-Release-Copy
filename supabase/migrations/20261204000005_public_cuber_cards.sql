-- Opt-in public cards are deliberately separate from private profile rows and avatars.
create table public.public_cuber_cards (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  share_id uuid not null unique default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 60),
  status_note text not null default '' check (char_length(status_note) <= 60),
  note_expires_at timestamptz,
  last_seen_at timestamptz,
  last_input_at timestamptz
);

alter table public.public_cuber_cards enable row level security;
alter table public.public_cuber_cards force row level security;
revoke all on public.public_cuber_cards from public, anon, authenticated;
grant select on public.public_cuber_cards to authenticated;
create policy read_own_card on public.public_cuber_cards for select to authenticated
  using (owner_id = (select auth.uid()));

create function public.save_cuber_card(p_name text, p_note text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  display text := nullif(btrim(p_name), '');
  note text := coalesce(btrim(p_note), '');
  saved_id uuid;
begin
  if viewer is null then
    raise exception 'Sign in to publish a profile';
  end if;
  if display is null or char_length(display) > 60 or char_length(note) > 60 then
    raise exception 'Display name and status must fit within 60 characters';
  end if;
  insert into public.public_cuber_cards (owner_id, display_name, status_note, note_expires_at)
  values (viewer, display, note, case when note <> '' then statement_timestamp() + interval '24 hours' end)
  on conflict (owner_id) do update set
    display_name = excluded.display_name,
    status_note = excluded.status_note,
    note_expires_at = case
      when public.public_cuber_cards.status_note = excluded.status_note
        and public.public_cuber_cards.note_expires_at > statement_timestamp()
        then public.public_cuber_cards.note_expires_at
      else excluded.note_expires_at
    end
  returning share_id into saved_id;
  return saved_id;
end
$$;

create function public.unpublish_cuber_card(p_share_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  with removed as (
    delete from public.public_cuber_cards
    where owner_id = (select auth.uid()) and share_id = p_share_id
    returning 1
  )
  select exists (select 1 from removed)
$$;

create function public.pulse_cuber_card(p_share_id uuid, p_input_age_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.public_cuber_cards set
    last_seen_at = statement_timestamp(),
    last_input_at = greatest(last_input_at,
      statement_timestamp() - make_interval(secs => greatest(0, least(3600, p_input_age_seconds))))
  where owner_id = (select auth.uid()) and share_id = p_share_id
    and (last_seen_at is null or last_seen_at <= statement_timestamp() - interval '10 seconds');
  return exists (
    select 1 from public.public_cuber_cards
    where owner_id = (select auth.uid()) and share_id = p_share_id
  );
end
$$;

-- No account IDs, emails, exact activity times, avatars, or other private fields are returned.
create function public.read_cuber_card(p_share_id uuid)
returns table (display_name text, status_note text, activity text)
language sql stable security definer set search_path = '' as $$
  select c.display_name,
    case when c.note_expires_at > statement_timestamp() then c.status_note else '' end,
    case
      when c.last_seen_at is null or c.last_seen_at <= statement_timestamp() - interval '2 minutes' then 'offline'
      when c.last_input_at is null or c.last_input_at <= statement_timestamp() - interval '5 minutes' then 'idle'
      else 'online'
    end
  from public.public_cuber_cards c
  where c.share_id = p_share_id
$$;

revoke all on function public.save_cuber_card(text, text) from public, anon, authenticated;
revoke all on function public.unpublish_cuber_card(uuid) from public, anon, authenticated;
revoke all on function public.pulse_cuber_card(uuid, integer) from public, anon, authenticated;
revoke all on function public.read_cuber_card(uuid) from public, anon, authenticated;
grant execute on function public.save_cuber_card(text, text) to authenticated;
grant execute on function public.unpublish_cuber_card(uuid) to authenticated;
grant execute on function public.pulse_cuber_card(uuid, integer) to authenticated;
grant execute on function public.read_cuber_card(uuid) to anon, authenticated;
