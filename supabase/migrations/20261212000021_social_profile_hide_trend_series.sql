create or replace function public.social_profile(p_handle text) returns jsonb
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
 -- Other viewers get aggregates and practice activity, not raw per-solve
 -- durations. Owner-facing analytics and the owner's own projection are unchanged.
 if v is distinct from p.id and jsonb_typeof(base#>'{stats,events}')='array' then
   base:=jsonb_set(base,'{stats,events}',(
     select coalesce(jsonb_agg(e-'trendMs' order by ord),'[]'::jsonb)
     from jsonb_array_elements(base#>'{stats,events}') with ordinality as items(e,ord)
   ));
 end if;
 return base||jsonb_build_object('profileAccess',case when (base->>'limited')::boolean then 'limited' else 'full' end);
end $$;
