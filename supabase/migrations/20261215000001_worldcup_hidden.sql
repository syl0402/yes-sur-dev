-- 2026-12-15 옛썰대전 하나를 잠깐 숨기기 (사용자 요청 12/03: 저작권 확인 전 치이카와). 기록은 지우지 않는다
-- 방법: worldcups.hidden 칸 + 보이는 것만 담은 뷰 visible_worldcups → 사용자용 함수가 worldcups 대신 이 뷰를 읽게 바꾼다
--   (목록·열기·참여·결과·홈 배너·HOT·나의 옛썰 카드·학기 결산·내 참여. 주소로 직접 열어도 "찾을 수 없어요")
-- 그대로 두는 것: 운영자 함수(admin_*) · 내 댓글 목록(get_my_comments) · 표에 쓰는 함수
-- ⚠️ 앞으로 위 함수를 다시 쓰는 마이그레이션은 public.worldcups가 아니라 public.visible_worldcups를 읽어야 한다
-- 사진 파일은 저장소에 그대로 있다 (주소를 아는 사람은 열 수 있음)

alter table public.worldcups add column hidden boolean not null default false;

create view public.visible_worldcups with (security_invoker = true) as
  select * from public.worldcups where not hidden;
revoke all on public.visible_worldcups from anon, authenticated;

do $$
declare
  r record;
begin
  for r in
    select p.oid, pg_get_functiondef(p.oid) as def
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.prosrc ~ 'public\.worldcups\M'
       and p.proname not like 'admin\_%'
       and p.proname <> 'get_my_comments'
       and p.prosrc !~* '(insert into|update|delete from)\s+public\.worldcups\M'
  loop
    execute regexp_replace(r.def, 'public\.worldcups\M', 'public.visible_worldcups', 'g');
  end loop;
end;
$$;

-- 치이카와 숨기기 (다시 보이게: hidden = false)
update public.worldcups set hidden = true where title like '%치이카와%';

-- 확인: 숨김 1 이상 · 바뀐 함수 이름들이 나오면 정상
select (select count(*) from public.worldcups where hidden) as 숨김,
       (select string_agg(p.proname, ', ' order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public' and p.prosrc like '%visible_worldcups%') as 바뀐함수;
