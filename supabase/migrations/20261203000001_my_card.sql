-- 2026-12-03 나의 옛썰 9칸 카드 (콘텐츠 확장 5단계, docs/content/콘텐츠-확장-기획.md)
-- · 라이브러리: 내가 실제로 한 것에서 자동으로 모은다 (새로 기록하는 것 없음)
--   content(빙고·테스트 결과) · badge(받은 배지) · worldcup(내가 우승으로 고른 후보) · vote(밸런스 게임에서 내가 고른 편)
-- · 칸: 사용자가 바꾼 칸만 my_card_slots에 저장 (0~8). 안 바꾼 칸은 앱이 자동 추천으로 채운다
-- · 학기 칭호·소수 의견 %·일치율은 넣지 않는다 (학기 결산 전용)
-- · 내 것만 읽고 고친다. 라이브러리에 없는 것은 칸에 넣을 수 없다

create table public.my_card_slots (
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot integer not null check (slot between 0 and 8),
  item_key text not null check (char_length(item_key) <= 60),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);
alter table public.my_card_slots enable row level security;
revoke all on public.my_card_slots from anon, authenticated;

-- 내 라이브러리 [{key, kind, label, name, emoji, character, image, at}]
create function public.my_card_library(p_uid uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'at' desc), '[]'::jsonb) from (
    -- 빙고·테스트 결과
    select jsonb_build_object('key', 'content:' || c.id, 'kind', 'content', 'label', c.title, 'name', r.name,
                              'emoji', c.emoji, 'character', r.character, 'image', null, 'at', p.updated_at) as x
      from public.content_plays p
      join public.contents c on c.id = p.content_id
      join public.content_results r on r.id = p.result_id
     where p.user_id = p_uid
    union all
    -- 받은 배지
    select jsonb_build_object('key', 'badge:' || b.code, 'kind', 'badge', 'label', '배지', 'name', b.name,
                              'emoji', b.emoji, 'character', null, 'image', null, 'at', u.earned_at)
      from public.user_badges u join public.badges b on b.code = u.code
     where u.user_id = p_uid
    union all
    -- 월드컵 최애 (우승으로 고른 후보)
    select jsonb_build_object('key', 'worldcup:' || w.id, 'kind', 'worldcup', 'label', w.title, 'name', wc.name,
                              'emoji', '🏆', 'character', null, 'image', wc.image_path, 'at', p.created_at)
      from public.worldcup_plays p
      join public.worldcups w on w.id = p.worldcup_id
      join public.worldcup_candidates wc on wc.id = p.winner_id
     where p.user_id = p_uid
    union all
    -- 밸런스 게임에서 내가 고른 편 (최근 20개)
    select x from (
      select jsonb_build_object('key', 'vote:' || po.id, 'kind', 'vote', 'label', left(po.question, 24),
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
revoke execute on function public.my_card_library(uuid) from public, anon, authenticated;

-- 카드: {library: [...], picks: [{slot, key}]}
create function public.get_my_card()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  return jsonb_build_object(
    'library', public.my_card_library(v_uid),
    'picks', (select coalesce(jsonb_agg(jsonb_build_object('slot', slot, 'key', item_key) order by slot), '[]'::jsonb)
                from public.my_card_slots where user_id = v_uid)
  );
end;
$$;

-- 칸 바꾸기: p_key null = 자동 추천으로 되돌리기. 같은 카드가 다른 칸에 있으면 그 칸은 비운다(자동으로)
create function public.set_my_card_slot(p_slot integer, p_key text)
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
  if p_slot is null or p_slot not between 0 and 8 then
    raise exception 'invalid_request';
  end if;
  if p_key is null then
    delete from public.my_card_slots where user_id = v_uid and slot = p_slot;
    return;
  end if;
  if not exists (select 1 from jsonb_array_elements(public.my_card_library(v_uid)) e where e ->> 'key' = p_key) then
    raise exception 'invalid_request';
  end if;
  delete from public.my_card_slots where user_id = v_uid and item_key = p_key and slot <> p_slot;
  insert into public.my_card_slots (user_id, slot, item_key) values (v_uid, p_slot, p_key)
  on conflict (user_id, slot) do update set item_key = excluded.item_key, updated_at = now();
end;
$$;

revoke execute on function public.get_my_card() from public, anon;
revoke execute on function public.set_my_card_slot(integer, text) from public, anon;
grant execute on function public.get_my_card() to authenticated;
grant execute on function public.set_my_card_slot(integer, text) to authenticated;

-- 확인: true 2개
select exists (select 1 from information_schema.tables where table_name = 'my_card_slots') as 표,
       (select count(*) from pg_proc where proname in ('get_my_card', 'set_my_card_slot')) = 2 as 함수;
