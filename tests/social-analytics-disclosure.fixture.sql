-- Run against a disposable schema copy with the prerequisite migrations.
-- Seed with -v before_migration=true, apply migration 25, then run with false.
\set ON_ERROR_STOP on
\if :before_migration
insert into auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('25252525-0000-0000-0000-000000000001','oldanalytics@aperm-proof.invalid',now(),now(),
  '{"provider":"email"}','{"aperm_username":"OldAnalytics","display_name":"Old Analytics","aperm_search_listing_v1":true,"aperm_mutual_analytics_v1":true}'),
 ('25252525-0000-0000-0000-000000000002','oldshared@aperm-proof.invalid',now(),now(),
  '{"provider":"email"}','{"aperm_username":"OldShared","display_name":"Old Shared","aperm_search_listing_v1":true}');
select set_config('request.jwt.claim.sub','25252525-0000-0000-0000-000000000002',false);
select public.social_set_friend_analytics(true);
\else
insert into auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('25252525-0000-0000-0000-000000000003','shareproof@aperm-proof.invalid',now(),null,
  '{"provider":"email"}','{"aperm_username":"ShareProof","display_name":"Share Proof","aperm_search_listing_v1":true,"aperm_mutual_analytics_v1":true}'),
 ('25252525-0000-0000-0000-000000000004','mutualviewer@aperm-proof.invalid',now(),now(),
  '{"provider":"email"}','{"aperm_username":"MutualViewer","display_name":"Mutual Viewer","aperm_search_listing_v1":true}');

create function pg_temp.assert(condition boolean,message text) returns void
language plpgsql as $$ begin if condition is not true then raise exception '%',message; end if; end $$;

do $$
declare
 legacy_optout constant uuid:='25252525-0000-0000-0000-000000000001';
 legacy_optin constant uuid:='25252525-0000-0000-0000-000000000002';
 sharer constant uuid:='25252525-0000-0000-0000-000000000003';
 viewer constant uuid:='25252525-0000-0000-0000-000000000004';
 when_ms bigint := floor(extract(epoch from statement_timestamp())*1000)-120000;
 p jsonb;
begin
 perform set_config('request.jwt.claim.sub',legacy_optout::text,true);
 perform pg_temp.assert(public.social_me() @> '{"friendAnalyticsSharing":false,"friendAnalyticsDefault":false}',
   'existing profiles without opt-in must stay unshared');
 perform set_config('request.jwt.claim.sub',legacy_optin::text,true);
 perform pg_temp.assert(public.social_me() @> '{"friendAnalyticsSharing":true,"friendAnalyticsDefault":false}',
   'migration must preserve previous opt-ins');
 perform public.social_set_friend_analytics(false);
 perform pg_temp.assert(public.social_me() @> '{"friendAnalyticsSharing":false}',
   'the owner must retain the ability to stop sharing');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_me() @> '{"friendAnalyticsSharing":false,"friendAnalyticsDefault":false}',
   'the search notice must not count as analytics disclosure');
 perform pg_temp.assert(not exists(select from aperm_social.profiles where id=sharer),
   'an unverified signup already generated a sharing profile');
 update auth.users set email_confirmed_at=now() where id=sharer;
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform pg_temp.assert(public.social_me() @> '{"friendAnalyticsSharing":true,"friendAnalyticsDefault":true}',
   'verified signup with weekly aggregate notice did not opt in');
 perform public.sync_push((select jsonb_agg(jsonb_build_object('opId','week-'||g,'kind','solve','mutation','create',
  'entityId','week-'||g,'payload',jsonb_build_object('id','week-'||g,'eventId','333','duration',16666,
    'completedAt',when_ms+g,'scramble','NEVER_EXPOSE_SCRAMBLE'))) from generate_series(1,4) g));
 perform set_config('request.jwt.claim.sub','',true);
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,'signed-out analytics leakage');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform public.social_act(sharer,'follow');
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,'a one-way private follow revealed analytics');
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform public.social_act(viewer,'follow');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,
   'crossed private follow requests must not open analytics');
 perform public.social_act(sharer,'accept_follow');
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,
   'approving only one direction must not open analytics');
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform public.social_act(viewer,'accept_follow');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_friend_analytics('ShareProof')='{"events":[]}', 'four solves must remain below the reporting threshold');
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform public.sync_push(jsonb_build_array(jsonb_build_object('opId','week-5','kind','solve','mutation','create',
  'entityId','week-5','payload',jsonb_build_object('id','week-5','eventId','333','duration',16666,'completedAt',when_ms+5,'scramble','NEVER_EXPOSE_SCRAMBLE'))));
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 p:=public.social_friend_analytics('ShareProof');
 perform pg_temp.assert(p @> '{"events":[{"eventId":"333","weeks":[{"count":5,"averageMs":16700}]}]}' and p::text not like '%NEVER_EXPOSE_SCRAMBLE%',
   'mutual analytics did not return the restricted rounded weekly aggregate');
 perform public.social_act(sharer,'unfollow');
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,'unfollow did not immediately revoke analytics');
 perform public.social_act(sharer,'follow');
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,
   'following a private friend again must not bypass a new request');
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform public.social_act(viewer,'accept_follow');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_friend_analytics('ShareProof')=p,'reestablishing the mutual follow did not restore the permitted view');
 perform set_config('request.jwt.claim.sub',sharer::text,true);
 perform public.social_act(viewer,'block');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_friend_analytics('ShareProof') is null,'block did not immediately revoke analytics');
 raise notice 'disclosed mutual analytics, legacy settings, limits, and revocation checks passed';
end $$;
\endif
