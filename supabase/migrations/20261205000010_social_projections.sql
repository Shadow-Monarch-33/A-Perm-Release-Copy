-- All reads share the same relationship/audience predicates, including legacy
-- share links. Rows may be present while specific fields are not permitted.
create function aperm_social.can_view(v uuid,o uuid) returns boolean language sql stable set search_path='' as $$
 select not aperm_social.blocked(v,o) and exists(select from aperm_social.profiles p where p.id=o
 and (p.visibility='public' or p.id=v or aperm_social.is_friend(v,o) or aperm_social.follows(v,o)))
$$;
create function aperm_social.permits(v uuid,o uuid,a text) returns boolean language sql stable set search_path='' as $$
 select aperm_social.can_view(v,o) and (v is not distinct from o or a='everyone'
 or (a='followers' and aperm_social.follows(v,o)) or (a='friends' and aperm_social.is_friend(v,o)))
$$;
create function aperm_social.rel(v uuid,o uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('isSelf',coalesce(v=o,false),
 'following',coalesce((select state from aperm_social.follows where src=v and dst=o),'none'),
 'followsYou',coalesce((select state from aperm_social.follows where src=o and dst=v),'none'),
 'friend',coalesce((select case when state='accepted' then 'friends' when sender=v then 'sent' else 'received' end
 from aperm_social.friendships where v is not null and lo=least(o,v) and hi=greatest(o,v)),'none'))
$$;
create function aperm_social.activity(o uuid) returns text language sql stable set search_path='' as $$
 select coalesce((select case when p.mode='invisible' or c.last_seen_at is null or c.last_seen_at<=statement_timestamp()-interval '2 minutes' then 'offline'
 when p.mode in ('online','idle','away','dnd') then p.mode when c.last_input_at is null or c.last_input_at<=statement_timestamp()-interval '5 minutes'
 then 'idle' else 'online' end from public.public_cuber_cards c left join public.cuber_activity_preferences p on p.owner_id=c.owner_id
 where c.owner_id=o),'offline')
$$;
create function aperm_social.live_note(o uuid) returns text language sql stable set search_path='' as $$
 select coalesce((select status_note from public.cuber_status_notes where owner_id=o and note_expires_at>statement_timestamp()),'')
$$;
create function aperm_social.avatar(o uuid) returns text language sql stable set search_path='' as $$
 select u.avatar_path from public.user_profiles u where u.account_id=o and u.avatar_path ~ ('^'||o::text||'/avatar-[0-9]+\.(png|webp)$')
$$;
-- Exact selected, validated image only. The avatars bucket stays private; do
-- not expose another user's objects via a forged user_profiles.avatar_path.
create function public.social_avatar_allowed(p_path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from aperm_social.profiles p join public.user_profiles u on u.account_id=p.id
 where p_path=u.avatar_path and p_path ~ ('^'||p.id::text||'/avatar-[0-9]+\.(png|webp)$') and aperm_social.can_view(auth.uid(),p.id))
$$;
create policy social_selected_avatar on storage.objects for select to authenticated,anon
 using(bucket_id='avatars' and storage.allow_only_operation('object.get_authenticated') and public.social_avatar_allowed(name));
create function aperm_social.person(v uuid,o uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name,'visibility',p.visibility,
 'limited',not aperm_social.can_view(v,o),'relationship',aperm_social.rel(v,o),
 'avatarPath',case when aperm_social.can_view(v,o) then aperm_social.avatar(o) end,
 'activity',case when aperm_social.permits(v,o,p.presence_audience) then aperm_social.activity(o) end)
 from aperm_social.profiles p where p.id=o and not aperm_social.blocked(v,o)
$$;
create or replace function public.read_cuber_card(p_share_id uuid)
returns table(display_name text,status_note text,activity text)
language sql stable security definer set search_path='' as $$
 select c.display_name,case when p.id is null or aperm_social.permits(auth.uid(),p.id,p.presence_audience) then aperm_social.live_note(c.owner_id) else '' end,
 case when p.id is null or aperm_social.permits(auth.uid(),p.id,p.presence_audience) then aperm_social.activity(c.owner_id) else 'offline' end
 from public.public_cuber_cards c left join aperm_social.profiles p on p.id=c.owner_id
 where c.share_id=p_share_id and (p.id is null or aperm_social.can_view(auth.uid(),p.id))
$$;
-- Verified/synced means an authenticated account's saved results, not an
-- independently judged competition result. Never read or publish guest IDB.
create function aperm_social.solve_projection(o uuid) returns table(e text,ms bigint,t bigint,k text)
language sql stable set search_path='' as $$
 with valid as materialized (
 select entity_id,coalesce(nullif(payload->>'eventId',''),'333') e,
 case when jsonb_typeof(payload->'duration')='number' and (payload->>'duration') ~ '^[0-9]{1,10}(\.[0-9]{1,10})?$'
 then round((payload->>'duration')::numeric)::bigint end raw,
 case when jsonb_typeof(payload->'completedAt')='number' and (payload->>'completedAt') ~ '^[0-9]{1,13}$'
 then (payload->>'completedAt')::bigint end t,
 coalesce(payload->>'inspectionPenalty','none') i, coalesce(payload->>'manualPenalty','none') m
 from aperm_sync.entities where account_id=o and kind='solve' and not deleted
 )
 select e,case when 'dnf' in(i,m) then null else raw+case i when '+2' then 2000 else 0 end+case m when '+2' then 2000 else 0 end end,
 t,entity_id from valid where raw>0 and t between 1 and extract(epoch from statement_timestamp())*1000+86400000 and
 e in ('222','333','444','555','666','777','333bf','333oh','444bf','555bf','clock','minx','pyram','skewb','fto','sq1') and i in ('none','+2','dnf') and m in ('none','+2','dnf')
$$;
-- Rolling averages trim best and worst, count a single DNF as worst, and
-- return null if the window is incomplete or has more than one DNF.
create function aperm_social.trimmed(a bigint[], n int) returns bigint language sql immutable set search_path='' as $$
 select case when cardinality(a)=n and count(*) filter(where x is null)<=1 then
 round((sum(x)-min(x)-case when count(*)=count(x) then max(x) else 0 end)::numeric/(n-2))::bigint end from unnest(a) x
$$;
create function aperm_social.stats(o uuid) returns jsonb language sql stable set search_path='' as $$
 with ranked as (select *,row_number() over(partition by e order by t desc,k desc) rn,
 count(ms) over(partition by e order by t desc,k desc rows unbounded preceding) valid_rank from aperm_social.solve_projection(o)),
 grouped as (select e,count(*) n,min(ms) pb,array_agg(ms order by rn) filter(where rn<=12) window12,
 array_agg(ms order by rn) filter(where rn<=5) window5,
 array_agg(ms order by rn desc) filter(where ms is not null and valid_rank<=30) trend
 from ranked group by e)
 select jsonb_build_object('events',coalesce(jsonb_agg(jsonb_build_object('eventId',e,'count',n,'pbMs',pb,
 'ao5Ms',aperm_social.trimmed(window5,5),'ao12Ms',aperm_social.trimmed(window12,12),
 'trendMs',coalesce(to_jsonb(trend),'[]'::jsonb)) order by e),'[]'::jsonb),
 'practiceSessions',(select count(*) from aperm_sync.entities where account_id=o and kind='practice' and not deleted)) from grouped
$$;
create function aperm_social.calendar(o uuid) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('day',day,'count',n) order by day),'[]'::jsonb)
 from (select (to_timestamp(t/1000.0) at time zone 'UTC')::date as day,count(*) n from aperm_social.solve_projection(o) group by 1) d
$$;
-- A viewer can see their own connections, discoverable identities or full
-- public identities which voluntarily enabled public-list visibility. Hidden
-- names must not surface solely because another account publishes a list.
create function aperm_social.list_member(v uuid,o uuid,who uuid) returns boolean language sql stable set search_path='' as $$
 select not aperm_social.blocked(v,who) and exists(select from aperm_social.profiles p where p.id=who and
 (v=o or v=who or p.discoverable or aperm_social.is_friend(v,who) or aperm_social.follows(v,who)))
$$;
create function aperm_social.member_ids(o uuid,kind text) returns setof uuid language sql stable set search_path='' as $$
 select src from aperm_social.follows where dst=o and state='accepted' and kind='followers'
 union all select dst from aperm_social.follows where src=o and state='accepted' and kind='following'
 union all select case when lo=o then hi else lo end from aperm_social.friendships where (lo=o or hi=o) and state='accepted' and kind='friends'
$$;
create function public.social_profile(p_handle text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare v uuid:=auth.uid(); p aperm_social.profiles%rowtype; u public.user_profiles%rowtype; base jsonb; full_view boolean; show_stats boolean;
begin
 select pp.* into p from aperm_social.handles h join aperm_social.profiles pp on pp.id=h.owner_id where h.handle=lower(trim(p_handle));
 if not found or aperm_social.blocked(v,p.id) or (v is null and p.visibility='private') then return null; end if;
 base:=aperm_social.person(v,p.id); full_view:=aperm_social.can_view(v,p.id); show_stats:=aperm_social.permits(v,p.id,p.stats_audience);
 if full_view then select * into u from public.user_profiles where account_id=p.id; end if;
 return base||jsonb_build_object('bio',coalesce(u.bio,''),'mainMethod',coalesce(u.main_method,''),'favoriteEvent',u.favorite_event,
 'weeklyTarget',case when show_stats then u.weekly_target end,
 'statusNote',case when aperm_social.permits(v,p.id,p.presence_audience) then aperm_social.live_note(p.id) else '' end,
 'counts',case when aperm_social.permits(v,p.id,p.lists_audience) then
 (select jsonb_object_agg(kind,(select count(*) from aperm_social.member_ids(p.id,kind) m where aperm_social.list_member(v,p.id,m)))
 from unnest(array['friends','followers','following']) kind) end,
 'stats',case when show_stats then aperm_social.stats(p.id) end,
 'calendar',case when aperm_social.permits(v,p.id,p.calendar_audience) then aperm_social.calendar(p.id) end);
end $$;
create function public.social_people(p_kind text,p_query text default '',p_offset int default 0,p_owner text default null)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare v uuid:=auth.uid(); o uuid:=v; pref text; q text:=lower(trim(coalesce(p_query,''))); is_owner boolean; result jsonb;
begin
 if v is null or not exists(select from aperm_social.profiles where id=v) then return '[]'; end if;
 if p_kind not in ('search','friends','followers','following','incoming_friends','outgoing_friends','incoming_follows','outgoing_follows','blocked') then return '[]'; end if;
 if p_owner is not null then select owner_id into o from aperm_social.handles where handle=lower(trim(p_owner)); end if;
 is_owner:=o is not distinct from v;
 if o is null or aperm_social.blocked(v,o) then return '[]'; end if;
 if p_kind='search' then
 perform aperm_social.limit_action(v,'search',60,60);
 if length(q) not between 2 and 60 then return '[]'; end if;
 elsif not is_owner then
 if p_kind not in ('friends','following','followers') then return '[]'; end if;
 select lists_audience into pref from aperm_social.profiles where id=o;
 if not aperm_social.permits(v,o,pref) then return '[]'; end if;
 end if;
 with ids as (
 select p.id from aperm_social.profiles p where p_kind='search' and p.discoverable and p.id<>v and
 (starts_with(p.handle,q) or starts_with(lower(p.display_name),q))
 union all select m from aperm_social.member_ids(o,p_kind) m where aperm_social.list_member(v,o,m)
 union all select case when lo=v then hi else lo end from aperm_social.friendships where state='pending' and (lo=v or hi=v)
 and ((p_kind='incoming_friends' and sender<>v) or (p_kind='outgoing_friends' and sender=v))
 union all select dst from aperm_social.follows where p_kind='outgoing_follows' and state='pending' and src=v
 union all select src from aperm_social.follows where p_kind='incoming_follows' and state='pending' and dst=v
 union all select dst from aperm_social.blocks where p_kind='blocked' and src=v
 ), chunk as (
 select p.* from ids join aperm_social.profiles p on p.id=ids.id
 where p_kind='blocked' or not aperm_social.blocked(v,p.id)
 order by p.handle limit 20 offset least(greatest(p_offset,0),100000)
 )
 select coalesce(jsonb_agg(case when p_kind='blocked' then jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name,'avatarPath',null,'activity',null,
 'relationship',jsonb_build_object('isSelf',false,'friend','none','followsYou','none','following','none'))
 else aperm_social.person(v,p.id) end order by p.handle),'[]'::jsonb) into result from chunk p;
 return result;
end $$;
revoke all on all functions in schema aperm_social from public,anon,authenticated;
revoke all on function public.social_avatar_allowed(text),public.social_profile(text),public.social_people(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.social_profile(text),public.social_avatar_allowed(text) to anon,authenticated;
grant execute on function public.social_people(text,text,integer,text) to authenticated;
-- Do not leave stale invitations/requests/read badges in another session.
-- Statement triggers signal once per affected recipient, even for mark-all.
create function aperm_social.signal_changed_inboxes() returns trigger language plpgsql security definer set search_path='' as $$
declare r uuid;
begin
 for r in select distinct c.recipient from changed c join aperm_social.profiles p on p.id=c.recipient order by c.recipient loop
 perform aperm_social.signal(r);
 end loop;
 return null;
end $$;
create trigger social_inbox_removed after delete on aperm_social.notifications referencing old table as changed for each statement execute function aperm_social.signal_changed_inboxes();
create trigger social_inbox_read after update on aperm_social.notifications referencing new table as changed for each statement execute function aperm_social.signal_changed_inboxes();
-- Never reassign shared links even after an account is deleted. Preserve only a
-- handle fingerprint, with no owner or profile data, after cascading deletion.
create table aperm_social.retired_handles(fingerprint bytea primary key);
alter table aperm_social.retired_handles enable row level security;
alter table aperm_social.retired_handles force row level security;
revoke all on aperm_social.retired_handles from public,anon,authenticated;
create function aperm_social.handle_lifecycle() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if TG_OP='DELETE' then
 insert into aperm_social.retired_handles values(sha256(convert_to(old.handle,'UTF8'))) on conflict do nothing;
 return old;
 end if;
 if exists(select from aperm_social.retired_handles where fingerprint=sha256(convert_to(new.handle,'UTF8'))) then raise exception 'Handle unavailable.'; end if;
 return new;
end $$;
create trigger social_handle_reserved before insert or delete on aperm_social.handles for each row execute function aperm_social.handle_lifecycle();
revoke all on all functions in schema aperm_social from public,anon,authenticated;

-- Postgres Changes DELETE has no row to authorize. DEFAULT replica identity
-- must therefore contain *only* a random signal key, never an account ID or
-- inbox data. All read/update events still have recipient-only RLS.
alter table public.social_inbox_signals add column signal_id uuid not null default gen_random_uuid();
alter table public.social_inbox_signals add unique(recipient_id);
alter table public.social_inbox_signals drop constraint social_inbox_signals_pkey;
alter table public.social_inbox_signals add primary key(signal_id);
alter table public.social_inbox_signals replica identity default;
