-- 콘텐츠 틀 확인 (2026-11-30). content_first.sql 실행 뒤에 실행
-- 아무 학생 한 명인 척 빙고·테스트를 두 번씩 제출해 보고, 결과와 포인트(처음 1번만)를 확인한다
-- ⚠️ 결과는 일부러 "오류(ERROR)" 모양으로 나온다: 오류로 끝나면 위에서 한 제출·포인트가 전부 자동으로 취소돼서
--    실제 데이터에 아무것도 남지 않는다. 빨간 글씨 안의 "확인 결과" 내용을 읽으면 된다

do $$
declare
  v_uid uuid := (select id from public.profiles where account_type = 'student' and role <> 'admin' order by created_at limit 1);
  v_bingo bigint := (select id from public.contents where kind = 'bingo' order by id limit 1);
  v_test bigint := (select id from public.contents where kind = 'test' order by id limit 1);
  v_cells jsonb;
  v_choices jsonb;
  r1 jsonb;
  r2 jsonb;
  v_paid integer;
  v_bad text;
  v_msg text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', v_uid, 'role', 'authenticated')::text, true);

  -- 빙고: 첫 줄 4칸 + 하나 더 = 5칸, 1줄
  select jsonb_agg(id) into v_cells from (select id from public.content_items where content_id = v_bingo order by sort_order limit 5) x;
  r1 := public.submit_content(v_bingo, jsonb_build_object('checked', v_cells));
  r2 := public.submit_content(v_bingo, jsonb_build_object('checked', v_cells));
  v_msg := format('① 빙고: %s · %s칸 · %s줄 · 처음 +%sP · 두 번째 +%sP (0이면 정상)',
    r1 -> 'result' ->> 'name', r1 ->> 'score', r1 ->> 'lines', r1 ->> 'awarded', r2 ->> 'awarded');

  -- 테스트: 질문마다 첫 번째 보기
  select jsonb_agg(o.id) into v_choices from public.content_items i
    join lateral (select id from public.content_options where item_id = i.id order by sort_order limit 1) o on true
   where i.content_id = v_test;
  r1 := public.submit_content(v_test, jsonb_build_object('choices', v_choices));
  r2 := public.submit_content(v_test, jsonb_build_object('choices', v_choices));
  v_msg := v_msg || format(' / ② 테스트: %s · 처음 +%sP · 두 번째 +%sP (0이면 정상)',
    r1 -> 'result' ->> 'name', r1 ->> 'awarded', r2 ->> 'awarded');

  select count(*) into v_paid from public.point_ledger where user_id = v_uid and reason = 'content';
  v_msg := v_msg || format(' / ③ 콘텐츠 포인트 줄 수: %s (2면 정상)', v_paid);

  -- 잘못된 제출은 거부 (질문 하나 빠뜨림)
  begin
    perform public.submit_content(v_test, jsonb_build_object('choices', v_choices - 0));
    v_bad := '통과됨 (문제!)';
  exception when others then
    v_bad := '거부됨 (정상)';
  end;
  v_msg := v_msg || ' / ④ 잘못된 제출: ' || v_bad;

  -- 일부러 오류로 끝내서 위의 모든 변경을 취소한다
  raise exception '확인 결과 → %', v_msg;
end;
$$;
