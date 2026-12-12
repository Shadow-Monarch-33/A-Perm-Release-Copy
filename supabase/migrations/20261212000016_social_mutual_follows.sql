-- Mutual accepted follows form a friendship. Existing accepted explicit
-- friendships stay valid; pending legacy friend requests can still be closed.
alter table aperm_social.profiles add column sharing_policy text not null default 'legacy'
 check (sharing_policy in ('legacy','profile'));

-- Only accounts created after rollout receive the new sharing policy without
-- affirmation. Opening Social must never silently share an older user's solves.
create table aperm_social.sharing_rollout (
  singleton boolean primary key default true check(singleton),
  starts_at timestamptz not null
);
insert into aperm_social.sharing_rollout(starts_at) values(statement_timestamp());
alter table aperm_social.sharing_rollout enable row level security;
alter table aperm_social.sharing_rollout force row level security;
revoke all on aperm_social.sharing_rollout from public,anon,authenticated;

create function aperm_social.is_legacy_friend(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
 select a is not null and b is not null and exists(
   select from aperm_social.friendships where lo=least(a,b) and hi=greatest(a,b) and state='accepted'
 )
$$;

create function aperm_social.is_mutual(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
 select a is not null and b is not null and a<>b and not aperm_social.blocked(a,b)
   and aperm_social.follows(a,b) and aperm_social.follows(b,a)
$$;

create or replace function aperm_social.is_friend(a uuid,b uuid) returns boolean
language sql stable set search_path='' as $$
 select a is not null and b is not null and a<>b and not aperm_social.blocked(a,b) and (
   aperm_social.is_legacy_friend(a,b)
   or aperm_social.is_mutual(a,b)
 )
$$;

create or replace function aperm_social.rel(v uuid,o uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object(
   'isSelf',coalesce(v=o,false),
   'following',coalesce((select state from aperm_social.follows where src=v and dst=o),'none'),
   'followsYou',coalesce((select state from aperm_social.follows where src=o and dst=v),'none'),
   'legacyFriend',aperm_social.is_legacy_friend(v,o),
   'friend',case when aperm_social.is_friend(v,o) then 'friends' else coalesce(
     (select case when sender=v then 'sent' else 'received' end from aperm_social.friendships
      where v is not null and lo=least(o,v) and hi=greatest(o,v) and state='pending'),'none') end)
$$;

create or replace function aperm_social.member_ids(o uuid,kind text) returns setof uuid
language sql stable set search_path='' as $$
 select src from aperm_social.follows where dst=o and state='accepted' and kind='followers'
 union
 select dst from aperm_social.follows where src=o and state='accepted' and kind='following'
 union
 select case when lo=o then hi else lo end from aperm_social.friendships
   where (lo=o or hi=o) and state='accepted' and kind='friends'
     and not aperm_social.blocked(lo,hi)
 union
 select f.dst from aperm_social.follows f join aperm_social.follows back
 on back.src=f.dst and back.dst=f.src and back.state='accepted'
 where f.src=o and f.state='accepted' and kind='friends' and not aperm_social.blocked(f.src,f.dst)
$$;

-- Knowing a handle reveals only the contact card needed to follow. A one-way
-- accepted follower cannot access the actual private profile or account data.
create or replace function aperm_social.can_view(v uuid,o uuid) returns boolean
language sql stable set search_path='' as $$
 select not aperm_social.blocked(v,o) and exists(
   select from aperm_social.profiles p where p.id=o
   and (p.visibility='public' or p.id=v or case when p.sharing_policy='profile'
     then aperm_social.is_mutual(v,o) else aperm_social.is_friend(v,o) end)
 )
$$;

create or replace function aperm_social.permits(v uuid,o uuid,a text) returns boolean
language sql stable set search_path='' as $$
 select aperm_social.can_view(v,o) and (
   v=o or a='everyone' or (a='followers' and aperm_social.follows(v,o))
   or (a='friends' and (
     case when (select sharing_policy from aperm_social.profiles where id=o)='profile'
       then aperm_social.is_mutual(v,o) else aperm_social.is_legacy_friend(v,o) end
   ))
 )
$$;

create or replace function public.social_act(p_target uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare
 a uuid:=auth.uid(); b uuid:=p_target; op text:=p_action;
 target aperm_social.profiles%rowtype; fs aperm_social.friendships%rowtype;
 n integer; x uuid; y uuid; reciprocal boolean; was_friend boolean;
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
   -- A follow-back is mutual consent even when the first follow was pending.
   -- The pair lock also serializes simultaneous follows between private accounts.
   select exists(select from aperm_social.follows where src=b and dst=a) into reciprocal;
   insert into aperm_social.follows as f values(a,b,
     case when reciprocal or target.visibility='public' then 'accepted' else 'pending' end)
   on conflict(src,dst) do update set state=excluded.state
     where f.state='pending' and excluded.state='accepted';
   get diagnostics n=row_count;
   if reciprocal then
     update aperm_social.follows set state='accepted' where src=b and dst=a and state='pending';
     if found then perform aperm_social.notice(b,a,'follow_accepted');
     elsif n>0 then perform aperm_social.notice(b,a,'new_follower'); end if;
     delete from aperm_social.notifications
      where kind='follow_request' and ((recipient=a and actor=b) or (recipient=b and actor=a));
     -- Drop obsolete explicit pending requests once the mutual follow is complete.
     delete from aperm_social.friendships where lo=x and hi=y and state='pending';
     delete from aperm_social.notifications
      where kind='friend_request' and ((recipient=a and actor=b) or (recipient=b and actor=a));
   elsif n>0 then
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

 if was_friend and not aperm_social.is_friend(a,b) then
   -- A broken friendship must not resurrect old invites on a future follow.
   delete from aperm_social.notifications where kind in ('battle_invite','friend_accepted')
     and ((recipient=a and actor=b) or (recipient=b and actor=a));
   perform aperm_social.signal(a); perform aperm_social.signal(b);
 elsif not was_friend and aperm_social.is_friend(a,b) then
   perform aperm_social.signal(a); perform aperm_social.signal(b);
 end if;
end $$;

create or replace function public.social_me() returns jsonb
language sql stable security definer set search_path='' as $$
 select aperm_social.display_username(aperm_social.me_base())
   || jsonb_build_object('sharingPolicy',p.sharing_policy)
 from aperm_social.profiles p where p.id=auth.uid()
$$;

create or replace function public.social_ensure_private() returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); existing jsonb; handle_key text; display text;
 mode text; audience aperm_social.audience;
begin
 if actor is null then raise exception 'Sign in to open Social.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
 existing:=public.social_me();
 if existing is not null then return existing; end if;

 select n.canonical,coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'),''),
   nullif(btrim(u.raw_user_meta_data->>'full_name'),''),n.username),
   case when u.created_at>=r.starts_at then 'profile' else 'legacy' end
 into handle_key,display,mode
 from aperm_social.account_usernames n join auth.users u on u.id=n.account_id
 cross join aperm_social.sharing_rollout r where n.account_id=actor;
 if handle_key is null then return null; end if;
 display:=btrim(left(regexp_replace(display,'[[:cntrl:]]','','g'),60));
 audience:=case when mode='profile' then 'friends' else 'only_me' end;
 insert into aperm_social.profiles(id,handle,display_name,sharing_policy,stats_audience,calendar_audience,presence_audience)
 values(actor,handle_key,coalesce(nullif(display,''),handle_key),mode,audience,audience,audience);
 insert into aperm_social.handles(handle,owner_id) values(handle_key,actor);
 return public.social_me();
end $$;

alter function public.social_save(jsonb) set schema aperm_social;
alter function aperm_social.social_save(jsonb) rename to save_account_settings;
revoke all on function aperm_social.save_account_settings(jsonb) from public,anon,authenticated;

create function public.social_save(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); s jsonb:=p_settings; prior aperm_social.profiles%rowtype;
 use_profile boolean; requested_visibility text; audience text;
begin
 if actor is null or s is null or jsonb_typeof(s)<>'object' then raise exception 'Sign in to set up Social.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
 select * into prior from aperm_social.profiles where id=actor;
 -- Saving unrelated settings may include visibility in a full payload.
 -- Only this explicit marker authorizes adopting the new disclosure model.
 use_profile:=coalesce(prior.sharing_policy='profile',false) or (s->'useProfileSharing') is not distinct from 'true'::jsonb;
 if use_profile then
   requested_visibility:=coalesce(s->>'visibility',prior.visibility,'private');
   if requested_visibility not in ('private','public') then raise exception 'Invalid profile visibility.'; end if;
   audience:=case when requested_visibility='public' then 'everyone' else 'friends' end;
   s:=s||jsonb_build_object('visibility',requested_visibility,'statsAudience',audience,'calendarAudience',audience,'presenceAudience',audience);
 end if;
 perform aperm_social.save_account_settings(s);
 if use_profile then update aperm_social.profiles set sharing_policy='profile' where id=actor; end if;
 return public.social_me();
end $$;

-- The owner-facing analytics settings, email and raw histories never travel
-- with a public profile. Stats/calendar continue to use aggregates only.
create or replace function public.social_profile(p_handle text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 v uuid:=auth.uid(); p aperm_social.profiles%rowtype; u public.user_profiles%rowtype;
 base jsonb; full_view boolean; show_stats boolean;
begin
 select pp.* into p from aperm_social.handles h join aperm_social.profiles pp on pp.id=h.owner_id where h.handle=lower(trim(p_handle));
 if not found or aperm_social.blocked(v,p.id) or (v is null and p.visibility='private') then return null; end if;
 base:=aperm_social.person(v,p.id); full_view:=aperm_social.can_view(v,p.id); show_stats:=aperm_social.permits(v,p.id,p.stats_audience);
 if full_view then select * into u from public.user_profiles where account_id=p.id; end if;
 return base||jsonb_build_object('bio',coalesce(u.bio,''),'mainMethod',coalesce(u.main_method,''),'favoriteEvent',u.favorite_event,
 'weeklyTarget',case when v=p.id then u.weekly_target end,
 'statusNote',case when aperm_social.permits(v,p.id,p.presence_audience) then aperm_social.live_note(p.id) else '' end,
 'counts',case when aperm_social.permits(v,p.id,p.lists_audience) then
 (select jsonb_object_agg(kind,(select count(*) from aperm_social.member_ids(p.id,kind) m where aperm_social.list_member(v,p.id,m)))
 from unnest(array['friends','followers','following']) kind) end,
 'stats',case when show_stats then aperm_social.stats(p.id) end,
 'calendar',case when aperm_social.permits(v,p.id,p.calendar_audience) then aperm_social.calendar(p.id) end);
end $$;

revoke all on function aperm_social.is_legacy_friend(uuid,uuid),aperm_social.is_mutual(uuid,uuid) from public,anon,authenticated;
revoke all on function public.social_save(jsonb) from public,anon,authenticated;
grant execute on function public.social_save(jsonb) to authenticated;
