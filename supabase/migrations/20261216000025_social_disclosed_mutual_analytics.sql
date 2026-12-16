-- A separate signup disclosure controls mutual-only aggregate analytics.
-- Existing owners keep their setting; there is intentionally no backfill.
alter table aperm_social.sharing_rollout add column analytics_starts_at timestamptz
 not null default statement_timestamp();
alter table aperm_social.profiles add column friend_analytics_default boolean not null default false;

create function aperm_social.default_disclosed_mutual_analytics() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 -- Before-insert only. Opening an existing profile, changing metadata, and
 -- account settings saves never revert anyone's previous stop-sharing choice.
 if exists (
   select from auth.users u cross join aperm_social.sharing_rollout r
   where u.id=new.id and u.created_at>=r.analytics_starts_at and u.email_confirmed_at is not null
     and u.raw_app_meta_data->>'provider'='email'
     and u.raw_user_meta_data->'aperm_mutual_analytics_v1'='true'::jsonb
 ) then
   new.friend_analytics_sharing:=true;
   new.friend_analytics_default:=true;
 end if;
 return new;
end $$;
create trigger default_disclosed_mutual_analytics before insert on aperm_social.profiles
 for each row execute function aperm_social.default_disclosed_mutual_analytics();
revoke all on function aperm_social.default_disclosed_mutual_analytics() from public,anon,authenticated;

-- The existing owner-only setter provides informed opt-in/stop-sharing for
-- older accounts. The reader still requires accepted follows in both directions,
-- observes blocks and revocation, and returns only rounded weekly aggregates.

create or replace function public.social_me() returns jsonb
language sql stable security definer set search_path='' as $$
 select aperm_social.display_username(aperm_social.me_base()) ||
   jsonb_build_object('sharingPolicy',p.sharing_policy,
     'profileSummarySharing',p.profile_summary_sharing,
     'friendAnalyticsSharing',p.friend_analytics_sharing,
     'friendAnalyticsDefault',p.friend_analytics_default)
 from aperm_social.profiles p where p.id=auth.uid()
$$;
