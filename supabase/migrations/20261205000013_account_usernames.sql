-- A claimed login name does not create a public card, Social profile, or directory entry.
create table aperm_social.account_usernames (
  account_id uuid primary key references auth.users(id) on delete cascade,
  username text not null check (username collate "C" ~ '^[A-Za-z0-9_]{3,24}$'),
  canonical text generated always as (lower(username collate "C")) stored unique,
  changed_at timestamptz
);
alter table aperm_social.account_usernames enable row level security;
alter table aperm_social.account_usernames force row level security;
revoke all on aperm_social.account_usernames from public, anon, authenticated;
-- Existing owners retain their names and all prior links. Without a historical
-- rename timestamp we don't invent a cooldown for them.
insert into aperm_social.account_usernames(account_id,username)
select id, handle from aperm_social.profiles;

create function aperm_social.claim_username(actor uuid, requested text)
returns void language plpgsql set search_path='' as $$
declare spelling text:=trim(requested); h text:=lower(spelling collate "C");
        old_name aperm_social.account_usernames%rowtype;
begin
  if actor is null or spelling is null or spelling collate "C" !~ '^[A-Za-z0-9_]{3,24}$' then
    raise exception 'username_invalid';
  end if;
  -- Same actor/key locks as the original social_save; uniqueness is also
  -- enforced by the canonical index, even across concurrent transactions.
  perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
  select * into old_name from aperm_social.account_usernames where account_id=actor for update;
  if old_name.canonical=h then
    update aperm_social.account_usernames set username=spelling where account_id=actor and username<>spelling;
    return;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(h,456));
  if exists(select from aperm_social.handles where handle=h and owner_id<>actor)
     or exists(select from aperm_social.retired_handles where fingerprint=sha256(convert_to(h,'UTF8')))
     or exists(select from aperm_social.account_usernames where canonical=h and account_id<>actor) then
    raise exception 'username_taken';
  end if;
  if old_name.changed_at + interval '168 hours' > statement_timestamp() then
    raise exception 'username_change_too_soon';
  end if;
  insert into aperm_social.account_usernames(account_id,username,changed_at)
  values(actor,spelling,statement_timestamp())
  on conflict(account_id) do update set username=excluded.username,changed_at=excluded.changed_at;
  -- Mirror only activated Social profiles. Retired links still resolve to
  -- their original owner but never work as a login name.
  update aperm_social.profiles set handle=h where id=actor;
  if found then insert into aperm_social.handles(handle,owner_id) values(h,actor) on conflict do nothing; end if;
end $$;

create function aperm_social.reserve_signup_username() returns trigger language plpgsql security definer set search_path='' as $$
declare nam text:=trim(new.raw_user_meta_data->>'display_name');
begin
  -- Only direct email registrations opt in. Never trust a provider's metadata
  -- to claim a handle on an OAuth user's behalf, or a later auth.updateUser.
  if new.raw_app_meta_data->>'provider'='email' and new.raw_user_meta_data ? 'aperm_username' then
    if nam is null or length(nam) not between 1 and 60 or nam ~ '[[:cntrl:]]' then raise exception 'display_name_invalid'; end if;
    perform aperm_social.claim_username(new.id,new.raw_user_meta_data->>'aperm_username');
  end if;
  return new;
end $$;
create trigger aperm_reserve_signup_username after insert on auth.users
for each row execute function aperm_social.reserve_signup_username();

create function public.account_identity() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('username',n.username,'displayName',coalesce(nullif(trim(u.raw_user_meta_data->>'display_name'),''),p.display_name,
 nullif(trim(u.raw_user_meta_data->>'full_name'),''),nullif(trim(u.raw_user_meta_data->>'name'),'')),
 'nextUsernameChangeAt',case when n.changed_at + interval '168 hours' > statement_timestamp() then n.changed_at + interval '168 hours' end)
 from auth.users u left join aperm_social.account_usernames n on n.account_id=u.id
 left join aperm_social.profiles p on p.id=u.id where u.id=auth.uid()
$$;
create function public.account_set_username(p_username text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null then raise exception 'Please sign in.'; end if;
  perform aperm_social.claim_username(auth.uid(),p_username);
  return public.account_identity();
end $$;

-- Retain the original Social activation, privacy checks and public-link
-- behavior behind the common identity lock; it is no longer a client RPC.
alter function public.social_save(jsonb) set schema aperm_social;
alter function aperm_social.social_save(jsonb) rename to save_settings;
revoke all on function aperm_social.save_settings(jsonb) from public,anon,authenticated;
create function public.social_save(p_settings jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); current_name text; requested text:=trim(p_settings->>'handle');
begin
  if actor is null then raise exception 'Sign in to set up Social.'; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
  select username into current_name from aperm_social.account_usernames where account_id=actor;
  if requested is not null and lower(requested collate "C") is distinct from lower(current_name collate "C") then
    begin perform aperm_social.claim_username(actor,requested);
    exception when raise_exception then
      if sqlerrm='username_taken' then raise exception 'Handle unavailable.'; else raise; end if;
    end;
    current_name:=requested;
  end if;
  return aperm_social.save_settings(p_settings || jsonb_build_object('handle',current_name));
end $$;

-- Keep the stable lowercase URL key internally; UI projections return the
-- spelling chosen by the owner. Every legacy visibility check still runs.
create function aperm_social.display_username(person jsonb) returns jsonb language sql stable set search_path='' as $$
 select case when person is null then null else person || jsonb_build_object('username',
   coalesce((select n.username from aperm_social.account_usernames n where n.account_id=(person->>'id')::uuid),person->>'handle')) end
$$;
alter function aperm_social.person(uuid,uuid) rename to person_base;
create function aperm_social.person(v uuid,o uuid) returns jsonb language sql stable set search_path='' as $$
 select aperm_social.display_username(aperm_social.person_base(v,o))
$$;
alter function public.social_me() set schema aperm_social;
alter function aperm_social.social_me() rename to me_base;
create function public.social_me() returns jsonb language sql stable security definer set search_path='' as $$
 select aperm_social.display_username(aperm_social.me_base())
$$;

-- Inbox and blocked people are intentionally minimal projections that do not
-- go through person(); add spelling only to already-visible people.
alter function public.social_inbox(integer) set schema aperm_social;
alter function aperm_social.social_inbox(integer) rename to inbox_base;
create function public.social_inbox(p_offset integer default 0) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(v || jsonb_build_object('actor',aperm_social.display_username(v->'actor')) order by pos),'[]'::jsonb)
 from jsonb_array_elements(aperm_social.inbox_base(p_offset)) with ordinality as notes(v,pos)
$$;
alter function public.social_people(text,text,integer,text) set schema aperm_social;
alter function aperm_social.social_people(text,text,integer,text) rename to people_base;
create function public.social_people(p_kind text,p_query text default '',p_offset integer default 0,p_owner text default null)
returns jsonb language sql volatile security definer set search_path='' as $$
 select coalesce(jsonb_agg(case when v ? 'username' then v else aperm_social.display_username(v) end order by pos),'[]'::jsonb)
 from jsonb_array_elements(aperm_social.people_base(p_kind,p_query,p_offset,p_owner)) with ordinality as people(v,pos)
$$;
revoke all on function public.social_inbox(integer),public.social_people(text,text,integer,text) from public,anon,authenticated;
grant execute on function public.social_inbox(integer),public.social_people(text,text,integer,text) to authenticated;

-- Private bridge: only server-side credentials can resolve a *current* login
-- name to the address used by GoTrue. There is no anonymous email resolver.
create function public.account_login_address(p_username text) returns text language sql stable security definer set search_path='' as $$
 select u.email from aperm_social.account_usernames n join auth.users u on u.id=n.account_id
 where n.canonical=lower(trim(p_username) collate "C") and u.deleted_at is null
$$;
revoke all on all functions in schema aperm_social from public,anon,authenticated;
revoke all on function public.account_identity(),public.account_set_username(text),public.social_save(jsonb),public.social_me(),public.account_login_address(text) from public,anon,authenticated;
grant execute on function public.account_identity(),public.account_set_username(text),public.social_save(jsonb),public.social_me() to authenticated;
grant execute on function public.account_login_address(text) to service_role;
