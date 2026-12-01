-- 2026-12-13 "월드컵" → "옛썰대전" 이름 바꾸기 (사용자 결정 12/01: 앱 전체에서 보이는 이름만. 기능·기록·표 이름(worldcups)은 그대로)
-- DB에 저장된, 사용자에게 보이는 글자: 웰컴 미션 제목 · 배지 이름/설명
-- 미션 설명 "이상형 월드컵처럼 끝까지 골라 봐요"는 놀이 방식을 알려 주는 말이라 그대로 둔다

update public.missions set title = '옛썰대전 참여하기' where code = 'worldcup_1';
update public.badges set name = '옛썰대전 5판', description = '옛썰대전 5번 끝까지' where code = 'worldcup_5';

-- 확인: 두 줄이 옛썰대전으로 나오면 정상
select 'mission' as 종류, title as 이름 from public.missions where code = 'worldcup_1'
union all
select 'badge', name from public.badges where code = 'worldcup_5';
