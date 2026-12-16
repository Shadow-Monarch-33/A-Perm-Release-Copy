-- Search listing is independent of profile visibility. Never backfill a flag:
-- existing hidden profiles must stay hidden until the owner affirmatively lists.
alter table aperm_social.sharing_rollout add column search_starts_at timestamptz
 not null default statement_timestamp();

create function aperm_social.ensure_account_profile(actor uuid) returns void
language plpgsql set search_path='' as $$
declare
 handle_key text; display text; mode text; audience aperm_social.audience;
 listed boolean;
begin
 perform pg_advisory_xact_lock(hashtextextended(actor::text,910));
 if exists(select from aperm_social.profiles p where p.id=actor) then return; end if;

 select n.canonical,coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'),''),
   nullif(btrim(u.raw_user_meta_data->>'full_name'),''),n.username),
   case when u.created_at>=r.starts_at then 'profile' else 'legacy' end,
   coalesce(u.created_at>=r.search_starts_at and u.email_confirmed_at is not null
     and u.raw_app_meta_data->>'provider'='email'
     and u.raw_user_meta_data->'aperm_search_listing_v1'='true'::jsonb,false)
 into handle_key,display,mode,listed
 from aperm_social.account_usernames n join auth.users u on u.id=n.account_id
 cross join aperm_social.sharing_rollout r where n.account_id=actor;
 if handle_key is null then return; end if;
 display:=btrim(left(regexp_replace(display,'[[:cntrl:]]','','g'),60));
 audience:=case when mode='profile' then 'friends' else 'only_me' end;

 insert into aperm_social.profiles(id,handle,display_name,discoverable,sharing_policy,
   stats_audience,calendar_audience,presence_audience)
 values(actor,handle_key,coalesce(nullif(display,''),handle_key),listed,mode,audience,audience,audience);
 insert into aperm_social.handles(handle,owner_id) values(handle_key,actor);
end $$;

create or replace function public.social_ensure_private() returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in to open Social.'; end if;
 perform aperm_social.ensure_account_profile(auth.uid());
 return public.social_me();
end $$;

create function aperm_social.list_disclosed_email_account() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Trigger names are alphabetical: aperm_reserve_signup_username has already
 -- reserved the handle on insert. Ordinary signup reaches this on verification.
 if new.email_confirmed_at is not null and new.raw_app_meta_data->>'provider'='email'
   and new.raw_user_meta_data->'aperm_search_listing_v1'='true'::jsonb
   and new.created_at>=(select search_starts_at from aperm_social.sharing_rollout) then
   if TG_OP='INSERT' then
     perform aperm_social.ensure_account_profile(new.id);
   elsif old.email_confirmed_at is null then
     perform aperm_social.ensure_account_profile(new.id);
   end if;
 end if;
 return new;
end $$;
create trigger aperm_signup_search_listing after insert or update of email_confirmed_at on auth.users
 for each row execute function aperm_social.list_disclosed_email_account();

revoke all on function aperm_social.ensure_account_profile(uuid),
 aperm_social.list_disclosed_email_account() from public,anon,authenticated;
