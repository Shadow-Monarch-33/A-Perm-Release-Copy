-- Extend the allowed palette without rewriting notes or changing their lifetime.
alter table public.cuber_status_notes
  drop constraint cuber_status_notes_status_color_check,
  add constraint cuber_status_notes_status_color_check
    check (status_color in ('mint','lavender','sand','rose','ink',
      'red','orange','yellow','lime','teal','sky','blue','purple','pink','slate'));
