-- 빙고·테스트 문구 다듬기 (2026-12-01, 공개 전 피드백 반영). content_first.sql · content_tests_more.sql 다음에 한 번만
-- 원칙: "이 답을 골랐는데 왜 이 유형?" 싶은 보기 고치기 · 시간 순서 맞추기 · 빙고는 행동으로 체크 기준 선명하게
-- 이미 한 참여 기록은 칸·질문 번호(id)로 저장돼 있어서 문구·순서를 바꿔도 그대로 맞는다

do $$
declare
  v_bingo bigint := (select id from public.contents where kind = 'bingo' and title = '대학생 현실 빙고' order by id limit 1);
  v_exam bigint := (select id from public.contents where title = '기말고사 생존 유형 테스트' order by id limit 1);
  v_trip bigint := (select id from public.contents where title = '여행 스타일 테스트' order by id limit 1);
  v_year bigint := (select id from public.contents where title = '연말, 나는 어떤 유형?' order by id limit 1);
begin
  if v_bingo is null or v_exam is null or v_trip is null or v_year is null then
    raise exception '콘텐츠를 찾지 못했어요. content_first.sql · content_tests_more.sql을 먼저 실행해 주세요';
  end if;

  -- ① 빙고: 행동으로 · 중간 등급 이름
  update public.content_items set text = '알람 5개 이상 맞춰 봄' where content_id = v_bingo and text = '알람 5개 이상';
  update public.content_items set text = '하루에 커피 2잔 이상 마셔 봄' where content_id = v_bingo and text = '커피 하루 2잔';
  update public.content_results set name = '캠퍼스 적응 중', tagline = '이젠 수강신청 광탈에도 다음 수가 있다'
   where content_id = v_bingo and key = 'normal';

  -- ② 기말고사
  update public.content_results set name = '플래너만 보면 전 과목 A+' where content_id = v_exam and key = 'planner';
  update public.content_options o set text = '난 내일 아침에 할래'
    from public.content_items i where i.id = o.item_id and i.content_id = v_exam and o.text = '난 혼자가 편해';
  update public.content_options o set text = '일찍 자고 내일 아침부터 놀기'
    from public.content_items i where i.id = o.item_id and i.content_id = v_exam and o.text = '일단 14시간 수면';
  -- 시간순: 밤 10시(7번) → 6번, 자정(6번) → 7번 "시험 당일 · 0시"
  update public.content_items set sort_order = 100 where content_id = v_exam and scene = 'D-1 · 밤 12시';
  update public.content_items set sort_order = 6 where content_id = v_exam and scene = 'D-1 · 밤 10시';
  update public.content_items set sort_order = 7, scene = '시험 당일 · 0시' where content_id = v_exam and sort_order = 100;

  -- ③ 여행: "첫날 밤 10시"(8번)를 체크인 다음(4번)으로, 4~7번은 한 칸씩 뒤로
  update public.content_items set sort_order = sort_order + 100 where content_id = v_trip and sort_order between 4 and 8;
  update public.content_items set sort_order = 4 where content_id = v_trip and sort_order = 108;
  update public.content_items set sort_order = sort_order - 99 where content_id = v_trip and sort_order between 104 and 107;
  update public.content_options o set text = '숙소로 돌아가 한숨 쉰다'
    from public.content_items i where i.id = o.item_id and i.content_id = v_trip and o.text = '근처 카페로 피신';
  update public.content_items set text = '비행기 출발까지 4시간 남았다.' where content_id = v_trip and text = '비행기까지 4시간 남았다.';
  -- 엑셀 유형이 너무 자주 나와서 하나를 즉흥으로
  update public.content_options o set text = '동네 한 바퀴 더 돈다', result_key = 'free'
    from public.content_items i where i.id = o.item_id and i.content_id = v_trip and o.text = '공항 가는 시간부터 계산';

  -- ④ 연말
  update public.content_options o set text = '어제 건넨 선물, 마음에 드는지 슬쩍 물어본다'
    from public.content_items i where i.id = o.item_id and i.content_id = v_year and o.text = '받은 선물 언박싱';
  update public.content_items set text = '새해를 어떻게 맞이할래?' where content_id = v_year and text = '새해 카운트다운은 어디서?';
  update public.content_options o set text = '사람 많은 거리에서 카운트다운'
    from public.content_items i where i.id = o.item_id and i.content_id = v_year and o.text = '사람 많은 거리에서';
  update public.content_options o set text = '이불 속에서 조용히'
    from public.content_items i where i.id = o.item_id and i.content_id = v_year and o.text = '이불 속에서';
  update public.content_options o set text = '위시리스트에 담아 두고 할인할 때 사기'
    from public.content_items i where i.id = o.item_id and i.content_id = v_year and o.text = '저축하기';
end;
$$;

-- 확인: 바뀐 문구가 보이면 성공 (8줄)
select '빙고' as 어디, text as 문구 from public.content_items where text in ('알람 5개 이상 맞춰 봄', '하루에 커피 2잔 이상 마셔 봄')
union all select '빙고 등급', name from public.content_results where name = '캠퍼스 적응 중'
union all select '기말 유형', name from public.content_results where name = '플래너만 보면 전 과목 A+'
union all select '기말 7번', i.sort_order || ' · ' || i.scene from public.content_items i where i.scene = '시험 당일 · 0시'
union all select '여행 4번', i.sort_order || ' · ' || i.scene from public.content_items i where i.scene = '첫날 밤 10시'
union all select '여행 보기', text || ' → ' || result_key from public.content_options where text = '동네 한 바퀴 더 돈다'
union all select '연말 질문', text from public.content_items where text = '새해를 어떻게 맞이할래?';
