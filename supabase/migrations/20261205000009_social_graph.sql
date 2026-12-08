-- A Perm Social V1. Deliberately empty on migration: existing cards stay opt-in
-- and old accounts are never enrolled, made searchable, or given a public graph.
create schema aperm_social;
revoke all on schema aperm_social from public, anon, authenticated;
create domain aperm_social.audience as text check(value in ('everyone','followers','friends','only_me'));
create table aperm_social.profiles (
 id uuid primary key references auth.users on delete cascade,
 handle text not null unique check(handle ~ '^[a-z0-9_]{3,24}$'),
 display_name text not null check(length(display_name) between 1 and 60 and display_name !~ '[[:cntrl:]]'),
 visibility text not null default 'private' check(visibility in ('private','public')),
 discoverable boolean not null default false,
 stats_audience aperm_social.audience not null default 'only_me',
 calendar_audience aperm_social.audience not null default 'only_me',
 presence_audience aperm_social.audience not null default 'only_me',
 lists_audience aperm_social.audience not null default 'only_me',
 requests text not null default 'everyone' check(requests in ('everyone','followers','nobody'))
);
create index profiles_search_handle on aperm_social.profiles(handle text_pattern_ops) where discoverable;
create index profiles_search_name on aperm_social.profiles(lower(display_name) text_pattern_ops) where discoverable;
-- Current and retired handles stay reserved to the original account; redirects
-- are resolved under current visibility, not a separate public directory.
create table aperm_social.handles (
 handle text primary key, owner_id uuid not null references aperm_social.profiles on delete cascade
);
create index handles_owner on aperm_social.handles(owner_id);
create table aperm_social.follows (
 src uuid references aperm_social.profiles on delete cascade,
 dst uuid references aperm_social.profiles on delete cascade,
 state text not null check(state in ('pending','accepted')),
 primary key(src,dst),check(src<>dst)
);
create index follows_reverse on aperm_social.follows(dst,state,src);
create table aperm_social.friendships (
 lo uuid references aperm_social.profiles on delete cascade,
 hi uuid references aperm_social.profiles on delete cascade,
 sender uuid not null, state text not null check(state in ('pending','accepted')),
 primary key(lo,hi),check(lo<hi and sender in (lo,hi))
);
create index friends_reverse on aperm_social.friendships(hi,state,lo);
create table aperm_social.blocks(
 src uuid references aperm_social.profiles on delete cascade, dst uuid references aperm_social.profiles on delete cascade,
 primary key(src,dst),check(src<>dst)
);
create index blocks_reverse on aperm_social.blocks(dst,src);
create table aperm_social.notifications (
 id uuid primary key default gen_random_uuid(), recipient uuid not null references aperm_social.profiles on delete cascade,
 actor uuid not null references aperm_social.profiles on delete cascade, kind text not null
 check(kind in ('new_follower','follow_request','follow_accepted','friend_request','friend_accepted','battle_invite')),
 created_at timestamptz not null default now(),read_at timestamptz,room_code text,expires_at timestamptz,
 check(actor<>recipient),check((kind='battle_invite')=(room_code is not null and expires_at is not null))
);
create index notes_inbox on aperm_social.notifications(recipient,created_at desc,id);
create index notes_actor on aperm_social.notifications(actor,recipient);
create table aperm_social.throttles (
 actor uuid references aperm_social.profiles on delete cascade,bucket text,started timestamptz not null,n int not null,
 primary key(actor,bucket)
);
create table public.social_inbox_signals (
 recipient_id uuid primary key references aperm_social.profiles on delete cascade, revision bigint not null default 1
);
alter table public.social_inbox_signals enable row level security;
alter table public.social_inbox_signals force row level security;
revoke all on public.social_inbox_signals from public,anon,authenticated;
grant select on public.social_inbox_signals to authenticated;
create policy own_social_signal on public.social_inbox_signals for select to authenticated using(recipient_id=(select auth.uid()));
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime') and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='social_inbox_signals') then
 alter publication supabase_realtime add table public.social_inbox_signals; end if;
end $$;
-- No role can query these tables through the Data API. Owners of our narrowly
-- scoped RPCs are the only operating role, never a service key in the app.
do $$ declare n text; begin
 foreach n in array array['profiles','handles','follows','friendships','blocks','notifications','throttles'] loop
 execute format('alter table aperm_social.%I enable row level security',n);
 execute format('alter table aperm_social.%I force row level security',n);
 end loop;
end $$;
revoke all on all tables in schema aperm_social from public,anon,authenticated;
create function aperm_social.blocked(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from aperm_social.blocks where (src=a and dst=b) or (src=b and dst=a))
$$;
create function aperm_social.is_friend(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select a is not null and b is not null and exists(select from aperm_social.friendships where lo=least(a,b) and hi=greatest(a,b) and state='accepted')
$$;
create function aperm_social.follows(a uuid,b uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select from aperm_social.follows where src=a and dst=b and state='accepted')
$$;
create function aperm_social.lock_pair(a uuid,b uuid) returns void language sql volatile set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended(least(a,b)::text||greatest(a,b)::text,719))
$$;
create function aperm_social.limit_action(actor uuid,bucket text,maximum int,seconds int) returns void language plpgsql volatile set search_path='' as $$
declare spent int; t timestamptz:=clock_timestamp();
begin
 insert into aperm_social.throttles as q values($1,$2,t,1)
 on conflict on constraint throttles_pkey do update set
 n=case when q.started<=t-make_interval(secs=>seconds) then 1 else q.n+1 end,
 started=case when q.started<=t-make_interval(secs=>seconds) then t else q.started end
 returning n into spent;
 if spent>maximum then raise exception 'Please wait before trying again.' using errcode='P0001'; end if;
end $$;
create function aperm_social.signal(rec uuid) returns void language sql volatile set search_path='' as $$
 insert into public.social_inbox_signals as s(recipient_id,revision) values(rec,1)
 on conflict(recipient_id) do update set revision=s.revision+1
$$;
create function aperm_social.notice(recipient uuid,actor uuid,kind text,room text default null,expiry timestamptz default null)
returns uuid language plpgsql volatile set search_path='' as $$
declare rid uuid;
begin
 -- Replace repeated bilateral events instead of exposing a spam history.
 delete from aperm_social.notifications n where n.recipient=$1 and n.actor=$2 and n.kind=$3;
 insert into aperm_social.notifications(recipient,actor,kind,room_code,expires_at)
 values($1,$2,$3,$4,$5) returning id into rid;
 delete from aperm_social.notifications where id in
 (select n.id from aperm_social.notifications n where n.recipient=$1 order by n.created_at desc,n.id offset 200);
 perform aperm_social.signal($1); return rid;
end $$;
create function public.social_me() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name,'visibility',p.visibility,
 'discoverable',p.discoverable,'statsAudience',p.stats_audience,'calendarAudience',p.calendar_audience,
 'presenceAudience',p.presence_audience,'listsAudience',p.lists_audience,'requests',p.requests)
 from aperm_social.profiles p where p.id=auth.uid()
$$;
create function public.social_save(p_settings jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); h text; prior text; nam text; s jsonb:=p_settings;
begin
 if a is null or s is null or jsonb_typeof(s)<>'object' then raise exception 'Sign in to set up Social.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(a::text,910));
 select p.handle into prior from aperm_social.profiles p where p.id=a;
 s:=coalesce(public.social_me(),'{}'::jsonb)||s;
 h:=lower(trim(s->>'handle')); nam:=trim(s->>'displayName');
 if h is null or h !~ '^[a-z0-9_]{3,24}$' or nam is null or length(nam) not between 1 and 60 or nam ~ '[[:cntrl:]]' then raise exception 'Use a 3–24 character handle and a valid display name.'; end if;
 if prior is not null then perform aperm_social.limit_action(a,'settings',40,3600); end if;
 if prior is distinct from h then
 perform pg_advisory_xact_lock(hashtextextended(h,456));
 if exists(select from aperm_social.handles where handle=h and owner_id<>a) then raise exception 'Handle unavailable.'; end if;
 if prior is not null then perform aperm_social.limit_action(a,'rename',5,86400); end if;
 end if;
 insert into aperm_social.profiles(id,handle,display_name,visibility,discoverable,stats_audience,calendar_audience,presence_audience,lists_audience,requests)
 values(a,h,nam,coalesce(s->>'visibility','private'),coalesce((s->>'discoverable')::boolean,false),
 coalesce(s->>'statsAudience','only_me'),coalesce(s->>'calendarAudience','only_me'),
 coalesce(s->>'presenceAudience','only_me'),coalesce(s->>'listsAudience','only_me'),coalesce(s->>'requests','everyone'))
 on conflict(id) do update set handle=excluded.handle,display_name=excluded.display_name,visibility=excluded.visibility,
 discoverable=excluded.discoverable,stats_audience=excluded.stats_audience,calendar_audience=excluded.calendar_audience,
 presence_audience=excluded.presence_audience,lists_audience=excluded.lists_audience,requests=excluded.requests;
 insert into aperm_social.handles values(h,a) on conflict(handle) do nothing;
 -- The same existing card heartbeat drives availability; permissions are
 -- enforced again by the legacy read projection added in the next migration.
 if prior is null and not exists(select from public.public_cuber_cards where owner_id=a) then
 perform public.save_cuber_profile_link(a,nam); end if;
 return public.social_me();
end $$;
create function public.social_act(p_target uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=auth.uid(); b uuid:=p_target; op text:=p_action; target aperm_social.profiles%rowtype; n int; fs aperm_social.friendships%rowtype; x uuid; y uuid;
begin
 if a is null or b is null or a=b or not exists(select from aperm_social.profiles where id=a) then raise exception 'Social profile unavailable.'; end if;
 perform aperm_social.lock_pair(a,b);
 select * into target from aperm_social.profiles where id=b;
 if not found then raise exception 'Social profile unavailable.'; end if;
 x:=least(a,b); y:=greatest(a,b);
 if op='unblock' then delete from aperm_social.blocks where src=a and dst=b; return; end if;
 if op='block' then
 insert into aperm_social.blocks values(a,b) on conflict do nothing;
 delete from aperm_social.follows where (src=a and dst=b) or (src=b and dst=a);
 delete from aperm_social.friendships where lo=x and hi=y;
 delete from aperm_social.notifications where (recipient=a and actor=b) or (recipient=b and actor=a);
 return;
 end if;
 if aperm_social.blocked(a,b) then raise exception 'Social profile unavailable.'; end if;
 -- Repeat actions are harmless; rate limit mutations even on duplicate
 -- inputs to protect the database. Safety controls (block/unblock) are exempt.
 perform aperm_social.limit_action(a,'relationships',40,60);
 if op in ('follow','request_friend') then perform aperm_social.limit_action(a,'new_requests',120,86400); end if;
 if op='follow' then
 insert into aperm_social.follows values(a,b,case when target.visibility='public' then 'accepted' else 'pending' end)
 on conflict do nothing; get diagnostics n=row_count;
 if n>0 then perform aperm_social.notice(b,a,case when target.visibility='public' then 'new_follower' else 'follow_request' end); end if;
 elsif op in ('unfollow','decline_follow','remove_follower','accept_follow') then
 if op='unfollow' then delete from aperm_social.follows where src=a and dst=b;
 delete from aperm_social.notifications where recipient=b and actor=a and kind in ('follow_request','new_follower');
 elsif op='accept_follow' then update aperm_social.follows set state='accepted' where src=b and dst=a and state='pending';
 get diagnostics n=row_count; if n>0 then perform aperm_social.notice(b,a,'follow_accepted'); end if;
 delete from aperm_social.notifications where recipient=a and actor=b and kind='follow_request';
 else delete from aperm_social.follows where src=b and dst=a and (op='remove_follower' or state='pending');
 delete from aperm_social.notifications where recipient=a and actor=b and kind in ('follow_request','new_follower'); end if;
 elsif op in ('request_friend','accept_friend','decline_friend','cancel_friend','remove_friend') then
 select * into fs from aperm_social.friendships where lo=x and hi=y;
 if op='request_friend' and fs.lo is null then
 if target.requests='nobody' or (target.requests='followers' and not aperm_social.follows(a,b)) then raise exception 'This person is not accepting friend requests.'; end if;
 insert into aperm_social.friendships values(x,y,a,'pending'); perform aperm_social.notice(b,a,'friend_request');
 elsif op in ('request_friend','accept_friend') and fs.state='pending' and fs.sender=b then
 update aperm_social.friendships set state='accepted' where lo=x and hi=y;
 delete from aperm_social.notifications where recipient=a and actor=b and kind='friend_request';
 perform aperm_social.notice(b,a,'friend_accepted');
 elsif op='decline_friend' and fs.sender=b and fs.state='pending' then
 delete from aperm_social.friendships where lo=x and hi=y; delete from aperm_social.notifications where recipient=a and actor=b and kind='friend_request';
 elsif op='cancel_friend' and fs.sender=a and fs.state='pending' then
 delete from aperm_social.friendships where lo=x and hi=y; delete from aperm_social.notifications where recipient=b and actor=a and kind='friend_request';
 elsif op='remove_friend' and fs.state='accepted' then
 delete from aperm_social.friendships where lo=x and hi=y;
 delete from aperm_social.notifications where ((recipient=a and actor=b) or (recipient=b and actor=a)) and kind in ('battle_invite','friend_accepted');
 end if;
 else raise exception 'Unknown relationship action.'; end if;
end $$;
create function public.social_inbox(p_offset integer default 0) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(v order by ts desc,ni),'[]'::jsonb) from (
 select n.created_at ts,n.id ni,jsonb_build_object('id',n.id,'kind',n.kind,'actor',jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name),
 'createdAt',n.created_at,'readAt',n.read_at,'roomCode',null,'expiresAt',n.expires_at) v
 from aperm_social.notifications n join aperm_social.profiles p on p.id=n.actor
 where n.recipient=auth.uid() and not aperm_social.blocked(n.actor,n.recipient)
 and (n.expires_at is null or (n.expires_at>statement_timestamp() and aperm_social.is_friend(n.actor,n.recipient)))
 order by n.created_at desc,n.id limit 20 offset least(greatest(p_offset,0),100000)
 ) r
$$;
create function public.social_mark_read(p_id uuid default null) returns void language sql volatile security definer set search_path='' as $$
 update aperm_social.notifications set read_at=now() where recipient=auth.uid() and read_at is null and ($1 is null or id=$1)
$$;
revoke all on all functions in schema aperm_social from public,anon,authenticated;
revoke all on function public.social_me(),public.social_save(jsonb),public.social_act(uuid,text),public.social_inbox(integer),public.social_mark_read(uuid) from public,anon,authenticated;
grant execute on function public.social_me(),public.social_save(jsonb),public.social_act(uuid,text),public.social_inbox(integer),public.social_mark_read(uuid) to authenticated;
