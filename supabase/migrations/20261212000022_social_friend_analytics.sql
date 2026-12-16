-- History and analytics stay private by default, including for existing users.
alter table aperm_social.profiles add column friend_analytics_sharing boolean not null default false;

create or replace function public.social_me() returns jsonb
language sql stable security definer set search_path='' as $$
 select aperm_social.display_username(aperm_social.me_base()) ||
   jsonb_build_object('sharingPolicy',p.sharing_policy,
     'profileSummarySharing',p.profile_summary_sharing,
     'friendAnalyticsSharing',p.friend_analytics_sharing)
 from aperm_social.profiles p where p.id=auth.uid()
$$;

create function public.social_set_friend_analytics(p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_enabled is null then raise exception 'Sign in to change analytics sharing.'; end if;
 update aperm_social.profiles set friend_analytics_sharing=p_enabled where id=auth.uid();
 if not found then raise exception 'Open Social before changing analytics sharing.'; end if;
 return p_enabled;
end $$;
revoke all on function public.social_set_friend_analytics(boolean) from public,anon,authenticated;
grant execute on function public.social_set_friend_analytics(boolean) to authenticated;

create function public.social_friend_analytics(p_handle text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 target uuid;
 week_start_ms bigint:=floor(extract(epoch from date_trunc('week',statement_timestamp() at time zone 'UTC'))*1000);
begin
 if actor is null then return null; end if;
 select p.id into target from aperm_social.handles h
 join aperm_social.profiles p on p.id=h.owner_id
 where h.handle=lower(trim(p_handle)) and p.friend_analytics_sharing;
 if target is null or target=actor or aperm_social.blocked(actor,target)
   or not aperm_social.is_mutual(actor,target) then return null; end if;

 return (
   with bucketed as (
     select e, -floor((t-week_start_ms)/604800000::numeric)::integer as weeks_ago, ms
     from aperm_social.solve_projection(target)
     where ms is not null and t between week_start_ms-7*604800000::bigint
       and extract(epoch from statement_timestamp())*1000
   ), weeks as (
     select e,weeks_ago,count(*) as n,(round(avg(ms)/100)*100)::bigint average_ms
     from bucketed group by e,weeks_ago having count(*)>=5
   ), events as (
     select e,jsonb_agg(jsonb_build_object('weeksAgo',weeks_ago,
       'count',n,'averageMs',average_ms) order by weeks_ago desc) as weeks
     from weeks group by e
   )
   select jsonb_build_object('events',coalesce(jsonb_agg(
     jsonb_build_object('eventId',e,'weeks',weeks) order by e),'[]'::jsonb))
   from events
 );
end $$;
revoke all on function public.social_friend_analytics(text) from public,anon,authenticated;
-- Let guests receive an indistinguishable null; the function never reads a profile without auth.
grant execute on function public.social_friend_analytics(text) to anon,authenticated;
