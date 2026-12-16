-- Existing profiles keep their current disclosure until the owner explicitly
-- saves the new visibility rules. Do not expand search or share-link admission.
alter table aperm_social.profiles add column profile_summary_sharing boolean not null default false;

create or replace function public.social_me() returns jsonb
language sql stable security definer set search_path='' as $$
 select aperm_social.display_username(aperm_social.me_base())
   || jsonb_build_object('sharingPolicy',p.sharing_policy,'profileSummarySharing',p.profile_summary_sharing)
 from aperm_social.profiles p where p.id=auth.uid()
$$;

alter function public.social_save(jsonb) set schema aperm_social;
alter function aperm_social.social_save(jsonb) rename to save_profile_settings_v1;
revoke all on function aperm_social.save_profile_settings_v1(jsonb) from public,anon,authenticated;

create function public.social_save(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 adopt boolean:=coalesce(p_settings->'useProfileSummarySharing'='true'::jsonb,false);
begin
 if adopt and (actor is null or coalesce(p_settings->>'visibility','') not in ('private','public')) then
   raise exception 'Choose a profile visibility before enabling profile summaries.';
 end if;
 perform aperm_social.save_profile_settings_v1(case when adopt then p_settings||'{"useProfileSharing":true}'::jsonb else p_settings end);
 if adopt then update aperm_social.profiles set profile_summary_sharing=true where id=actor; end if;
 return public.social_me();
end $$;
revoke all on function public.social_save(jsonb) from public,anon,authenticated;
grant execute on function public.social_save(jsonb) to authenticated;

create function aperm_social.profile_summary(o uuid) returns jsonb
language sql stable set search_path='' as $$
 with ranked as (
   select e,ms,row_number() over(partition by e order by t desc,k desc) rn
   from aperm_social.solve_projection(o)
 ), grouped as (
   select e,count(*) n,min(ms) pb,array_agg(ms order by rn) filter(where rn<=12) window12,
     array_agg(ms order by rn) filter(where rn<=5) window5
   from ranked group by e
 )
 select jsonb_build_object('events',coalesce(jsonb_agg(jsonb_build_object(
   'eventId',e,'count',n,'pbMs',pb,
   'ao5Ms',aperm_social.trimmed(window5,5),'ao12Ms',aperm_social.trimmed(window12,12)
 ) order by e),'[]'::jsonb))
 from grouped
$$;
revoke all on function aperm_social.profile_summary(uuid) from public,anon,authenticated;

alter function public.social_profile(text) set schema aperm_social;
alter function aperm_social.social_profile(text) rename to profile_v1;
revoke all on function aperm_social.profile_v1(text) from public,anon,authenticated;

create function public.social_profile(p_handle text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 v uuid:=auth.uid(); p aperm_social.profiles%rowtype;
 base jsonb;
begin
 select pp.* into p from aperm_social.handles h join aperm_social.profiles pp on pp.id=h.owner_id
 where h.handle=lower(trim(p_handle));
 if not found or aperm_social.blocked(v,p.id) then return null; end if;
 if p.profile_summary_sharing and p.visibility='private' and v is distinct from p.id
   and not aperm_social.is_mutual(v,p.id) then
   -- Explicit allowlist. Only relationship/route metadata and the four figures.
   return jsonb_build_object('id',p.id,'handle',p.handle,'displayName',p.display_name,
     'visibility','private','limited',true,'profileAccess','summary',
     'relationship',aperm_social.rel(v,p.id),'stats',aperm_social.profile_summary(p.id));
 end if;
 base:=aperm_social.profile_v1(p_handle);
 if base is null then return null; end if;
 return base||jsonb_build_object('profileAccess',case when (base->>'limited')::boolean then 'limited' else 'full' end);
end $$;
revoke all on function public.social_profile(text) from public,anon,authenticated;
grant execute on function public.social_profile(text) to anon,authenticated;
