-- Run only against the isolated Supabase DB. Transient fixture rows, no data
-- persists. Authentication / RLS is separately exercised against GoTrue.
begin;
do $$
declare viewer uuid:=gen_random_uuid(); candidate uuid; i int; h text; page_one jsonb; page_two jsonb; prefix text:='pg'||substr(replace(gen_random_uuid()::text,'-',''),1,12);
begin
 insert into auth.users(id) values(viewer);
 insert into aperm_social.profiles(id,handle,display_name) values(viewer,prefix||'_viewer','Paging viewer');
 for i in 1..23 loop
  candidate:=gen_random_uuid(); h:=prefix||'_'||lpad(i::text,2,'0');
  insert into auth.users(id) values(candidate);
  insert into aperm_social.profiles(id,handle,display_name,visibility,discoverable) values(candidate,h,h,'public',true);
  insert into aperm_social.follows values(candidate,viewer,'accepted');
 end loop;
 perform set_config('request.jwt.claim.sub',viewer::text,true);
 perform set_config('request.jwt.claims',json_build_object('sub',viewer,'role','authenticated')::text,true);
 page_one:=public.social_people('search',prefix,0,null);page_two:=public.social_people('search',prefix,20,null);
 if jsonb_array_length(page_one)<>20 or jsonb_array_length(page_two)<>3
 or (page_one->19->>'handle')>= (page_two->0->>'handle')
 or public.social_people('search',prefix,40,null)<>'[]'::jsonb then raise exception 'search pagination failed'; end if;
 page_one:=public.social_people('followers','',0,null);page_two:=public.social_people('followers','',20,null);
 if jsonb_array_length(page_one)<>20 or jsonb_array_length(page_two)<>3
 or (page_one->19->>'handle')>= (page_two->0->>'handle') then raise exception 'list pagination failed'; end if;
end $$;
rollback;
