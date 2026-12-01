-- 2026-12-14 나의 옛썰 디자인 반영 (docs/design/yessur-my-yessur-handoff, 사용자 결정 12/01)
-- 1. my_card_library: + sub (빙고·테스트는 콘텐츠 종류 bingo/test, 배지는 배지 code) → 카드 바꾸기 필터·아이콘
-- 2. 싱크로율 자세히: 같은 선택은 "둘 다 {답}", 갈린 선택은 "나: {내 답}"만 (상대 답은 아예 보내지 않음)
--    빙고 칸은 민감할 수 있어 개수(같아요·갈렸어요)에만 넣고 목록에서는 뺀다 (사용자 결정 12/01)
--    목록은 다 보내고(최대 50개) 앱이 4개·3개만 먼저 보여 주고 "더 보기"
-- 3. 싱크로율 목록: 친구별 같이 고른 것 2개 (same_top)
-- 포인트·쓰기 없음. 모두 로그인한 본인 것만

-- 1 ------------------------------------------------------------------
create or replace function public.my_card_library(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'at' desc), '[]'::jsonb) from (
    -- 빙고·테스트 결과
    select jsonb_build_object('key', 'content:' || c.id, 'kind', 'content', 'sub', c.kind, 'label', c.title, 'name', r.name,
                              'emoji', c.emoji, 'character', r.character, 'image', null, 'at', p.updated_at) as x
      from public.content_plays p
      join public.contents c on c.id = p.content_id
      join public.content_results r on r.id = p.result_id
     where p.user_id = p_uid
    union all
    -- 받은 배지
    select jsonb_build_object('key', 'badge:' || b.code, 'kind', 'badge', 'sub', b.code, 'label', '배지', 'name', b.name,
                              'emoji', b.emoji, 'character', null, 'image', null, 'at', u.earned_at)
      from public.user_badges u join public.badges b on b.code = u.code
     where u.user_id = p_uid
    union all
    -- 옛썰대전 최애 (우승으로 고른 후보)
    select jsonb_build_object('key', 'worldcup:' || w.id, 'kind', 'worldcup', 'sub', null, 'label', w.title, 'name', wc.name,
                              'emoji', '🏆', 'character', null, 'image', wc.image_path, 'at', p.created_at)
      from public.worldcup_plays p
      join public.worldcups w on w.id = p.worldcup_id
      join public.worldcup_candidates wc on wc.id = p.winner_id
     where p.user_id = p_uid
    union all
    -- 밸런스 게임에서 내가 고른 편 (최근 20개)
    select x from (
      select jsonb_build_object('key', 'vote:' || po.id, 'kind', 'vote', 'sub', null, 'label', left(po.question, 24),
                                'name', po.options[v.choice + 1] || '파', 'emoji', '🗳️', 'character', null,
                                'image', null, 'at', v.created_at) as x
        from public.post_votes v
        join public.posts po on po.id = v.post_id
       where v.user_id = p_uid and po.kind = 'balance' and po.moderation = 'visible'
       order by v.created_at desc
       limit 20
    ) recent
  ) t;
$$;

-- 2 ------------------------------------------------------------------
-- 한 사람의 공개 답 + 보기 이름 (비교용, 앱에서 직접 못 부름). question = 질문만 · ans = 고른 보기 이름
create function public.sync_answers_v2(p_uid uuid)
returns table (src text, key text, val text, question text, ans text)
language sql
stable
security definer
set search_path = ''
as $$
  -- 빙고: 칸마다 체크했는지 (목록에는 안 나감)
  select 'bingo', i.id::text, case when a.item_id is null then 'n' else 'y' end, i.text, null::text
    from public.content_plays p
    join public.contents c on c.id = p.content_id and c.kind = 'bingo'
    join public.content_items i on i.content_id = c.id
    left join public.content_answers a on a.play_id = p.id and a.item_id = i.id
   where p.user_id = p_uid
  union all
  -- 테스트: 질문마다 고른 보기
  select 'test', a.item_id::text, a.option_id::text, i.text, o.text
    from public.content_plays p
    join public.contents c on c.id = p.content_id and c.kind = 'test'
    join public.content_answers a on a.play_id = p.id
    join public.content_items i on i.id = a.item_id
    join public.content_options o on o.id = a.option_id
   where p.user_id = p_uid
  union all
  -- 커뮤니티 투표 (보이는 글만. 여러 개 고르기는 고른 것 묶음으로)
  select 'vote', v.post_id::text, string_agg(v.choice::text, ',' order by v.choice), max(po.question),
         string_agg(po.options[v.choice + 1], ', ' order by v.choice)
    from public.post_votes v
    join public.posts po on po.id = v.post_id and po.moderation = 'visible'
   where v.user_id = p_uid
   group by v.post_id
  union all
  -- 오늘의 질문
  select 'daily', d.question_id::text, d.choice, q.question, case when d.choice = 'a' then q.option_a else q.option_b end
    from public.daily_answers d
    join public.daily_questions q on q.id = d.question_id
   where d.user_id = p_uid;
$$;
revoke execute on function public.sync_answers_v2(uuid) from public, anon, authenticated;

-- 싱크로율 하나 (내가 연결된 것만)
-- {id, nickname, common, same, pct(적으면 null), min_common,
--  same_items: [{src, question, answer}] (둘 다 고른 답) · diff_items: [{src, question, mine}] (내 답만)}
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

  return jsonb_build_object(
    'id', v_s.id,
    'nickname', (select coalesce(nickname, '옛썰러') from public.profiles where id = v_friend),
    'common', v_common, 'same', v_same, 'min_common', v_min,
    'pct', case when v_common >= v_min then round(100.0 * v_same / v_common)::integer end,
    'same_items', v_same_items, 'diff_items', v_diff_items
  );
end;
$$;

-- 3 ------------------------------------------------------------------
-- 내 싱크로율 친구 목록 [{id, nickname, common, same, pct, same_top: [{src, question, answer}] 2개}]
create or replace function public.get_my_syncs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_out jsonb := '[]'::jsonb;
  v_id bigint;
  v_s jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  for v_id in select id from public.friend_syncs where user_a = v_uid or user_b = v_uid order by created_at desc loop
    v_s := public.get_sync(v_id);
    v_out := v_out || jsonb_build_array(
      (v_s - 'same_items' - 'diff_items')
      || jsonb_build_object('same_top', (select coalesce(jsonb_agg(e), '[]'::jsonb)
                                           from (select e from jsonb_array_elements(v_s -> 'same_items') e limit 2) t)));
  end loop;
  return v_out;
end;
$$;

-- 확인: ok 가 나오면 정상 (값은 앱에서 확인)
select 'ok' as 결과;
