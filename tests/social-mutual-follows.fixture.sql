-- Use only against a disposable schema-only copy of migration 15.
-- Invoke once with -v before_migration=true to seed the legacy accounts, apply
-- migration 16 to that copy, then invoke with -v before_migration=false.
\set ON_ERROR_STOP on
\if :before_migration
insert into auth.users(id,email,created_at,raw_app_meta_data,raw_user_meta_data) values
 ('11111111-0000-0000-0000-000000000001','old-owner@aperm-proof.invalid',now()-interval '1 day','{"provider":"email"}','{"aperm_username":"OldOwner","display_name":"Old Owner"}'),
 ('11111111-0000-0000-0000-000000000002','old-friend@aperm-proof.invalid',now()-interval '1 day','{"provider":"email"}','{"aperm_username":"OldFriend","display_name":"Old Friend"}'),
 ('11111111-0000-0000-0000-000000000003','old-history@aperm-proof.invalid',now()-interval '1 day','{"provider":"email"}','{"aperm_username":"OldHistory","display_name":"Old History"}');
select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-000000000001',false);
select public.social_ensure_private();
select public.social_save('{"visibility":"public","calendarAudience":"only_me","statsAudience":"only_me"}');
select set_config('request.jwt.claim.sub','11111111-0000-0000-0000-000000000002',false);
select public.social_ensure_private();
insert into aperm_social.friendships(lo,hi,sender,state) values
 ('11111111-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000002',
  '11111111-0000-0000-0000-000000000001','accepted');
\else
insert into auth.users(id,email,created_at,raw_app_meta_data,raw_user_meta_data) values
 ('11111111-0000-0000-0000-000000000004','after-owner@aperm-proof.invalid',now(),'{"provider":"email"}','{"aperm_username":"AfterOwner","display_name":"After Owner"}'),
 ('11111111-0000-0000-0000-000000000005','after-friend@aperm-proof.invalid',now(),'{"provider":"email"}','{"aperm_username":"AfterFriend","display_name":"After Friend"}'),
 ('11111111-0000-0000-0000-000000000006','after-other@aperm-proof.invalid',now(),'{"provider":"email"}','{"aperm_username":"AfterOther","display_name":"After Other"}');

create function pg_temp.assert(condition boolean,message text) returns void
language plpgsql as $$ begin if condition is not true then raise exception '%',message; end if; end $$;

do $$
declare
 old_owner constant uuid:='11111111-0000-0000-0000-000000000001';
 old_friend constant uuid:='11111111-0000-0000-0000-000000000002';
 old_history constant uuid:='11111111-0000-0000-0000-000000000003';
 owner constant uuid:='11111111-0000-0000-0000-000000000004';
 friend constant uuid:='11111111-0000-0000-0000-000000000005';
 stranger constant uuid:='11111111-0000-0000-0000-000000000006';
 p jsonb; invite uuid; rejected boolean;
begin
 perform set_config('request.jwt.claim.sub',old_history::text,true);
 p:=public.social_ensure_private();
 perform pg_temp.assert(p @> '{"sharingPolicy":"legacy","calendarAudience":"only_me","visibility":"private"}','preexisting accounts must not silently expose practice');
 perform set_config('request.jwt.claim.sub',old_owner::text,true);
 p:=public.social_me();
 perform pg_temp.assert(p @> '{"sharingPolicy":"legacy","calendarAudience":"only_me","visibility":"public"}','existing explicit only-me visibility changed');
 perform public.social_save('{"visibility":"public"}');
 perform set_config('request.jwt.claim.sub','',true);
 p:=public.social_profile('OldOwner');
 perform pg_temp.assert(p->'calendar'='null' and p->'stats'='null','old public accounts must not silently broaden sharing');
 perform pg_temp.assert(aperm_social.is_friend(old_owner,old_friend),'grandfathered explicit friend lost');
 p:=public.social_battle_bridge(old_owner,old_friend,'prepare',null);
 perform pg_temp.assert(p='{}','grandfathered explicit friend cannot challenge');

 perform set_config('request.jwt.claim.sub',owner::text,true);
 p:=public.social_ensure_private();
 perform pg_temp.assert(p @> '{"sharingPolicy":"profile","calendarAudience":"friends","visibility":"private","discoverable":false}','fresh private profile default is incorrect');
 perform public.sync_push(jsonb_build_array(jsonb_build_object('opId','practice-proof','kind','solve','mutation','create',
  'entityId','proof-solve','payload',jsonb_build_object('id','proof-solve','eventId','333','duration',17500,
  'completedAt',floor(extract(epoch from statement_timestamp())*1000),'scramble','NEVER_SHARE_RAW_SCRAMBLE'))));
 insert into public.user_profiles(account_id,bio,weekly_target) values(owner,'Public read-only bio',321);
 perform set_config('request.jwt.claim.sub',friend::text,true);
 perform public.social_ensure_private();
 perform public.social_act(owner,'follow');
 p:=public.social_profile('AfterOwner');
 perform pg_temp.assert(p->'relationship' @> '{"following":"pending","friend":"none"}' and p->'limited'='true','one-way follow to private owner must start pending');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(friend,'accept_follow');
 perform set_config('request.jwt.claim.sub',friend::text,true);
 p:=public.social_profile('AfterOwner');
 perform pg_temp.assert(p->'relationship' @> '{"following":"accepted","friend":"none"}' and p->'limited'='true'
  and p->'calendar'='null' and p->'stats'='null' and p->>'bio'='', 'approved one-way follow exposed a private profile');
 rejected:=false;
 begin perform public.social_battle_bridge(friend,owner,'prepare',null);
 exception when raise_exception then rejected:=true; end;
 perform pg_temp.assert(rejected,'one-way follower could invite to Battle');

 perform set_config('request.jwt.claim.sub',stranger::text,true);
 perform public.social_ensure_private();
 perform public.social_act(owner,'follow');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(stranger,'follow');
 perform pg_temp.assert(aperm_social.is_friend(owner,stranger),'private follow-back did not atomically accept both directions');
 perform public.social_act(friend,'follow');
 perform pg_temp.assert((select count(*) from aperm_social.member_ids(owner,'friends'))=2,'effective Friends count is incorrect');
 perform set_config('request.jwt.claim.sub',friend::text,true);
 p:=public.social_profile('AfterOwner');
 perform pg_temp.assert(p->'relationship' @> '{"following":"accepted","followsYou":"accepted","friend":"friends","legacyFriend":false}', 'mutual relationship projection incorrect');
 perform pg_temp.assert(p->'limited'='false' and p->'stats'->'events' @> '[{"eventId":"333","count":1,"pbMs":17500}]'
    and jsonb_array_length(p->'calendar')=1 and p->>'bio'='Public read-only bio','mutual friend does not see complete read-only profile');
 perform pg_temp.assert(p->'weeklyTarget'='null' and p::text not like '%NEVER_SHARE_RAW_SCRAMBLE%'
  and p::text not like '%@aperm-proof.invalid%','account-only setting, address, or raw solve leaked');
 invite:=(public.social_battle_bridge(owner,friend,'send','AB1234')->>'id')::uuid;
 perform pg_temp.assert(invite is not null,'mutual friend cannot invite to Battle');
 perform public.social_act(owner,'unfollow');
 perform pg_temp.assert(not aperm_social.is_friend(owner,friend),'unfollow did not end derived friendship');
 perform pg_temp.assert(not exists(select from aperm_social.notifications where id=invite),'stale Battle invite survived friendship removal');

 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(stranger,'block');
 perform pg_temp.assert(not aperm_social.is_friend(owner,stranger),'block did not remove mutual friendship');
 perform set_config('request.jwt.claim.sub',stranger::text,true);
 perform pg_temp.assert(public.social_profile('AfterOwner') is null,'blocked user can look up the private profile');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_save('{"visibility":"public","useProfileSharing":true}');
 perform set_config('request.jwt.claim.sub','',true);
 p:=public.social_profile('AfterOwner');
 perform pg_temp.assert(p->'limited'='false' and jsonb_array_length(p->'calendar')=1
  and p->'stats'->'events' @> '[{"eventId":"333","count":1}]' and p->>'bio'='Public read-only bio','guest could not see public read-only profile');
 perform set_config('request.jwt.claim.sub',friend::text,true);
 perform public.social_act(owner,'follow');
 p:=public.social_profile('AfterOwner');
 perform pg_temp.assert(p->'relationship' @> '{"following":"accepted","followsYou":"accepted","friend":"friends"}','public follow not accepted immediately');
 perform pg_temp.assert(exists(select from aperm_social.notifications where recipient=owner and actor=friend and kind='new_follower'),'accepted follow-back suppressed new-follower notification');
 perform set_config('request.jwt.claim.sub',old_owner::text,true);
 p:=public.social_save('{"visibility":"public","useProfileSharing":true}');
 perform pg_temp.assert(p @> '{"sharingPolicy":"profile","calendarAudience":"everyone","statsAudience":"everyone"}','explicit privacy affirmation did not adopt new mode');
 perform set_config('request.jwt.claim.sub','',true);
 p:=public.social_profile('OldOwner');
 perform pg_temp.assert(p->'calendar'='[]' and p->'stats'->'events'='[]','opted-in old account does not expose intended public fields');
 perform set_config('request.jwt.claim.sub',old_owner::text,true);
 perform public.social_save('{"visibility":"private","useProfileSharing":true}');
 perform set_config('request.jwt.claim.sub',old_friend::text,true);
 p:=public.social_profile('OldOwner');
 perform pg_temp.assert(p->'limited'='true' and p->'calendar'='null' and p->'stats'='null'
   and p->'relationship' @> '{"friend":"friends","legacyFriend":true}',
   'grandfathered Battle friendship alone exposed an opted-in private profile');
 raise notice 'mutual follow, profile privacy, calendar, and Battle checks passed';
end $$;
\endif
