-- 2026-12-17 사진 한도 3MB → 10MB (2026-12-03: 아이폰 웹에서 글 사진이 올라가지 않음. 큰 휴대폰 사진도 걸릴 수 있음)
-- 종류(jpg·png·webp)와 올릴 수 있는 사람(폴더 규칙)은 그대로
update storage.buckets set file_size_limit = 10485760 where id in ('content', 'feedback');

-- 확인: 두 줄 모두 10485760
select id, file_size_limit from storage.buckets where id in ('content', 'feedback');
