-- Add owner-style period summaries only to the existing privacy-gated stats.
create function aperm_social.stats_base(o uuid) returns jsonb
language sql stable set search_path='' as $$
 with ranked as (select e,ms,
   row_number() over(partition by e order by t desc,k desc) rn,
   count(ms) over(partition by e order by t desc,k desc rows unbounded preceding) valid_rank
   from aperm_social.solve_projection(o)),
 grouped as (select e,count(*) n,min(ms) pb,array_agg(ms order by rn) filter(where rn<=12) window12,
   array_agg(ms order by rn) filter(where rn<=5) window5,
   array_agg(ms order by rn desc) filter(where ms is not null and valid_rank<=30) trend
   from ranked group by e)
 select jsonb_build_object('events',coalesce(jsonb_agg(jsonb_build_object('eventId',e,'count',n,
   'pbMs',pb,'ao5Ms',aperm_social.trimmed(window5,5),'ao12Ms',aperm_social.trimmed(window12,12),
   'trendMs',coalesce(to_jsonb(trend),'[]'::jsonb)) order by e),'[]'::jsonb),
   'practiceSessions',(select count(*) from aperm_sync.entities where account_id=o and kind='practice' and not deleted))
 from grouped
$$;
revoke all on function aperm_social.stats_base(uuid) from public,anon,authenticated;

create or replace function aperm_social.stats(o uuid) returns jsonb
language sql stable set search_path='' as $$
 with solves as materialized (select * from aperm_social.solve_projection(o)),
 periods(period,window_days) as (values ('all',null::integer),('30d',30),('7d',7)),
 selected as (
  select period,e,ms,t,k from periods cross join solves
  where window_days is null or t >= extract(epoch from statement_timestamp())*1000-window_days::bigint*86400000
 ), timed as (
  select period,e,ms,
   case when count(*) over w5=5 and count(ms) over w5>=4 then
    round((sum(ms) over w5-min(ms) over w5-case when count(ms) over w5=5 then max(ms) over w5 else 0 end)/3) end best5,
   case when count(*) over w12=12 and count(ms) over w12>=11 then
    round((sum(ms) over w12-min(ms) over w12-case when count(ms) over w12=12 then max(ms) over w12 else 0 end)/10) end best12
  from selected
  window w5 as (partition by period,e order by t,k rows between 4 preceding and current row),
         w12 as (partition by period,e order by t,k rows between 11 preceding and current row)
 ), summarized as (
  select period,e,count(*) n,min(ms) pb,min(best5) ao5,min(best12) ao12 from timed group by period,e
 )
 select aperm_social.stats_base(o)||jsonb_build_object('periods',(
   select jsonb_object_agg(period,coalesce((select jsonb_agg(jsonb_build_object(
    'eventId',e,'count',n,'pbMs',pb,'ao5Ms',ao5,'ao12Ms',ao12) order by e)
    from summarized s where s.period=p.period),'[]'::jsonb))
   from periods p
 ))
$$;
revoke all on function aperm_social.stats(uuid) from public,anon,authenticated;
