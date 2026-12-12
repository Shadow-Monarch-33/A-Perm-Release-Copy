-- Return only the information the topbar needs for a 9+ badge.
create index notes_unread_recipient on aperm_social.notifications(recipient) where read_at is null;

create function public.social_unread_count() returns integer
language sql stable security definer set search_path='' as $$
 select count(*)::integer from (
   select 1 from aperm_social.notifications n
   where n.recipient=auth.uid() and n.read_at is null
     and not aperm_social.blocked(n.actor,n.recipient)
     and (n.expires_at is null or (n.expires_at > statement_timestamp() and aperm_social.is_friend(n.actor,n.recipient)))
   limit 10
 ) pending
$$;
revoke all on function public.social_unread_count() from public,anon,authenticated;
grant execute on function public.social_unread_count() to authenticated;
