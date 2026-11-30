-- 2026-12-04 친구 싱크로율 (콘텐츠 확장 6단계, docs/content/콘텐츠-확장-기획.md)
-- · 연결: 민지가 링크(…?from=코드)를 보내고, 수아가 그 링크로 와서 [민지와 싱크로율 보기]를 누르면 연결
--   보낸 사람·누른 사람 둘 다 스스로 고른 것 = 비교에 동의. 어느 쪽이든 끊을 수 있다
-- · 비교: 둘 다 답한 빙고 칸 · 테스트 질문 · 커뮤니티 투표 · 오늘의 질문 (설문 응답은 비공개라 넣지 않는다)
--   같은지 다른지만 보여 주고, 상대가 무엇을 골랐는지는 보여 주지 않는다
-- · 같이 답한 게 sync_min_common보다 적으면 %를 보내지 않는다
-- · 공유 코드는 사람마다 하나 (회원 id를 링크에 드러내지 않으려고)
-- · 차단한 사이는 연결할 수 없다

create table public.share_codes (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  code text not null unique check (code ~ '^[a-z0-9]{8}$'),
  created_at timestamptz not null default now()
);

create table public.friend_syncs (
  id bigint generated always as identity primary key,
  -- 순서 없이 한 쌍에 한 줄 (user_a < user_b)
  user_a uuid not null references public.profiles (id) on delete cascade,
  user_b uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_a < user_b),
  unique (user_a, user_b)
);
create index friend_syncs_b_idx on public.friend_syncs (user_b);

alter table public.share_codes enable row level security;
alter table public.friend_syncs enable row level security;
revoke all on public.share_codes, public.friend_syncs from anon, authenticated;

insert into public.point_rules (key, value, description) values
  ('sync_min_common', 10, '친구 싱크로율: 같이 답한 게 이 개수보다 적으면 %를 숨김');

-- 내 공유 코드 (없으면 만든다)
create function public.get_my_share_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_code text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select code into v_code from public.share_codes where user_id = v_uid;
  if v_code is not null then
    return v_code;
  end if;
  loop
    v_code := substr(md5(random()::text || clock_timestamp()::text), 1, 8);
    begin
      insert into public.share_codes (user_id, code) values (v_uid, v_code);
      return v_code;
    exception when unique_violation then
      -- 같은 사람이 동시에 만들었으면 그걸 쓰고, 코드가 겹쳤으면 다시
      select code into v_code from public.share_codes where user_id = v_uid;
      if v_code is not null then
        return v_code;
      end if;
    end;
  end loop;
end;
$$;

-- 코드 주인 (버튼 이름용) {nickname, is_me, sync_id(이미 연결됐으면)} · 없는 코드면 null
create function public.get_share_owner(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_owner uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select user_id into v_owner from public.share_codes where code = p_code;
  if v_owner is null then
    return null;
  end if;
  return jsonb_build_object(
    'nickname', (select coalesce(nickname, '옛썰러') from public.profiles where id = v_owner),
    'is_me', v_owner = v_uid,
    'sync_id', (select id from public.friend_syncs
                 where user_a = least(v_uid, v_owner) and user_b = greatest(v_uid, v_owner))
  );
end;
$$;

-- 연결 (이미 있으면 그 번호)
create function public.connect_sync(p_code text)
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
  insert into public.friend_syncs (user_a, user_b) values (least(v_uid, v_owner), greatest(v_uid, v_owner))
  on conflict (user_a, user_b) do nothing;
  select id into v_id from public.friend_syncs where user_a = least(v_uid, v_owner) and user_b = greatest(v_uid, v_owner);
  return v_id;
end;
$$;

-- 한 사람의 공개 답 (비교용, 앱에서 직접 못 부름)
create function public.sync_answers(p_uid uuid)
returns table (src text, key text, val text, label text)
language sql
stable
security definer
set search_path = ''
as $$
  -- 빙고: 칸마다 체크했는지
  select 'bingo', i.id::text, case when a.item_id is null then 'n' else 'y' end, c.title || ' · ' || i.text
    from public.content_plays p
    join public.contents c on c.id = p.content_id and c.kind = 'bingo'
    join public.content_items i on i.content_id = c.id
    left join public.content_answers a on a.play_id = p.id and a.item_id = i.id
   where p.user_id = p_uid
  union all
  -- 테스트: 질문마다 고른 보기
  select 'test', a.item_id::text, a.option_id::text, c.title || ' · ' || i.text
    from public.content_plays p
    join public.contents c on c.id = p.content_id and c.kind = 'test'
    join public.content_answers a on a.play_id = p.id
    join public.content_items i on i.id = a.item_id
   where p.user_id = p_uid
  union all
  -- 커뮤니티 투표 (보이는 글만. 여러 개 고르기는 고른 것 묶음으로)
  select 'vote', v.post_id::text, string_agg(v.choice::text, ',' order by v.choice), max(po.question)
    from public.post_votes v
    join public.posts po on po.id = v.post_id and po.moderation = 'visible'
   where v.user_id = p_uid
   group by v.post_id
  union all
  -- 오늘의 질문
  select 'daily', d.question_id::text, d.choice, q.question
    from public.daily_answers d
    join public.daily_questions q on q.id = d.question_id
   where d.user_id = p_uid;
$$;
revoke execute on function public.sync_answers(uuid) from public, anon, authenticated;

-- 싱크로율 하나 (내가 연결된 것만)
-- {id, nickname, common, same, pct(적으면 null), min_common, same_items: [글], diff_items: [글]}
create function public.get_sync(p_id bigint)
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

  -- 둘 다 답한 것만 이어 붙여 같은지 본다. 보여 줄 예는 빙고 칸보다 테스트·투표·오늘의 질문을 먼저
  with j as (
    select m.src, m.key, m.label, m.val = f.val as same
      from public.sync_answers(v_uid) m
      join public.sync_answers(v_friend) f on f.src = m.src and f.key = m.key
  )
  select (select count(*) from j),
         (select count(*) from j where same),
         (select coalesce(jsonb_agg(label), '[]'::jsonb)
            from (select label from j where same order by (src = 'bingo'), src, key limit 4) x),
         (select coalesce(jsonb_agg(label), '[]'::jsonb)
            from (select label from j where not same order by (src = 'bingo'), src, key limit 3) y)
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

-- 내 싱크로율 친구 목록 [{id, nickname, common, same, pct}]
create function public.get_my_syncs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_out jsonb := '[]'::jsonb;
  v_id bigint;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  for v_id in select id from public.friend_syncs where user_a = v_uid or user_b = v_uid order by created_at desc loop
    v_out := v_out || jsonb_build_array(public.get_sync(v_id) - 'same_items' - 'diff_items');
  end loop;
  return v_out;
end;
$$;

-- 연결 끊기 (어느 쪽이든)
create function public.remove_sync(p_id bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.friend_syncs where id = p_id and (user_a = auth.uid() or user_b = auth.uid());
$$;

revoke execute on function public.get_my_share_code() from public, anon;
revoke execute on function public.get_share_owner(text) from public, anon;
revoke execute on function public.connect_sync(text) from public, anon;
revoke execute on function public.get_sync(bigint) from public, anon;
revoke execute on function public.get_my_syncs() from public, anon;
revoke execute on function public.remove_sync(bigint) from public, anon;
grant execute on function public.get_my_share_code() to authenticated;
grant execute on function public.get_share_owner(text) to authenticated;
grant execute on function public.connect_sync(text) to authenticated;
grant execute on function public.get_sync(bigint) to authenticated;
grant execute on function public.get_my_syncs() to authenticated;
grant execute on function public.remove_sync(bigint) to authenticated;

-- 확인: true 2개
select exists (select 1 from information_schema.tables where table_name = 'friend_syncs') as 표,
       (select count(*) from pg_proc where proname in ('get_my_share_code', 'get_share_owner', 'connect_sync',
                                                       'get_sync', 'get_my_syncs', 'remove_sync')) = 6 as 함수;
