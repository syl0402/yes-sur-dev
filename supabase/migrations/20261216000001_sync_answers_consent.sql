-- 2026-12-16 싱크로율: 새 안내("같은 답은 서로 보여요")를 보고 연결한 사이만 답을 보여 주기 (사용자 결정 12/03)
-- · friend_syncs.answers_ok: 이미 연결된 사이와 옛 앱에서 연결한 사이는 false → %와 개수만. 새 앱의 연결 화면에서 연결하면 true
-- · 연결을 끊고 새 앱에서 다시 연결하면 true. 빈 목록을 보내므로 옛 앱 화면도 오류 없이 열린다
-- 바뀌는 함수: connect_sync(칸 하나 추가, 옛 앱은 코드만 보내도 됨) · get_sync (20261214000001 다시 씀)

alter table public.friend_syncs add column answers_ok boolean not null default false;

drop function public.connect_sync(text);
create function public.connect_sync(p_code text, p_show_answers boolean default false)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select user_id into v_owner from public.share_codes where code = p_code;
  if v_owner is null then
    raise exception 'sync_code_invalid';
  end if;
  if v_owner = v_uid then
    raise exception 'sync_self';
  end if;
  if public.is_blocked_by(v_uid, v_owner) or public.is_blocked_by(v_owner, v_uid) then
    raise exception 'sync_blocked';
  end if;
  insert into public.friend_syncs (user_a, user_b, answers_ok)
  values (least(v_uid, v_owner), greatest(v_uid, v_owner), coalesce(p_show_answers, false))
  on conflict (user_a, user_b) do nothing;
  select id into v_id from public.friend_syncs where user_a = least(v_uid, v_owner) and user_b = greatest(v_uid, v_owner);
  return v_id;
end;
$$;
revoke execute on function public.connect_sync(text, boolean) from public, anon;
grant execute on function public.connect_sync(text, boolean) to authenticated;

create or replace function public.get_sync(p_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_s public.friend_syncs%rowtype;
  v_friend uuid;
  v_min integer := public.point_rule('sync_min_common')::integer;
  v_common integer;
  v_same integer;
  v_same_items jsonb;
  v_diff_items jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_s from public.friend_syncs where id = p_id and (user_a = v_uid or user_b = v_uid);
  if not found then
    raise exception 'sync_not_found';
  end if;
  v_friend := case when v_s.user_a = v_uid then v_s.user_b else v_s.user_a end;

  -- 둘 다 답한 것만. 개수는 빙고 칸까지, 목록은 빙고 칸 빼고 (테스트·투표·오늘의 질문)
  with j as (
    select m.src, m.key, m.question, m.ans, m.val = f.val as same
      from public.sync_answers_v2(v_uid) m
      join public.sync_answers_v2(v_friend) f on f.src = m.src and f.key = m.key
  )
  select (select count(*) from j),
         (select count(*) from j where same),
         (select coalesce(jsonb_agg(jsonb_build_object('src', src, 'question', question, 'answer', ans)), '[]'::jsonb)
            from (select * from j where same and src <> 'bingo' order by src, key limit 50) x),
         -- 갈린 선택: 내 답만 (상대 답은 보내지 않는다)
         (select coalesce(jsonb_agg(jsonb_build_object('src', src, 'question', question, 'mine', ans)), '[]'::jsonb)
            from (select * from j where not same and src <> 'bingo' order by src, key limit 50) y)
    into v_common, v_same, v_same_items, v_diff_items;

  -- 새 안내를 보고 연결한 사이가 아니면 답·질문 목록을 보내지 않는다 (%와 개수만)
  if not v_s.answers_ok then
    v_same_items := '[]'::jsonb;
    v_diff_items := '[]'::jsonb;
  end if;

  return jsonb_build_object(
    'id', v_s.id, 'answers_ok', v_s.answers_ok,
    'nickname', (select coalesce(nickname, '옛썰러') from public.profiles where id = v_friend),
    'common', v_common, 'same', v_same, 'min_common', v_min,
    'pct', case when v_common >= v_min then round(100.0 * v_same / v_common)::integer end,
    'same_items', v_same_items, 'diff_items', v_diff_items
  );
end;
$$;

-- 확인: 답이_보이는_사이 0 이면 정상
select count(*) filter (where answers_ok) as 답이_보이는_사이, count(*) as 전체 from public.friend_syncs;
