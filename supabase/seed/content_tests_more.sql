-- 유형 테스트 2개 추가: 여행 스타일 · 연말 유형 (2026-12-01, content_first.sql 다음에 한 번만 실행)
-- TODO(임시): 질문·유형 문구는 Claude 초안 · 기획팀이 다듬으면 교체 · docs/content/콘텐츠-확장-기획.md
-- 캐릭터: 앱에 있는 그림 이름 (cheer, study, chef, phone, question, coin, headset)

create or replace function pg_temp.add_test(p_title text, p_desc text, p_emoji text, p_season text, p_sort integer,
                                            p_results jsonb, p_questions jsonb)
returns bigint
language plpgsql
as $$
declare
  v_id bigint;
  v_item bigint;
  v_q jsonb;
  v_o jsonb;
  v_r jsonb;
  v_qi integer := 0;
  v_oi integer;
  v_ri integer := 0;
begin
  insert into public.contents (kind, title, description, emoji, season, sort_order)
  values ('test', p_title, p_desc, p_emoji, p_season, p_sort)
  returning id into v_id;

  for v_r in select * from jsonb_array_elements(p_results) loop
    v_ri := v_ri + 1;
    insert into public.content_results (content_id, key, sort_order, name, tagline, traits, character)
    values (v_id, v_r ->> 'key', v_ri, v_r ->> 'name', v_r ->> 'tagline',
            array(select jsonb_array_elements_text(v_r -> 'traits')), v_r ->> 'character');
  end loop;

  for v_q in select * from jsonb_array_elements(p_questions) loop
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
  return v_id;
end;
$$;

-- 1. 여행 스타일 (상시)
select pg_temp.add_test('여행 스타일 테스트', '여행 가면 나는 어떤 사람? 질문 10개', '🧳', null, 3,
'[
  {"key": "plan", "name": "엑셀 일정표 장인", "tagline": "분 단위 일정표, 맛집 웨이팅 시간까지 계산 완료", "traits": ["계획 100%", "엑셀", "플랜 B"], "character": "question"},
  {"key": "free", "name": "발길 닿는 대로 즉흥러", "tagline": "지도는 켜 두지만 보지는 않는 사람", "traits": ["즉흥 100%", "골목 탐험", "계획표 0장"], "character": "headset"},
  {"key": "food", "name": "먹으러 여행 가는 사람", "tagline": "관광지는 몰라도 맛집 지도는 완벽", "traits": ["맛집 리스트", "하루 다섯 끼", "웨이팅 OK"], "character": "chef"},
  {"key": "photo", "name": "인생샷 사냥꾼", "tagline": "같은 자리에서 사진 100장, 건지는 건 1장", "traits": ["포토존", "보정 필수", "노을 맛집"], "character": "phone"},
  {"key": "rest", "name": "숙소가 곧 여행지", "tagline": "좋은 숙소에서 푹 쉬는 게 최고의 여행", "traits": ["호캉스", "늦잠", "룸서비스"], "character": "coin"}
]'::jsonb,
'[
  {"scene": "여행 한 달 전", "text": "친구가 여행 가자고 했다. 제일 먼저 하는 일은?", "options": [
    ["일정표 파일부터 만든다", "plan"], ["맛집부터 저장한다", "food"], ["숙소 사진부터 본다", "rest"], ["일단 표부터 끊는다", "free"]]},
  {"scene": "짐 싸는 날", "text": "캐리어를 싸는데…", "options": [
    ["체크리스트대로 하나씩", "plan"], ["사진 찍을 옷 위주로", "photo"], ["대충 넣고 없으면 사지 뭐", "free"], ["잠옷이랑 슬리퍼는 꼭", "rest"]]},
  {"scene": "도착 첫날 · 오후 3시", "text": "숙소 체크인 직후, 너는?", "options": [
    ["바로 일정 시작", "plan"], ["일단 침대에 눕는다", "rest"], ["근처 맛집으로 직행", "food"], ["동네 산책하며 탐색", "free"]]},
  {"scene": "둘째 날 · 아침 9시", "text": "계획한 맛집이 문을 닫았다.", "options": [
    ["플랜 B 식당으로 이동", "plan"], ["걷다가 끌리는 곳으로", "free"], ["리뷰부터 다시 검색", "food"], ["숙소 조식이나 먹자", "rest"]]},
  {"scene": "유명 관광지 앞", "text": "사람이 너무 많다.", "options": [
    ["줄 서서라도 사진은 찍는다", "photo"], ["다음 일정으로 이동", "plan"], ["근처 카페로 피신", "rest"], ["안 유명한 골목으로", "free"]]},
  {"scene": "점심시간", "text": "점심 메뉴를 고른다면?", "options": [
    ["현지인 맛집, 웨이팅 1시간", "food"], ["플레이팅 예쁜 카페", "photo"], ["동선에 맞는 곳", "plan"], ["눈에 띄는 아무 데나", "free"]]},
  {"scene": "노을 질 무렵", "text": "노을이 지기 시작했다.", "options": [
    ["미리 찾아 둔 명당으로", "photo"], ["숙소 창문으로 감상", "rest"], ["노을 보며 길거리 음식", "food"], ["노을 따라 그냥 걷기", "free"]]},
  {"scene": "첫날 밤 10시", "text": "여행 첫날 밤, 너는?", "options": [
    ["내일 일정 다시 확인", "plan"], ["야식 투어 출발", "food"], ["오늘 찍은 사진 고르기", "photo"], ["반신욕하고 기절", "rest"]]},
  {"scene": "마지막 날", "text": "비행기까지 4시간 남았다.", "options": [
    ["공항 가는 시간부터 계산", "plan"], ["못 먹은 메뉴 하나 더", "food"], ["마지막 인생샷", "photo"], ["카페에서 쉬기", "rest"]]},
  {"scene": "집에 와서", "text": "여행이 끝나고 제일 먼저 하는 일은?", "options": [
    ["사진 정리해서 올리기", "photo"], ["다음 여행지 검색", "free"], ["쓴 돈 정산", "plan"], ["하루 종일 잔다", "rest"]]}
]'::jsonb);

-- 2. 연말 유형 (2026 연말 시즌)
select pg_temp.add_test('연말, 나는 어떤 유형?', '12월을 보내는 나만의 방식은? 질문 10개', '🎄', '2026 연말', 4,
'[
  {"key": "party", "name": "송년회 프로 참석러", "tagline": "12월 캘린더가 약속으로 꽉 찬 사람", "traits": ["약속 5개 이상", "건배사 담당", "막차 귀가"], "character": "cheer"},
  {"key": "home", "name": "이불 밖은 위험해, 집콕 산타", "tagline": "연말은 역시 집에서 따뜻하게", "traits": ["넷플릭스", "귤 한 박스", "수면 양말"], "character": "coin"},
  {"key": "review", "name": "올해 회고록 작가", "tagline": "다이어리를 펼쳐 1년을 돌아보는 사람", "traits": ["회고", "내년 목표", "다이어리"], "character": "study"},
  {"key": "gift", "name": "선물 고르는 산타", "tagline": "받는 것보다 주는 게 더 설레는 사람", "traits": ["선물 리스트", "포장 장인", "손편지"], "character": "question"},
  {"key": "deal", "name": "연말 세일 헌터", "tagline": "1년 중 장바구니가 제일 무거운 달", "traits": ["세일 알림", "장바구니", "위시리스트"], "character": "phone"}
]'::jsonb,
'[
  {"scene": "12월 1일", "text": "12월이 시작됐다. 먼저 떠오르는 건?", "options": [
    ["송년회 약속 잡기", "party"], ["올해 뭐 했지…", "review"], ["선물 누구한테 줄까", "gift"], ["연말 세일 언제지", "deal"]]},
  {"scene": "금요일 밤", "text": "단톡방에 \"오늘 모일 사람?\"", "options": [
    ["바로 손 든다", "party"], ["이미 잠옷 입었다", "home"], ["선물 교환하자고 제안", "gift"], ["가는 길에 쇼핑하자", "deal"]]},
  {"scene": "크리스마스이브", "text": "이브 저녁 계획은?", "options": [
    ["파티는 무조건", "party"], ["집에서 영화 한 편", "home"], ["선물 포장 마무리", "gift"], ["다이어리 정리", "review"]]},
  {"scene": "크리스마스 아침", "text": "눈을 떠 보니 크리스마스!", "options": [
    ["올해 다이어리를 펼친다", "review"], ["창밖 눈 보며 이불 속", "home"], ["받은 선물 언박싱", "gift"], ["크리스마스 특가 확인", "deal"]]},
  {"scene": "종강 후", "text": "갑자기 시간이 많아졌다.", "options": [
    ["약속 몰아서 잡기", "party"], ["밀린 드라마 정주행", "home"], ["올해 사진첩 정리", "review"], ["위시리스트 결제", "deal"]]},
  {"scene": "12월 통장", "text": "이번 달 지출 1위는?", "options": [
    ["송년회비", "party"], ["배달비", "home"], ["선물비", "gift"], ["쇼핑", "deal"]]},
  {"scene": "12월 31일 밤 11시", "text": "새해 카운트다운은 어디서?", "options": [
    ["사람 많은 거리에서", "party"], ["이불 속에서", "home"], ["조용히 내년 목표 쓰며", "review"], ["친구들에게 보낼 메시지 준비", "gift"]]},
  {"scene": "새해 목표", "text": "내년 목표를 하나 고른다면?", "options": [
    ["주변 사람 더 챙기기", "gift"], ["건강한 집순이·집돌이", "home"], ["자격증·성장", "review"], ["저축하기", "deal"]]},
  {"scene": "선물 받을 때", "text": "가장 받고 싶은 선물은?", "options": [
    ["같이 노는 시간", "party"], ["포근한 이불", "home"], ["손편지", "gift"], ["기프티콘", "deal"]]},
  {"scene": "올해 한 줄", "text": "올해를 한 줄로 요약하면?", "options": [
    ["재밌었다!", "party"], ["평화로웠다", "home"], ["성장했다", "review"], ["고마운 사람이 많았다", "gift"]]}
]'::jsonb);

-- 확인: 테스트 3개, 각각 질문 10 · 보기 40
select c.title,
       (select count(*) from public.content_items i where i.content_id = c.id) as 질문,
       (select count(*) from public.content_options o join public.content_items i on i.id = o.item_id where i.content_id = c.id) as 보기,
       (select count(*) from public.content_results r where r.content_id = c.id) as 유형
  from public.contents c where c.kind = 'test' order by c.sort_order;
