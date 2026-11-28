-- 관리자 페이지(admin.html)의 '응답 현황'용. SQL Editor에서 한 번 실행한다.
-- 개인 응답이나 ID는 돌려주지 않고 숫자만 센다.
create or replace function public.survey_stats()
returns jsonb
language sql security definer set search_path = public as $$
  with r as (
    select *, coalesce((payload->'device'->>'pilot')::boolean, false) as pilot from responses
  )
  select jsonb_build_object(
    'started', (select count(*) from r where not pilot),
    'completed', (select count(*) from r where completed and not pilot and not withdrawn),
    'withdrawn', (select count(*) from r where withdrawn and not pilot),
    'pilot', (select count(*) from r where pilot),
    'figures', (select count(*) from figures),
    'byTeam', (select coalesce(jsonb_object_agg(team, n), '{}'::jsonb) from (
      select team, count(*) n from r where completed and not pilot and not withdrawn group by team) t),
    'byCell', (select coalesce(jsonb_object_agg(cell, n), '{}'::jsonb) from (
      select cell_label || '-' || cell_order as cell, count(*) n from r
      where completed and not pilot and not withdrawn and team in ('t1', 'geng') group by 1) c)
  );
$$;

grant execute on function public.survey_stats() to anon;
