-- 첫 콘텐츠: 2026 2학기 현실 빙고(4×4) + 기말고사 생존 유형 테스트 (2026-11-30)
-- 20261130000001_contents.sql 실행 뒤에 한 번만 실행. 두 번 실행하면 같은 콘텐츠가 두 개 생긴다
-- TODO(임시): 빙고 칸·등급 이름, 테스트 유형 이름·문구는 기획팀이 다듬기 전 초안 · 12/2~12/4 기획팀 문구로 교체 · docs/content/콘텐츠-확장-기획.md
-- 캐릭터: 앱에 있는 그림 이름 (cheer, study, chef, phone, question, coin)

do $$
declare
  v_id bigint;
  v_item bigint;
  v_cells text[] := array[
    '알람 5개 이상', '마감 1분 전 제출', '출석 직전 전력질주', '공강에 낮잠',
    '교수님 메일 3번 고침', '학식 보고 탈주', '수강신청 광탈', '녹화 강의 밀림',
    '시험 전날 밤샘', '학생증 잃어버림', '커피 하루 2잔', '강의실 잘못 감',
    '교재 사고 안 폄', '팀플 PPT 독박', '장바구니만 채움', '시험범위 듣고 멘붕'];
  v_q jsonb;
  v_o jsonb;
  v_qi integer := 0;
  v_oi integer;
begin
  -- 1. 현실 빙고 (홈 배너는 발표일까지)
  insert into public.contents (kind, title, description, emoji, season, grid_size, featured_until, sort_order)
  values ('bingo', '대학생 현실 빙고', '해 본 적 있으면 체크! 나는 몇 칸일까?', '📋', '2026 2학기', 4,
          '2026-12-18 23:59:00+09', 1)
  returning id into v_id;

  insert into public.content_items (content_id, sort_order, text)
  select v_id, s.ord, s.cell from unnest(v_cells) with ordinality as s(cell, ord);

  insert into public.content_results (content_id, key, sort_order, name, tagline, character, min_score, max_score) values
    (v_id, 'fresh', 1, '새내기 감성', '아직은 대학생활이 설레는 사람', 'cheer', 0, 4),
    (v_id, 'normal', 2, '평범한 대학생', '누구나 겪는 만큼 겪은 사람', 'question', 5, 8),
    (v_id, 'pro', 3, '프로 생존러', '이 정도면 대학생활 베테랑', 'study', 9, 12),
    (v_id, 'master', 4, '대학생활 만렙', '겪을 건 다 겪어 본 사람', 'coin', 13, 16);

  -- 2. 기말고사 생존 유형 테스트
  insert into public.contents (kind, title, description, emoji, season, sort_order)
  values ('test', '기말고사 생존 유형 테스트', '시험 기간, 나는 어떤 사람일까? 질문 10개', '📚', '2026 2학기', 2)
  returning id into v_id;

  insert into public.content_results (content_id, key, sort_order, name, tagline, traits, character) values
    (v_id, 'dawn', 1, '새벽 5시 각성형', '잠은 포기 못 해도 아침 집중력은 전설급', array['알람 3개', '아침형 인간', '일찍 자기'], 'cheer'),
    (v_id, 'night', 2, '3일 만에 15주 압축하는 인간', '마감이 다가올수록 초인이 된다', array['밤샘 장인', '에너지드링크', '벼락치기'], 'study'),
    (v_id, 'cafe', 3, '공부보다 카페 출석률이 높은 인간', '카페에 자리 잡으면 하루 종일', array['카공 정착', '아아 필수', '노트북 충전기'], 'chef'),
    (v_id, 'summary', 4, '단톡방 요약본 수집가', '정보력으로 승부하는 사람', array['족보 탐색', '단톡방 순찰', '기출 우선'], 'phone'),
    (v_id, 'planner', 5, '플래너는 서울대, 실행력은 휴학', '계획표는 세 번 새로 짰는데 공부는 1페이지', array['계획표 장인', '형광펜 부자', 'D-1 각성'], 'question'),
    (v_id, 'zen', 6, '성적보다 마음의 평화', '될 대로 되라, 그래도 괜찮아', array['해탈', '긍정왕', '시험 끝나면 치킨'], 'coin');

  for v_q in select * from jsonb_array_elements('[
    {"scene": "시험 2주 전", "text": "시험 시간표가 떴다. 너는?", "options": [
      ["바로 계획표부터 짠다", "planner"], ["아직 2주나 남았네", "zen"], ["족보 있는지 단톡방 확인", "summary"], ["오늘부터 일찍 자는 습관", "dawn"]]},
    {"scene": "공부 시작 직전", "text": "책상이 너무 지저분하다.", "options": [
      ["정리부터 1시간", "planner"], ["그냥 카페로 간다", "cafe"], ["침대로 직행", "zen"], ["밤에 하면 되지", "night"]]},
    {"scene": "D-7 · 오후", "text": "같이 공부하자는 친구 연락이 왔다.", "options": [
      ["카페 자리 맡아 둘게", "cafe"], ["요약본 공유하자", "summary"], ["난 혼자가 편해", "dawn"], ["밤에 영상통화로 하자", "night"]]},
    {"scene": "D-3", "text": "진도가 반도 안 나갔다.", "options": [
      ["계획표를 다시 짠다", "planner"], ["오늘부터 밤샘", "night"], ["기출만 본다", "summary"], ["될 대로 되라", "zen"]]},
    {"scene": "D-2 · 아침", "text": "도서관 자리가 꽉 찼다.", "options": [
      ["단골 카페로", "cafe"], ["내일 새벽에 다시 온다", "dawn"], ["집에서 하지 뭐", "zen"], ["24시 스터디카페", "night"]]},
    {"scene": "D-1 · 밤 12시", "text": "범위의 절반도 못 봤다.", "options": [
      ["지금부터 진짜 시작, 밤샘", "night"], ["요약본부터 찾는다", "summary"], ["자고 새벽 5시 기상", "dawn"], ["이번 시험은 마음을 비운다", "zen"]]},
    {"scene": "D-1 · 밤 10시", "text": "야식 유혹이 온다.", "options": [
      ["먹으면서 공부한다", "night"], ["먹고 바로 잔다", "dawn"], ["카페 디저트로 대신", "cafe"], ["시험 끝나고 먹을 목록에 적는다", "planner"]]},
    {"scene": "시험 10분 전", "text": "시험장 앞이다.", "options": [
      ["요약본 마지막으로 훑기", "summary"], ["계획대로 오답 노트", "planner"], ["눈 감고 명상", "zen"], ["커피 한 잔 수혈", "cafe"]]},
    {"scene": "시험 시작", "text": "아는 문제가 하나도 없다.", "options": [
      ["일단 다 쓴다", "night"], ["이건 운명이다", "zen"], ["족보에서 본 것 같은데", "summary"], ["다음 시험 계획부터", "planner"]]},
    {"scene": "시험 끝!", "text": "드디어 종강이다.", "options": [
      ["바로 치킨", "zen"], ["다음 학기 계획 점검", "planner"], ["단골 카페에서 쉬기", "cafe"], ["일단 14시간 수면", "dawn"]]}
  ]'::jsonb) loop
    v_qi := v_qi + 1;
    insert into public.content_items (content_id, sort_order, text, scene)
    values (v_id, v_qi, v_q ->> 'text', v_q ->> 'scene')
    returning id into v_item;
    v_oi := 0;
    for v_o in select * from jsonb_array_elements(v_q -> 'options') loop
      v_oi := v_oi + 1;
      insert into public.content_options (item_id, sort_order, text, result_key)
      values (v_item, v_oi, v_o ->> 0, v_o ->> 1);
    end loop;
  end loop;
end;
$$;

-- 확인: 빙고 칸 16 · 등급 4 / 테스트 질문 10 · 보기 40 · 유형 6
select c.title,
       (select count(*) from public.content_items i where i.content_id = c.id) as 칸_질문,
       (select count(*) from public.content_options o join public.content_items i on i.id = o.item_id where i.content_id = c.id) as 보기,
       (select count(*) from public.content_results r where r.content_id = c.id) as 결과
  from public.contents c order by c.id;
