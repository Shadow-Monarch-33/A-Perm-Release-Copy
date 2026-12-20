-- Run on a disposable local database after migration 26.
begin;
create function pg_temp.check_presence(ok boolean, reason text) returns void
language plpgsql as $$ begin if ok is not true then raise exception '%', reason; end if; end $$;

insert into auth.users(id,email,created_at,raw_app_meta_data,raw_user_meta_data)
select id, name || '@presence.invalid', statement_timestamp(), '{"provider":"email"}',
       jsonb_build_object('aperm_username',name,'display_name',name)
from (values
 ('26000000-0000-0000-0000-000000000001'::uuid,'PulseOwner'),
 ('26000000-0000-0000-0000-000000000002'::uuid,'PulseFriend'),
 ('26000000-0000-0000-0000-000000000003'::uuid,'PulseOther')
) accounts(id,name);

select pg_temp.check_presence(
  not has_function_privilege('anon','public.pulse_account_presence(integer)','execute')
  and not has_function_privilege('authenticated','aperm_social.activity(uuid)','execute')
  and not has_table_privilege('authenticated','aperm_social.account_presence','select,insert,update,delete'),
  'private presence or pulse permissions too broad');

set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  perform public.pulse_account_presence(0);
  raise exception 'accepted missing identity';
exception when insufficient_privilege then null; end $$;

select set_config('request.jwt.claim.sub','26000000-0000-0000-0000-000000000001',true);
do $$ begin
  perform public.pulse_account_presence(-1);
  raise exception 'accepted invalid age';
exception when invalid_parameter_value then null; end $$;
select public.pulse_account_presence(300);
select public.pulse_account_presence(0);
reset role;

do $$
declare
  owner constant uuid := '26000000-0000-0000-0000-000000000001';
  friend constant uuid := '26000000-0000-0000-0000-000000000002';
  stranger constant uuid := '26000000-0000-0000-0000-000000000003';
  person jsonb;
begin
  perform pg_temp.check_presence(not exists(select from public.public_cuber_cards where owner_id=owner)
    and not exists(select from aperm_social.profiles where id=owner)
    and not exists(select from public.user_profiles where account_id=owner), 'pulse published or created profile data');
  perform pg_temp.check_presence(aperm_social.activity(owner)='idle'
    and aperm_social.activity(friend)='offline','idle boundary, owner binding or throttle failed');
  perform public.social_ensure_private();
  perform public.set_cuber_status_note(owner, 'Working on F2L', 15);
  update aperm_social.account_presence set last_seen_at=statement_timestamp()-interval '2 minutes' where owner_id=owner;
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity'='offline','heartbeat did not expire');
  perform public.pulse_account_presence(0);
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity'='online','owner without card offline');

  perform set_config('request.jwt.claim.sub',stranger::text,true);
  perform public.social_ensure_private();
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity' is null
    and nullif(public.social_profile('PulseOwner')->>'statusNote','') is null,'stranger saw private presence or status');
  perform set_config('request.jwt.claim.sub',friend::text,true);
  perform public.social_ensure_private();
  insert into aperm_social.follows(src,dst,state) values(friend,owner,'accepted');
  perform pg_temp.check_presence(public.social_people('following')->0->>'activity' is null,'one-way follower saw activity');
  insert into aperm_social.follows(src,dst,state) values(owner,friend,'accepted');
  person:=public.social_people('following')->0;
  perform pg_temp.check_presence(person->>'activity'='online' and not (person ?| array['last_seen_at','last_input_at','lastSeenAt','lastInputAt']),
    'mutual Following projection incorrect');
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity'='online'
    and public.social_profile('PulseOwner')->>'statusNote'='Working on F2L','mutual did not see presence and status');

  update aperm_social.profiles set presence_audience='only_me' where id=owner;
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity' is null,'only-me leaked');
  update aperm_social.profiles set presence_audience='friends' where id=owner;

  perform set_config('request.jwt.claim.sub',owner::text,true);
  perform public.set_cuber_activity(owner,'dnd');
  perform pg_temp.check_presence(aperm_social.activity(owner)='dnd','manual mode lost');
  update aperm_social.account_presence set last_seen_at=statement_timestamp()-interval '2 minutes' where owner_id=owner;
  perform pg_temp.check_presence(aperm_social.activity(owner)='offline','manual status outlived heartbeat');
  perform public.pulse_account_presence(0);
  perform public.set_cuber_activity(owner,'invisible');
  perform set_config('request.jwt.claim.sub',friend::text,true);
  perform pg_temp.check_presence(public.social_people('following')->0->>'activity'='offline','Invisible leaked');
  insert into public.public_cuber_cards(owner_id,display_name,last_seen_at,last_input_at)
    values(owner,'Legacy',statement_timestamp(),statement_timestamp());
  update aperm_social.account_presence set last_seen_at=statement_timestamp()-interval '3 minutes' where owner_id=owner;
  perform pg_temp.check_presence(aperm_social.activity(owner)='offline','legacy pulse bypassed Invisible');
  perform set_config('request.jwt.claim.sub',owner::text,true);
  perform public.set_cuber_activity(owner,'automatic');
  perform pg_temp.check_presence(aperm_social.activity(owner)='online','legacy fallback failed');
  delete from aperm_social.account_presence where owner_id=owner;
  perform pg_temp.check_presence(aperm_social.activity(owner)='online','legacy-only client offline');
  perform public.pulse_account_presence(3600);
  perform pg_temp.check_presence(aperm_social.activity(owner)='idle','fresh account heartbeat did not take precedence');
  perform public.social_act(friend,'block');
  perform set_config('request.jwt.claim.sub',friend::text,true);
  perform pg_temp.check_presence(public.social_profile('PulseOwner')->>'activity' is null
    and public.social_people('following')='[]'::jsonb,'blocked viewer saw presence');
end $$;
rollback;
