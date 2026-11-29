-- 2026-12-01 공유 기록에 빙고·테스트 결과(content) 추가 (콘텐츠 확장 2단계 공유 이미지)
-- 웰컴 미션 13일차 "결과 카드 공유해 보기"도 이 공유를 센다 (share_logs 전체를 센다)
-- log_share는 20261114000010 그대로, 허용 종류에 content만 더한다

alter table public.share_logs drop constraint share_logs_kind_check;
alter table public.share_logs add constraint share_logs_kind_check
  check (kind in ('hub', 'balance', 'pick', 'worldcup', 'daily', 'content'));

create or replace function public.log_share(p_kind text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_kind is null or p_kind not in ('hub', 'balance', 'pick', 'worldcup', 'daily', 'content') then
    raise exception 'invalid_share';
  end if;
  if exists (select 1 from public.share_logs where user_id = v_uid and created_at > now() - interval '1 minute') then
    return;
  end if;
  insert into public.share_logs (user_id, kind) values (v_uid, p_kind);
end;
$$;

-- 확인: true면 성공
select pg_get_constraintdef(oid) like '%content%' as 성공 from pg_constraint where conname = 'share_logs_kind_check';
