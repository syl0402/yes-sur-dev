-- 2026-12-02 배지 (콘텐츠 확장 4단계, docs/content/콘텐츠-확장-기획.md)
-- · 활동 횟수만 센다 (투표 30회 등). 분석해야 나오는 칭호(소수 의견 등)는 학기 결산 전용이라 여기 없다
-- · 포인트는 주지 않는다 (표시만)
-- · 배지 목록·목표 숫자는 badges 표에 둔다 → 기획팀이 코드 수정 없이 바꿀 수 있다
-- · 이미 저장된 기록(투표·오늘의 질문·설문·댓글·월드컵·빙고·미션)으로 센다. 새로 기록하는 것 없음
-- · 받은 배지는 user_badges에 한 번만 (고유 제약). 앱은 "새로 받은 배지 확인"만 부른다

create table public.badges (
  code text primary key,
  sort_order integer not null,
  name text not null check (char_length(name) between 1 and 20),
  emoji text not null check (char_length(emoji) <= 8),
  description text not null check (char_length(description) <= 60),
  condition text not null check (condition in ('vote', 'daily', 'survey_create', 'response', 'comment',
                                              'worldcup', 'content', 'mission_all')),
  target integer not null check (target >= 1),
  active boolean not null default true
);

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  code text not null references public.badges (code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, code)
);

alter table public.badges enable row level security;
alter table public.user_badges enable row level security;
revoke all on public.badges, public.user_badges from anon, authenticated;

insert into public.badges (code, sort_order, name, emoji, description, condition, target) values
  ('vote_30', 1, '투표 수집가', '🗳️', '커뮤니티 투표 30번 참여', 'vote', 30),
  ('daily_30', 2, '오늘의 질문 30일', '🔥', '오늘의 질문 30번 답하기', 'daily', 30),
  ('survey_create_1', 3, '첫 설문 등록', '📝', '내 설문을 처음 올렸어요', 'survey_create', 1),
  ('response_10', 4, '설문 응답 10개', '✅', '설문 10개에 응답', 'response', 10),
  ('comment_10', 5, '수다쟁이', '💬', '댓글 10개 남기기', 'comment', 10),
  ('worldcup_5', 6, '월드컵 5판', '🏆', '월드컵 5번 끝까지', 'worldcup', 5),
  ('content_3', 7, '콘텐츠 탐험가', '📋', '빙고·테스트 3개 참여', 'content', 3),
  ('mission_all', 8, '웰컴 미션 완주', '🎉', '14일 웰컴 미션 모두 완료', 'mission_all', 1);

-- 조건별 지금까지 횟수
create function public.badge_count(p_uid uuid, p_condition text)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select (case p_condition
    when 'vote' then (select count(distinct post_id) from public.post_votes where user_id = p_uid)
    when 'daily' then (select count(*) from public.daily_answers where user_id = p_uid)
    when 'survey_create' then (select count(*) from public.surveys where owner_id = p_uid)
    when 'response' then (select count(*) from public.responses where user_id = p_uid and status = 'confirmed')
    when 'comment' then (select count(*) from public.comments where author_id = p_uid and moderation not in ('removed', 'deleted'))
    when 'worldcup' then (select count(*) from public.worldcup_plays where user_id = p_uid)
    when 'content' then (select count(*) from public.content_plays where user_id = p_uid)
    when 'mission_all' then (select count(*) from public.mission_claims where user_id = p_uid and code = 'bonus_all')
    else 0
  end)::integer;
$$;
revoke execute on function public.badge_count(uuid, text) from public, anon, authenticated;

-- 새로 조건을 채운 배지를 저장하고, 이번에 새로 받은 것만 돌려준다 [{code, name, emoji, description}]
create function public.claim_my_badges()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  with fresh as (
    insert into public.user_badges (user_id, code)
    select v_uid, b.code
      from public.badges b
     where b.active
       and not exists (select 1 from public.user_badges u where u.user_id = v_uid and u.code = b.code)
       and public.badge_count(v_uid, b.condition) >= b.target
    on conflict do nothing
    returning code
  )
  select coalesce(jsonb_agg(jsonb_build_object('code', b.code, 'name', b.name, 'emoji', b.emoji,
                                               'description', b.description) order by b.sort_order), '[]'::jsonb)
    into v_new
    from fresh f join public.badges b on b.code = f.code;
  return v_new;
end;
$$;

-- 내 배지 전체 (받은 것 + 진행) [{code, name, emoji, description, target, count, earned_at}]
create function public.get_my_badges()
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
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'code', b.code, 'name', b.name, 'emoji', b.emoji, 'description', b.description,
             'target', b.target,
             'count', least(public.badge_count(v_uid, b.condition), b.target),
             'earned_at', u.earned_at
           ) order by b.sort_order), '[]'::jsonb)
      from public.badges b
      left join public.user_badges u on u.user_id = v_uid and u.code = b.code
     where b.active
  );
end;
$$;

revoke execute on function public.claim_my_badges() from public, anon;
revoke execute on function public.get_my_badges() from public, anon;
grant execute on function public.claim_my_badges() to authenticated;
grant execute on function public.get_my_badges() to authenticated;

-- 확인: 배지 8개 · true
select count(*) as 배지수, exists (select 1 from pg_proc where proname = 'claim_my_badges') as 함수 from public.badges;
