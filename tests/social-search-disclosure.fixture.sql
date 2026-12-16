-- Run on a disposable schema-only copy through migration 22. Seed with
-- -v before_migration=true, apply migration 23, rerun with false.
\set ON_ERROR_STOP on
\if :before_migration
insert into auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('23232323-0000-0000-0000-000000000001','priorhidden@aperm-proof.invalid',now()-interval '1 day',now(),
  '{"provider":"email"}','{"aperm_username":"PriorHidden","display_name":"Prior Hidden","aperm_search_listing_v1":true}'),
 ('23232323-0000-0000-0000-000000000002','priorpending@aperm-proof.invalid',now()-interval '1 day',null,
  '{"provider":"email"}','{"aperm_username":"PriorPending","display_name":"Prior Pending","aperm_search_listing_v1":true}');
select set_config('request.jwt.claim.sub','23232323-0000-0000-0000-000000000001',false);
select public.social_ensure_private();
select public.social_set_discoverable(false);
\else
insert into auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data) values
 ('23232323-0000-0000-0000-000000000003','searchviewer@aperm-proof.invalid',now(),now(),
  '{"provider":"email"}','{"aperm_username":"SearchViewer","display_name":"Search Viewer","aperm_search_listing_v1":true}'),
 ('23232323-0000-0000-0000-000000000004','searchprivate@aperm-proof.invalid',now(),null,
  '{"provider":"email"}','{"aperm_username":"SearchPrivate","display_name":"Search Private","aperm_search_listing_v1":true}'),
 ('23232323-0000-0000-0000-000000000005','searchundisclosed@aperm-proof.invalid',now(),now(),
  '{"provider":"email"}','{"aperm_username":"SearchUndisclosed","display_name":"Search Undisclosed"}');

create function pg_temp.assert(condition boolean,message text) returns void
language plpgsql as $$ begin if condition is not true then raise exception '%',message; end if; end $$;

do $$
declare
 prior_hidden constant uuid:='23232323-0000-0000-0000-000000000001';
 prior_pending constant uuid:='23232323-0000-0000-0000-000000000002';
 viewer constant uuid:='23232323-0000-0000-0000-000000000003';
 private_target constant uuid:='23232323-0000-0000-0000-000000000004';
 undisclosed constant uuid:='23232323-0000-0000-0000-000000000005';
 p jsonb;
begin
 perform pg_temp.assert(
   not has_function_privilege('anon','public.social_people(text,text,integer,text)','EXECUTE'),
   'anonymous search gained enumeration access');
 perform set_config('request.jwt.claim.sub','',true);
 perform pg_temp.assert(public.social_people('search','SearchPrivate',0,null)='[]'
   and public.social_profile('SearchPrivate') is null,'signed-out private lookup exposed an identity');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_me() @> '{"visibility":"private","discoverable":true}',
   'confirmed signup did not become searchable until opening Social');
 perform pg_temp.assert(public.social_people('search','searchprivate',0,null)='[]',
   'an unverified username appeared in search');
 update auth.users set email_confirmed_at=now() where id in (private_target,prior_pending);
 perform pg_temp.assert(not exists(select from aperm_social.profiles where id=prior_pending),
   'a pre-policy account was listed at late confirmation');
 perform pg_temp.assert(not exists(select from aperm_social.profiles where id=undisclosed),
   'signup without the disclosure was listed');

 perform set_config('request.jwt.claim.sub',private_target::text,true);
 p:=public.social_ensure_private();
 perform pg_temp.assert(p @> '{"visibility":"private","discoverable":true,"friendAnalyticsSharing":false}',
   'confirmed private listing must not enable sharing defaults');
 insert into public.user_profiles(account_id,bio) values(private_target,'PROOF_PRIVATE_BIO');
 perform public.set_cuber_status_note(private_target,'PROOF_PRIVATE_STATUS',60);
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 p:=public.social_people('search','SEARCHPRIVATE',0,null);
 perform pg_temp.assert(p @> '[{"username":"SearchPrivate","displayName":"Search Private","limited":true,"activity":null,"avatarPath":null}]',
   'listed private account does not return the limited, case-insensitive search card');
 perform pg_temp.assert(p::text not like '%PROOF_PRIVATE_%' and p::text not like '%@aperm-proof.invalid%',
   'search exposed private details');
 p:=public.social_profile('SearchPrivate');
 perform pg_temp.assert(p @> '{"limited":true,"stats":null,"calendar":null,"bio":"","statusNote":""}'
   and public.social_friend_analytics('SearchPrivate') is null,'search listing broadened profile permissions');
 perform public.social_act(private_target,'follow');
 p:=public.social_profile('SearchPrivate');
 perform pg_temp.assert(p->'relationship' @> '{"following":"pending"}' and p->'limited'='true',
   'search listing broke private follow requests');
 perform pg_temp.assert(public.social_people('search','PriorHidden',0,null)='[]',
   'a previous hidden choice was ignored');
 perform set_config('request.jwt.claim.sub',prior_hidden::text,true);
 perform public.social_set_discoverable(true);
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(jsonb_array_length(public.social_people('search','PriorHidden',0,null))=1,
   'explicit owner opt-in did not list the old account');
 perform set_config('request.jwt.claim.sub',private_target::text,true);
 perform public.social_act(viewer,'block');
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform pg_temp.assert(public.social_people('search','SearchPrivate',0,null)='[]'
   and public.social_profile('SearchPrivate') is null,'blocking did not remove the private search card');
 delete from auth.users where id=private_target;
 perform pg_temp.assert(public.social_people('search','SearchPrivate',0,null)='[]'
   and public.social_profile('SearchPrivate') is null,'deleted profile remained searchable');
 raise notice 'signup disclosure, private search, requests, legacy opt-out, block and deletion checks passed';
end $$;
\endif
