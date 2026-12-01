-- 홈 "오늘의 질문" 카드가 안 보일 때 확인 (2026-12-01). SQL Editor에서 통째로 실행. 아무것도 바꾸지 않는다
-- 결과는 빨간 오류 칸에 나온다 (일부러 오류를 내서 바뀐 것 없이 끝냄)
--   · "오늘 질문 없음" → 오늘 날짜 질문이 없음 (오늘의 질문 SQL을 더 넣어야 함)
--   · "결과: {...}"    → 서버는 정상 (앱 쪽 문제)
--   · 그 밖의 오류     → 서버 함수 오류 (오류 문장을 그대로 보내 주세요)
do $$
declare
  v_uid uuid;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_res jsonb;
begin
  if not exists (select 1 from public.daily_questions where day = v_today) then
    raise exception '오늘 질문 없음 (오늘 %)', v_today;
  end if;
  select id into v_uid from public.profiles where account_type = 'student' limit 1;
  perform set_config('request.jwt.claim.sub', v_uid::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', v_uid)::text, true);
  v_res := public.get_today_daily();
  raise exception '결과: %', left(v_res::text, 300);
end;
$$;
