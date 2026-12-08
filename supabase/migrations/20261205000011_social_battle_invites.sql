create or replace function public.social_battle_bridge(actor_id uuid, subject_id uuid, action text, room text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare peer uuid; notice aperm_social.notifications%rowtype;
begin
 if action in ('read','consume') then
   select * into notice from aperm_social.notifications n where n.id=subject_id and n.recipient=actor_id and n.kind='battle_invite';
   peer:=notice.actor;
 else peer:=subject_id;
 end if;
 if peer is null or peer=actor_id then raise exception 'Invitation unavailable'; end if;
 perform aperm_social.lock_pair(actor_id,peer);
 if not aperm_social.is_friend(actor_id,peer) or aperm_social.blocked(actor_id,peer) then raise exception 'Invitation unavailable'; end if;
 if action='prepare' then
   perform aperm_social.limit_action(actor_id,'battle_send',8,300);
   return '{}'::jsonb;
 elsif action='send' and room ~ '^[A-Z0-9]{6}$' then
   if exists(select 1 from aperm_social.notifications n where n.recipient=peer and n.actor=actor_id and n.kind='battle_invite' and n.expires_at>clock_timestamp()) then
     raise exception 'An invitation is already active';
   end if;
   return jsonb_build_object('id',aperm_social.notice(peer,actor_id,'battle_invite',room,clock_timestamp()+interval '10 minutes'));
 elsif action in ('read','consume') then
   select * into notice from aperm_social.notifications n where n.id=subject_id and n.recipient=actor_id and n.kind='battle_invite' and n.expires_at>clock_timestamp() and n.room_code is not null;
   if not found then raise exception 'Invitation unavailable'; end if;
   if action='read' then perform aperm_social.limit_action(actor_id,'battle_join',12,300);
   else update aperm_social.notifications set read_at=coalesce(read_at,clock_timestamp()),expires_at=clock_timestamp() where id=subject_id;
   end if;
   return jsonb_build_object('room',notice.room_code);
 end if;
 raise exception 'Invalid invitation action';
end $$;
revoke all on function public.social_battle_bridge(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.social_battle_bridge(uuid,uuid,text,text) to service_role;
