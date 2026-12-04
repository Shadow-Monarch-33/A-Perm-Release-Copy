alter table public.public_cuber_cards
  add column note_duration_minutes integer not null default 1440
  check (note_duration_minutes between 1 and 43200);

create function public.save_cuber_card_with_duration(p_name text, p_note text, p_duration_minutes integer)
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
  if p_duration_minutes is null or p_duration_minutes not between 1 and 43200 then
    raise exception 'Status duration must be between 1 minute and 30 days';
  end if;

  insert into public.public_cuber_cards (owner_id, display_name, status_note, note_expires_at, note_duration_minutes)
  values (viewer, display, note, case when note <> ''
    then statement_timestamp() + make_interval(mins => p_duration_minutes) end, p_duration_minutes)
  on conflict (owner_id) do update set
    display_name = excluded.display_name,
    status_note = excluded.status_note,
    note_duration_minutes = excluded.note_duration_minutes,
    note_expires_at = case
      when public.public_cuber_cards.status_note = excluded.status_note
        and public.public_cuber_cards.note_duration_minutes = excluded.note_duration_minutes
        and public.public_cuber_cards.note_expires_at > statement_timestamp()
      then public.public_cuber_cards.note_expires_at
      else excluded.note_expires_at
    end
  returning share_id into saved_id;
  return saved_id;
end
$$;
revoke all on function public.save_cuber_card_with_duration(text, text, integer) from public, anon, authenticated;
grant execute on function public.save_cuber_card_with_duration(text, text, integer) to authenticated;
