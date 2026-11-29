-- 웰컴 미션 내역 (2026-11-23). SQL Editor에서 하나씩 골라 실행. 아무것도 바꾸지 않는다 (읽기만)
-- 운영자(admin)는 뺀다. 메일은 넣지 않고 닉네임만

-- ① 테스터별: 시작일 · 오늘 몇 일차 · 받은 미션 수 · 받은 포인트 · 받은 일차 목록 · 놓친(열렸는데 안 받은) 일차
with me as (
  select p.id, p.nickname, mp.started_on,
         least(14, ((now() at time zone 'Asia/Seoul')::date - mp.started_on) + 1) as today_day
    from public.mission_progress mp
    join public.profiles p on p.id = mp.user_id
   where p.role <> 'admin'
)
select me.nickname as 닉네임,
       me.started_on as 시작일,
       me.today_day as 오늘_일차,
       count(c.id) filter (where m.day is not null) as 받은_미션,
       coalesce(sum(c.amount), 0) as 받은_포인트_보너스포함,
       string_agg(m.day::text, ',' order by m.day) as 받은_일차,
       (select string_agg(m2.day::text, ',' order by m2.day)
          from public.missions m2
         where m2.active and m2.day <= me.today_day
           and not exists (select 1 from public.mission_claims c2 where c2.user_id = me.id and c2.code = m2.code)) as 놓친_일차,
       bool_or(c.code = 'bonus_week') as 일주_완주
  from me
  left join public.mission_claims c on c.user_id = me.id
  left join public.missions m on m.code = c.code
 group by me.id, me.nickname, me.started_on, me.today_day
 order by 받은_미션 desc, me.nickname;

-- ② 미션별: 몇 명이 받았나 (열린 사람 수 대비)
-- with me as (
--   select mp.user_id, least(14, ((now() at time zone 'Asia/Seoul')::date - mp.started_on) + 1) as today_day
--     from public.mission_progress mp join public.profiles p on p.id = mp.user_id where p.role <> 'admin'
-- )
-- select m.day as 일차, m.title as 미션,
--        (select count(*) from me where me.today_day >= m.day) as 열린_사람,
--        (select count(*) from public.mission_claims c join me on me.user_id = c.user_id where c.code = m.code) as 받은_사람
--   from public.missions m
--  where m.active
--  order by m.day;
