-- Dismissal must invalidate the caller's invitation, not just mark it read.
-- This uses the existing friendship lock and notification lifecycle.
create function public.social_decline_invite(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  inviter uuid;
begin
  if viewer is null then return; end if;
  select actor into inviter
  from aperm_social.notifications
  where id=p_id and recipient=viewer and kind='battle_invite';
  if inviter is null then return; end if;

  perform aperm_social.lock_pair(viewer, inviter);
  delete from aperm_social.notifications
  where id=p_id and recipient=viewer and actor=inviter
    and kind='battle_invite' and expires_at>statement_timestamp();
end
$$;

revoke all on function public.social_decline_invite(uuid) from public, anon, authenticated;
grant execute on function public.social_decline_invite(uuid) to authenticated;

-- Actionable inbox rows use the exact same authorized identity/relationship
-- projection as People. This avoids a full profile fetch per notification.
create or replace function public.social_inbox(p_offset integer default 0)
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(v order by ts desc,ni),'[]'::jsonb) from (
    select n.created_at ts,n.id ni,jsonb_build_object(
      'id',n.id,'kind',n.kind,'actor',aperm_social.person(auth.uid(),n.actor),
      'createdAt',n.created_at,'readAt',n.read_at,'roomCode',null,'expiresAt',n.expires_at
    ) v
    from aperm_social.notifications n
    where n.recipient=auth.uid() and not aperm_social.blocked(n.actor,n.recipient)
      and (n.expires_at is null or (n.expires_at>statement_timestamp() and aperm_social.is_friend(n.actor,n.recipient)))
    order by n.created_at desc,n.id limit 20 offset least(greatest(p_offset,0),100000)
  ) r
$$;

revoke all on function public.social_inbox(integer) from public, anon, authenticated;
grant execute on function public.social_inbox(integer) to authenticated;

-- A remote block must invalidate an already-open profile even if the pair
-- had no inbox notifications. Emit only the existing per-owner opaque pulse.
create function aperm_social.signal_social_block() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform aperm_social.signal(new.src);
  perform aperm_social.signal(new.dst);
  return new;
end
$$;
revoke all on function aperm_social.signal_social_block() from public, anon, authenticated;
create trigger social_block_invalidation after insert on aperm_social.blocks
for each row execute function aperm_social.signal_social_block();
