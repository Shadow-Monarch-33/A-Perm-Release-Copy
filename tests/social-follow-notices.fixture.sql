-- Run only on a disposable Supabase schema through migration 24 or later.
\set ON_ERROR_STOP on
begin;
create function pg_temp.require(condition boolean,message text) returns void
language plpgsql as $$ begin if condition is not true then raise exception '%',message; end if; end $$;

insert into auth.users(id,email,created_at,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
select p.id,p.name||'@aperm-notice-fixture.invalid',now(),now(),'{"provider":"email"}',
       jsonb_build_object('aperm_username',p.name,'display_name',p.name)
from (values
 ('24242424-0000-4000-8000-000000000001'::uuid,'NoticeOwner'),
 ('24242424-0000-4000-8000-000000000002'::uuid,'NoticePublic'),
 ('24242424-0000-4000-8000-000000000003'::uuid,'NoticePrivate'),
 ('24242424-0000-4000-8000-000000000004'::uuid,'NoticeDeclined')
) p(id,name);

-- Reuse one transaction so checks never touch an existing or hosted account.
do $$
declare
 owner constant uuid:='24242424-0000-4000-8000-000000000001';
 public_cuber constant uuid:='24242424-0000-4000-8000-000000000002';
 private_cuber constant uuid:='24242424-0000-4000-8000-000000000003';
 declined_cuber constant uuid:='24242424-0000-4000-8000-000000000004';
 cuber uuid; notice_id uuid; created timestamptz; read_time timestamptz; update_result jsonb;
begin
 perform pg_temp.require(not has_function_privilege('anon','public.social_act_on_follow_notice(uuid,text)','EXECUTE'),
                        'sign-in must be required for notification actions');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_ensure_private();
 foreach cuber in array array[public_cuber,private_cuber] loop
   perform set_config('request.jwt.claim.sub',cuber::text,true);
   perform public.social_ensure_private();
   if cuber=public_cuber then
     perform public.social_save('{"visibility":"public","useProfileSharing":true,"useProfileSummarySharing":true}');
   end if;
   perform public.social_act(owner,'follow');
   select id,created_at into strict notice_id,created from aperm_social.notifications
   where recipient=owner and actor=cuber and kind='follow_request';
   perform set_config('request.jwt.claim.sub',owner::text,true);
   perform pg_temp.require(public.social_unread_count()=1,'pending notification was not unread');
   update_result:=public.social_act_on_follow_notice(notice_id,'accept');
   perform pg_temp.require(update_result @> '{"kind":"follow_request_approved","relationship":{"followsYou":"accepted","following":"none"}}',
                          'accept did not return verified one-way state');
   read_time:=(update_result->>'readAt')::timestamptz;
   perform pg_temp.require(read_time is not null and public.social_unread_count()=0 and exists(
     select from aperm_social.notifications where id=notice_id and created_at=created
       and recipient=owner and actor=cuber and read_at=read_time and kind='follow_request_approved'
   ),'accept changed the row identity or left it unread');
   perform pg_temp.require(public.social_act_on_follow_notice(notice_id,'decline') is null,
                          'stale decline unexpectedly undid acceptance');
   perform set_config('request.jwt.claim.sub',cuber::text,true);
   perform pg_temp.require(public.social_profile('noticeowner')->>'profileAccess' <> 'full',
                          'a one-way approved follow exposed the private owner profile');
   perform set_config('request.jwt.claim.sub',owner::text,true);
   update_result:=public.social_act_on_follow_notice(notice_id,'follow_back');
   if cuber=public_cuber then
     perform pg_temp.require(update_result @> '{"kind":"follow_request_approved","relationship":{"followsYou":"accepted","following":"accepted","friend":"friends"}}',
                            'following back to a public profile should be direct');
   else
     perform pg_temp.require(update_result @> '{"kind":"follow_request_approved","relationship":{"followsYou":"accepted","following":"pending","friend":"none"}}',
                            'following back to a private profile must make a new request');
     perform pg_temp.require(not aperm_social.is_mutual(owner,cuber) and public.social_profile('NoticePrivate')->>'profileAccess' <> 'full',
                            'a pending reverse follow unlocked the private profile');
     perform set_config('request.jwt.claim.sub',cuber::text,true);
     perform pg_temp.require(public.social_unread_count()=2 and exists(
       select from aperm_social.notifications where recipient=cuber and actor=owner and kind='follow_request' and read_at is null
     ),'private owner did not receive their own unread request after follow back');
     perform public.social_act(owner,'accept_follow');
     perform set_config('request.jwt.claim.sub',owner::text,true);
     perform pg_temp.require(aperm_social.is_mutual(owner,cuber),'explicit approval did not finish the mutual follows');
     perform pg_temp.require(public.social_unread_count()=1,'only the new follow_accepted event should be unread');
     perform public.social_mark_read(null);
   end if;
   perform pg_temp.require((update_result->>'readAt')::timestamptz=read_time and public.social_unread_count()=0 and exists(
     select from jsonb_array_elements(public.social_inbox(0)) as notes(value)
       where value->>'id'=notice_id::text and value->>'kind'='follow_request_approved'
   ),'follow back removed the accepted row or made it unread');
 end loop;

 perform set_config('request.jwt.claim.sub',declined_cuber::text,true);
 perform public.social_ensure_private();
 perform public.social_act(owner,'follow');
 select id into strict notice_id from aperm_social.notifications
 where recipient=owner and actor=declined_cuber and kind='follow_request';
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform pg_temp.require(public.social_act_on_follow_notice(notice_id,'decline') @> '{"dismissed":true}',
                        'decline should dismiss a pending request');
 perform pg_temp.require(not exists(select from aperm_social.notifications where id=notice_id)
   and public.social_unread_count()=0
   and (select count(*) from aperm_social.notifications where recipient=owner and kind='follow_request_approved')=2,
   'decline lost history or altered unread status');
 -- The generic action used by Profile and "started following you" notices
 -- must obey the same rules even when going directly from a public follower.
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(public_cuber,'unfollow');
 perform set_config('request.jwt.claim.sub',public_cuber::text,true);
 perform public.social_act(owner,'unfollow');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(public_cuber,'follow');
 perform set_config('request.jwt.claim.sub',public_cuber::text,true);
 perform public.social_act(owner,'follow');
 perform pg_temp.require(aperm_social.rel(public_cuber,owner) @> '{"following":"pending","followsYou":"accepted","friend":"none"}'
   and public.social_profile('NoticeOwner')->>'profileAccess'<>'full'
   and public.social_friend_analytics('NoticeOwner') is null,'the normal Follow back path bypassed private approval');
 perform set_config('request.jwt.claim.sub',owner::text,true);
 perform public.social_act(public_cuber,'accept_follow');
 perform pg_temp.require(aperm_social.is_mutual(owner,public_cuber),'accepted normal Follow back did not become mutual');
 perform public.social_act(public_cuber,'follow');
 perform pg_temp.require(aperm_social.is_mutual(owner,public_cuber),'existing mutual follows did not remain accepted');
 raise notice 'notification history, read counts, private follow-back paths, and explicit consent verified';
end $$;
rollback;
