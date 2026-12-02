-- 12/3 SQL 적용 확인 (읽기만). 치이카와_숨김 1 이상 · 바뀐_함수 5 이상 · 싱크_칸 true
select (select count(*) from public.worldcups where hidden and title like '%치이카와%') as 치이카와_숨김,
       (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosrc like '%visible_worldcups%') as 바뀐_함수,
       exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'friend_syncs' and column_name = 'answers_ok')
       and exists (select 1 from pg_proc where proname = 'get_sync' and prosrc like '%answers_ok%') as 싱크_칸,
       (select count(*) from public.friend_syncs where answers_ok) as 답이_보이는_사이,
       (select value from public.point_rules where key = 'result_min_count') as 최소공개인원,
       (select title || ' · ' || to_char(closes_at at time zone 'Asia/Seoul', 'MM/DD HH24:MI') from public.surveys
         where title like '[최종 피드백]%' order by created_at desc limit 1) as 최종설문;
