-- 콘텐츠 관리 SQL 모음 (2026-12-01, 운영자 화면 대신 SQL로 하기로 함). 필요한 줄만 골라 실행
-- 콘텐츠 번호(id)는 ①에서 확인

-- ① 목록: 번호 · 종류 · 제목 · 열림 · 홈 배너 끝 · 참여 수
select c.id, c.kind, c.title, c.status, c.featured_until at time zone 'Asia/Seoul' as 배너끝,
       (select count(*) from public.content_plays p where p.content_id = c.id) as 참여
  from public.contents c order by c.id;

-- ② 닫기 (목록·홈에서 사라지고 새로 할 수 없음. 이미 한 결과·통계는 남음)
-- update public.contents set status = 'closed' where id = 4;

-- ③ 다시 열기
-- update public.contents set status = 'open' where id = 4;

-- ④ 홈 배너 · NEW: 오늘부터 7일
-- update public.contents set featured_until = now() + interval '7 days' where id = 2;

-- ⑤ 홈 배너 끄기
-- update public.contents set featured_until = null where id = 1;

-- ⑥ 목록 순서 바꾸기 (작을수록 위. 배너 중인 것은 늘 맨 위)
-- update public.contents set sort_order = 1 where id = 3;
