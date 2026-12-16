alter table aperm_social.notifications drop constraint notifications_kind_check;
alter table aperm_social.notifications add constraint notifications_kind_check
 check (kind in ('new_follower','follow_request','follow_request_approved','follow_accepted','friend_request','friend_accepted','battle_invite'));
alter table aperm_social.notifications add constraint notifications_approved_follow_read
 check (kind <> 'follow_request_approved' or read_at is not null);

-- Preserve the same recipient's row, ID and timestamp before social_act
-- discards other pending notices. No new unread event for the approver.
create function aperm_social.retain_approved_follow_notice() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 update aperm_social.notifications
 set kind='follow_request_approved',read_at=coalesce(read_at,statement_timestamp())
 where recipient=new.dst and actor=new.src and kind='follow_request';
 if found then perform aperm_social.signal(new.dst); end if;
 return new;
end $$;
revoke all on function aperm_social.retain_approved_follow_notice() from public,anon,authenticated;
create trigger retain_approved_follow_notice after update of state on aperm_social.follows
for each row when (old.state='pending' and new.state='accepted')
execute function aperm_social.retain_approved_follow_notice();

create or replace function public.social_act(p_target uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare
 a uuid:=auth.uid(); b uuid:=p_target; op text:=p_action;
 target aperm_social.profiles%rowtype; fs aperm_social.friendships%rowtype;
 n integer; x uuid; y uuid; was_friend boolean;
begin
 if a is null or b is null or a=b or not exists(select from aperm_social.profiles where id=a) then
   raise exception 'Social profile unavailable.';
 end if;
 perform aperm_social.lock_pair(a,b);
 select * into target from aperm_social.profiles where id=b;
 if not found then raise exception 'Social profile unavailable.'; end if;
 x:=least(a,b); y:=greatest(a,b);
 if op='unblock' then
   delete from aperm_social.blocks where src=a and dst=b;
   if found then perform aperm_social.signal(a); perform aperm_social.signal(b); end if;
   return;
 end if;
 if op='block' then
   insert into aperm_social.blocks values(a,b) on conflict do nothing;
   delete from aperm_social.follows where (src=a and dst=b) or (src=b and dst=a);
   delete from aperm_social.friendships where lo=x and hi=y;
   delete from aperm_social.notifications where (recipient=a and actor=b) or (recipient=b and actor=a);
   return;
 end if;
 if aperm_social.blocked(a,b) then raise exception 'Social profile unavailable.'; end if;
 was_friend:=aperm_social.is_friend(a,b);
 perform aperm_social.limit_action(a,'relationships',40,60);

 if op='follow' then
   perform aperm_social.limit_action(a,'new_requests',120,86400);
   -- Consent is directional. Following someone is not permission for them to
   -- follow you back. Preserve accepted rows; changes to visibility are not
   -- retroactive and a private follow can only advance on owner approval.
   insert into aperm_social.follows as f values(a,b,
     case when target.visibility='public' then 'accepted' else 'pending' end)
   on conflict(src,dst) do update set state=excluded.state
     where f.state='pending' and excluded.state='accepted';
   get diagnostics n=row_count;
   if n>0 then
     perform aperm_social.notice(b,a,case when target.visibility='public' then 'new_follower' else 'follow_request' end);
   end if;
 elsif op in ('unfollow','decline_follow','remove_follower','accept_follow') then
   if op='unfollow' then
     delete from aperm_social.follows where src=a and dst=b;
     delete from aperm_social.notifications where recipient=b and actor=a and kind in ('follow_request','new_follower');
   elsif op='accept_follow' then
     update aperm_social.follows set state='accepted' where src=b and dst=a and state='pending';
     if found then perform aperm_social.notice(b,a,'follow_accepted'); end if;
     delete from aperm_social.notifications where recipient=a and actor=b and kind='follow_request';
   else
     delete from aperm_social.follows where src=b and dst=a and (op='remove_follower' or state='pending');
     delete from aperm_social.notifications where recipient=a and actor=b and kind in ('follow_request','new_follower');
   end if;
 elsif op='request_friend' then
   raise exception 'Follow each other to become friends.';
 elsif op in ('accept_friend','decline_friend','cancel_friend','remove_friend') then
   select * into fs from aperm_social.friendships where lo=x and hi=y;
   if op='accept_friend' and fs.state='pending' and fs.sender=b then
     update aperm_social.friendships set state='accepted' where lo=x and hi=y;
     delete from aperm_social.notifications where recipient=a and actor=b and kind='friend_request';
     perform aperm_social.notice(b,a,'friend_accepted');
   elsif op='decline_friend' and fs.sender=b and fs.state='pending' then
     delete from aperm_social.friendships where lo=x and hi=y;
     delete from aperm_social.notifications where recipient=a and actor=b and kind='friend_request';
   elsif op='cancel_friend' and fs.sender=a and fs.state='pending' then
     delete from aperm_social.friendships where lo=x and hi=y;
     delete from aperm_social.notifications where recipient=b and actor=a and kind='friend_request';
   elsif op='remove_friend' and fs.state='accepted' then
     delete from aperm_social.friendships where lo=x and hi=y;
   end if;
 else
   raise exception 'Unknown relationship action.';
 end if;

 if op in ('follow','accept_follow') and aperm_social.is_mutual(a,b) then
   -- Drop obsolete explicit friend requests after both directions have consent.
   delete from aperm_social.friendships where lo=x and hi=y and state='pending';
   delete from aperm_social.notifications
    where kind='friend_request' and ((recipient=a and actor=b) or (recipient=b and actor=a));
 end if;
 if was_friend and not aperm_social.is_friend(a,b) then
   -- A broken friendship must not resurrect old invites on a future follow.
   delete from aperm_social.notifications where kind in ('battle_invite','friend_accepted')
     and ((recipient=a and actor=b) or (recipient=b and actor=a));
   perform aperm_social.signal(a); perform aperm_social.signal(b);
 elsif not was_friend and aperm_social.is_friend(a,b) then
   perform aperm_social.signal(a); perform aperm_social.signal(b);
 end if;
end $$;

-- Actions are tied to the signed-in recipient's real notification, not a
-- client-supplied target. Delegate consent and visibility to the Social graph.
create function public.social_act_on_follow_notice(p_id uuid,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 viewer uuid:=auth.uid(); other uuid; receipt aperm_social.notifications%rowtype;
 relation jsonb;
begin
 if viewer is null or p_action is null or p_action not in ('accept','decline','follow_back') then return null; end if;
 select actor into other from aperm_social.notifications
 where id=p_id and recipient=viewer and kind in ('follow_request','follow_request_approved');
 if not found then return null; end if;
 perform aperm_social.lock_pair(viewer,other);
 select * into receipt from aperm_social.notifications
 where id=p_id and recipient=viewer and actor=other and kind in ('follow_request','follow_request_approved');
 if not found or aperm_social.blocked(viewer,other) then return null; end if;
 if receipt.kind='follow_request' then
   if p_action='follow_back' or not exists(
     select from aperm_social.follows where src=other and dst=viewer and state='pending'
   ) then return null; end if;
   if p_action='decline' then
     perform public.social_act(other,'decline_follow');
     return jsonb_build_object('dismissed',true);
   end if;
   perform public.social_act(other,'accept_follow');
 elsif p_action='follow_back' then
   if not aperm_social.follows(other,viewer) then return null; end if;
   if not exists(select from aperm_social.follows where src=viewer and dst=other) then
     perform public.social_act(other,'follow');
   end if;
 elsif p_action='decline' then
   return null; -- A stale Decline may not undo an already approved follow.
 end if;
 select * into receipt from aperm_social.notifications where id=p_id and recipient=viewer and actor=other;
 if not found then return null; end if;
 relation:=aperm_social.rel(viewer,other);
 return jsonb_build_object('kind',receipt.kind,'readAt',receipt.read_at,'relationship',relation);
end $$;

revoke all on function public.social_act_on_follow_notice(uuid,text) from public,anon,authenticated;
grant execute on function public.social_act_on_follow_notice(uuid,text) to authenticated;
