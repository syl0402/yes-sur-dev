-- 2026-11-30 콘텐츠 틀: 현실 빙고 · 유형 테스트 (콘텐츠 확장 1단계, docs/content/콘텐츠-확장-기획.md)
-- · 월드컵처럼 정규 콘텐츠. 새 콘텐츠만 홈 배너(featured_until까지)
-- · 내용(칸·질문·보기·결과)은 지금은 SQL 시드로 넣는다 (사용자 결정 A). 운영자 화면은 열기·닫기·배너 기간만
--   표는 "누가 만들었는지"(created_by)까지 갖춘 템플릿 구조 → 나중에 단체·사용자 만들기 화면만 붙이면 된다
-- · 참여 기록은 칸·질문마다 무엇을 골랐는지까지 저장 (나중에 친구 싱크로율·학기 결산에 쓴다)
-- · 결과·점수는 서버가 계산한다. 앱은 "이렇게 골랐어요"만 보낸다
-- · 처음 참여 1번만 content_play 포인트 (학생만). 다시 하면 결과만 바뀐다. 장부 고유 제약으로 연타해도 1번
-- · 통계는 result_min_count 미만이면 숨긴다. 개인을 알 수 있는 정보는 넣지 않는다

-- =========================================================
-- 1. 표
-- =========================================================
create table public.contents (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('bingo', 'test')),
  title text not null check (char_length(title) between 1 and 40),
  description text check (char_length(description) <= 100),
  emoji text check (char_length(emoji) <= 8),
  -- 결과에 붙는 시즌 이름 (예: 2026 2학기). 없으면 상시
  season text check (char_length(season) <= 20),
  -- 빙고 한 줄 칸 수 (4 = 4×4, 5 = 5×5). 테스트는 null
  grid_size integer check (grid_size in (4, 5)),
  status text not null default 'open' check (status in ('open', 'closed')),
  -- 이 시각까지 홈 배너 · NEW
  featured_until timestamptz,
  sort_order integer not null default 0,
  -- 만든 사람 (null = 운영자). 나중에 단체·사용자 만들기
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((kind = 'bingo') = (grid_size is not null))
);

-- 빙고 칸 / 테스트 질문 (sort_order: 빙고는 1부터 왼쪽 위 → 오른쪽 아래)
create table public.content_items (
  id bigint generated always as identity primary key,
  content_id bigint not null references public.contents (id) on delete cascade,
  sort_order integer not null,
  text text not null check (char_length(text) between 1 and 120),
  -- 테스트 상황 문구 (예: D-1 · 밤 12시)
  scene text check (char_length(scene) <= 30),
  unique (content_id, sort_order)
);

-- 결과: 테스트 유형 / 빙고 등급 (min_score~max_score칸)
create table public.content_results (
  id bigint generated always as identity primary key,
  content_id bigint not null references public.contents (id) on delete cascade,
  key text not null check (char_length(key) between 1 and 20),
  sort_order integer not null default 0,
  name text not null check (char_length(name) between 1 and 30),
  tagline text check (char_length(tagline) <= 80),
  traits text[] not null default '{}' check (cardinality(traits) <= 4),
  -- 앱 캐릭터 그림 이름 (study, headset 등. 앱이 그림으로 바꾼다)
  character text check (char_length(character) <= 20),
  min_score integer,
  max_score integer,
  unique (content_id, key)
);

-- 테스트 보기 (result_key 유형에 1점)
create table public.content_options (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.content_items (id) on delete cascade,
  sort_order integer not null,
  text text not null check (char_length(text) between 1 and 40),
  result_key text not null,
  unique (item_id, sort_order)
);

-- 참여 (한 사람·한 콘텐츠에 한 줄. 다시 하면 고친다)
create table public.content_plays (
  id bigint generated always as identity primary key,
  content_id bigint not null references public.contents (id) on delete cascade,
  -- 탈퇴하면 통계는 남기고 사람만 비운다
  user_id uuid references public.profiles (id) on delete set null,
  result_id bigint references public.content_results (id) on delete set null,
  -- 빙고: 체크한 칸 수 · 완성한 줄 수
  score integer,
  lines integer,
  university_id bigint references public.universities (id),
  grp_major text,
  grp_grade text,
  grp_gender text,
  grp_age text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (content_id, user_id)
);

-- 무엇을 골랐는지: 빙고는 체크한 칸마다 한 줄(option_id null), 테스트는 질문마다 고른 보기
create table public.content_answers (
  play_id bigint not null references public.content_plays (id) on delete cascade,
  item_id bigint not null references public.content_items (id) on delete cascade,
  option_id bigint references public.content_options (id) on delete cascade,
  primary key (play_id, item_id)
);

create index content_items_content_idx on public.content_items (content_id);
create index content_results_content_idx on public.content_results (content_id);
create index content_options_item_idx on public.content_options (item_id);
create index content_plays_content_idx on public.content_plays (content_id);
create index content_answers_item_idx on public.content_answers (item_id);

-- 앱은 표를 직접 읽지 않는다 (서버 함수로만)
alter table public.contents enable row level security;
alter table public.content_items enable row level security;
alter table public.content_results enable row level security;
alter table public.content_options enable row level security;
alter table public.content_plays enable row level security;
alter table public.content_answers enable row level security;
revoke all on public.contents, public.content_items, public.content_results, public.content_options,
              public.content_plays, public.content_answers from anon, authenticated;

create trigger content_plays_fill_groups
  before insert on public.content_plays
  for each row execute function public.fill_response_groups();

-- =========================================================
-- 2. 포인트: 처음 참여 1번 (reason content, ref_id = 콘텐츠 번호)
-- =========================================================
alter table public.point_ledger drop constraint point_ledger_reason_check;
alter table public.point_ledger add constraint point_ledger_reason_check
  check (reason in ('welcome', 'survey_reward', 'survey_create', 'survey_refund', 'survey_delete',
                    'data_view', 'data_share', 'balance_vote', 'daily_question', 'streak_bonus',
                    'community', 'creator_bonus', 'invite', 'mission', 'mission_bonus', 'content'));

insert into public.point_rules (key, value, description) values
  ('content_play', 10, '빙고·테스트 처음 참여 보상 (콘텐츠마다 1번)');

-- =========================================================
-- 3. 목록 [{id, kind, title, description, emoji, season, grid_size, featured, plays, played, my_result, reward}]
--    reward: 아직 안 받았으면 받을 포인트, 받았으면 0
-- =========================================================
create function public.get_contents()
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
             'id', c.id, 'kind', c.kind, 'title', c.title, 'description', c.description, 'emoji', c.emoji,
             'season', c.season, 'grid_size', c.grid_size,
             'featured', coalesce(c.featured_until > now(), false),
             'plays', (select count(*) from public.content_plays p where p.content_id = c.id),
             'played', exists (select 1 from public.content_plays p where p.content_id = c.id and p.user_id = v_uid),
             'my_result', (select r.name from public.content_plays p join public.content_results r on r.id = p.result_id
                            where p.content_id = c.id and p.user_id = v_uid),
             'reward', case when exists (select 1 from public.point_ledger l
                                          where l.user_id = v_uid and l.reason = 'content' and l.ref_id = c.id::text)
                            then 0 else public.point_rule('content_play')::integer end
           ) order by coalesce(c.featured_until > now(), false) desc, c.sort_order, c.created_at desc), '[]'::jsonb)
      from public.contents c
     where c.status = 'open'
  );
end;
$$;

-- =========================================================
-- 4. 하나 (할 때 필요한 것만. 보기의 유형은 주지 않는다)
--    {id, kind, title, description, emoji, season, grid_size, played,
--     items: [{id, text, scene, options: [{id, text}]}]}
-- =========================================================
create function public.get_content(p_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.contents%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_c from public.contents where id = p_id and status = 'open';
  if not found then
    raise exception 'content_not_found';
  end if;
  return jsonb_build_object(
    'id', v_c.id, 'kind', v_c.kind, 'title', v_c.title, 'description', v_c.description, 'emoji', v_c.emoji,
    'season', v_c.season, 'grid_size', v_c.grid_size,
    'played', exists (select 1 from public.content_plays p where p.content_id = p_id and p.user_id = v_uid),
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', i.id, 'text', i.text, 'scene', i.scene,
                'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'text', o.text) order by o.sort_order), '[]'::jsonb)
                              from public.content_options o where o.item_id = i.id)
              ) order by i.sort_order), '[]'::jsonb)
                from public.content_items i where i.content_id = p_id)
  );
end;
$$;

-- =========================================================
-- 5. 내 결과 + 통계 (참여한 사람만)
--    { kind, title, season, grid_size, result: {key, name, tagline, traits, character},
--      score, lines, checked: [item_id], plays, min_count, hidden,
--      빙고: avg, top_pct(상위 n%), school: {plays, avg, hidden}, top: [{id, text, pct, mine}] (10개)
--      테스트: same_pct(같은 유형 비율), types: [{key, name, pct}], school: {plays, rank, top_name, hidden} }
--    hidden = 참여가 result_min_count 미만이라 숫자를 숨김
-- =========================================================
create function public.get_content_result(p_id bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.contents%rowtype;
  v_play public.content_plays%rowtype;
  v_min integer := public.point_rule('result_min_count')::integer;
  v_total integer;
  v_school integer;
  v_res jsonb;
  v_out jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_c from public.contents where id = p_id;
  if not found then
    raise exception 'content_not_found';
  end if;
  select * into v_play from public.content_plays where content_id = p_id and user_id = v_uid;
  if not found then
    raise exception 'content_not_played';
  end if;

  select jsonb_build_object('key', r.key, 'name', r.name, 'tagline', r.tagline, 'traits', to_jsonb(r.traits),
                            'character', r.character)
    into v_res
    from public.content_results r where r.id = v_play.result_id;

  select count(*) into v_total from public.content_plays where content_id = p_id;
  select count(*) into v_school from public.content_plays
   where content_id = p_id and v_play.university_id is not null and university_id = v_play.university_id;

  v_out := jsonb_build_object(
    'kind', v_c.kind, 'title', v_c.title, 'season', v_c.season, 'grid_size', v_c.grid_size,
    'result', v_res, 'score', v_play.score, 'lines', v_play.lines,
    'checked', (select coalesce(jsonb_agg(a.item_id), '[]'::jsonb) from public.content_answers a where a.play_id = v_play.id),
    'plays', v_total, 'min_count', v_min, 'hidden', v_total < v_min
  );

  if v_c.kind = 'bingo' then
    v_out := v_out || jsonb_build_object(
      'avg', (select round(avg(score)::numeric, 1) from public.content_plays where content_id = p_id),
      -- 나 이상 체크한 사람 비율 = "상위 n%"
      'top_pct', (select ceil(100.0 * count(*) filter (where score >= v_play.score) / greatest(count(*), 1))::integer
                    from public.content_plays where content_id = p_id),
      'school', jsonb_build_object(
        'plays', v_school, 'hidden', v_school < v_min,
        'avg', (select round(avg(score)::numeric, 1) from public.content_plays
                 where content_id = p_id and university_id = v_play.university_id)),
      'top', (select coalesce(jsonb_agg(t order by t.pct desc, t.sort_order), '[]'::jsonb) from (
                select i.id, i.text, i.sort_order,
                       round(100.0 * count(a.play_id) / greatest(v_total, 1))::integer as pct,
                       bool_or(a.play_id = v_play.id) is true as mine
                  from public.content_items i
                  left join public.content_answers a on a.item_id = i.id
                 where i.content_id = p_id
                 group by i.id, i.text, i.sort_order
                 order by pct desc, i.sort_order
                 limit 10) t)
    );
  else
    v_out := v_out || jsonb_build_object(
      'same_pct', (select round(100.0 * count(*) filter (where result_id = v_play.result_id) / greatest(count(*), 1))::integer
                     from public.content_plays where content_id = p_id),
      'types', (select coalesce(jsonb_agg(jsonb_build_object('key', t.key, 'name', t.name, 'pct', t.pct) order by t.pct desc, t.sort_order), '[]'::jsonb)
                  from (select r.key, r.name, r.sort_order,
                               round(100.0 * count(p.id) / greatest(v_total, 1))::integer as pct
                          from public.content_results r
                          left join public.content_plays p on p.result_id = r.id
                         where r.content_id = p_id
                         group by r.id, r.key, r.name, r.sort_order) t),
      'school', jsonb_build_object(
        'plays', v_school, 'hidden', v_school < v_min,
        -- 우리 학교에서 내 유형이 몇 위인지 · 1위 유형
        'rank', (select x.rk from (select result_id, rank() over (order by count(*) desc) as rk
                                     from public.content_plays
                                    where content_id = p_id and university_id = v_play.university_id
                                    group by result_id) x
                  where x.result_id = v_play.result_id),
        'top_name', (select r.name from public.content_plays p join public.content_results r on r.id = p.result_id
                      where p.content_id = p_id and p.university_id = v_play.university_id
                      group by r.id, r.name, r.sort_order order by count(*) desc, r.sort_order limit 1))
    );
  end if;

  -- 참여가 적으면 숫자를 아예 보내지 않는다 (몇 명뿐이면 남의 선택이 드러날 수 있어서)
  if v_total < v_min then
    v_out := v_out - 'avg' - 'top_pct' - 'top' - 'same_pct' - 'types';
  end if;
  if v_school < v_min then
    v_out := jsonb_set(v_out, '{school}', jsonb_build_object('plays', v_school, 'hidden', true));
  end if;

  return v_out;
end;
$$;

-- =========================================================
-- 6. 제출: p_answers 빙고 {"checked": [칸 id]} · 테스트 {"choices": [보기 id, 질문마다 1개]}
--    결과·점수는 서버가 계산. 처음이면 content_play 포인트 (학생만, 1번)
--    돌려줌: get_content_result + {"awarded": 받은 포인트(이번에 처음이면 금액, 아니면 0)}
-- =========================================================
create function public.submit_content(p_id bigint, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_c public.contents%rowtype;
  v_profile public.profiles%rowtype;
  v_ids bigint[];
  v_n integer;
  v_items integer;
  v_valid integer;
  v_cover integer;
  v_score integer;
  v_lines integer;
  v_result bigint;
  v_play bigint;
  v_awarded integer := 0;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    raise exception 'not_authenticated';
  end if;
  select * into v_c from public.contents where id = p_id and status = 'open';
  if not found then
    raise exception 'content_not_found';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' then
    raise exception 'invalid_answers';
  end if;

  if v_c.kind = 'bingo' then
    if jsonb_typeof(coalesce(p_answers -> 'checked', '[]'::jsonb)) <> 'array' then
      raise exception 'invalid_answers';
    end if;
    select coalesce(array_agg(distinct x::bigint), '{}') into v_ids
      from jsonb_array_elements_text(coalesce(p_answers -> 'checked', '[]'::jsonb)) as x;
    select count(*) into v_valid from public.content_items where content_id = p_id and id = any(v_ids);
    if v_valid <> cardinality(v_ids) then
      raise exception 'invalid_answers';
    end if;
    v_n := v_c.grid_size;
    v_score := cardinality(v_ids);
    -- 가로·세로·대각선 중 n칸이 다 찬 줄 수
    select count(*) into v_lines from (
      select g from (
        select 'r' || ((sort_order - 1) / v_n) as g from public.content_items where id = any(v_ids)
        union all
        select 'c' || ((sort_order - 1) % v_n) from public.content_items where id = any(v_ids)
        union all
        select 'd' from public.content_items where id = any(v_ids) and (sort_order - 1) / v_n = (sort_order - 1) % v_n
        union all
        select 'a' from public.content_items where id = any(v_ids) and (sort_order - 1) / v_n + (sort_order - 1) % v_n = v_n - 1
      ) t group by g having count(*) = v_n
    ) z;
    select id into v_result from public.content_results
     where content_id = p_id and v_score between coalesce(min_score, 0) and coalesce(max_score, 1000)
     order by sort_order limit 1;
  else
    if jsonb_typeof(p_answers -> 'choices') is distinct from 'array' then
      raise exception 'invalid_answers';
    end if;
    select coalesce(array_agg(distinct x::bigint), '{}') into v_ids
      from jsonb_array_elements_text(p_answers -> 'choices') as x;
    select count(*) into v_items from public.content_items where content_id = p_id;
    select count(*), count(distinct o.item_id) into v_valid, v_cover
      from public.content_options o join public.content_items i on i.id = o.item_id
     where i.content_id = p_id and o.id = any(v_ids);
    -- 모든 질문에 보기 하나씩
    if v_valid <> cardinality(v_ids) or v_cover <> v_items or cardinality(v_ids) <> v_items then
      raise exception 'invalid_answers';
    end if;
    -- 점수가 가장 많은 유형 (같으면 앞 순서)
    select r.id into v_result
      from public.content_results r
      left join public.content_options o on o.result_key = r.key and o.id = any(v_ids)
     where r.content_id = p_id
     group by r.id, r.sort_order
     order by count(o.id) desc, r.sort_order
     limit 1;
  end if;

  insert into public.content_plays (content_id, user_id, result_id, score, lines, university_id)
  values (p_id, v_uid, v_result, v_score, v_lines, v_profile.university_id)
  on conflict (content_id, user_id) do update
    set result_id = excluded.result_id, score = excluded.score, lines = excluded.lines, updated_at = now()
  returning id into v_play;

  delete from public.content_answers where play_id = v_play;
  if v_c.kind = 'bingo' then
    insert into public.content_answers (play_id, item_id) select v_play, unnest(v_ids);
  else
    insert into public.content_answers (play_id, item_id, option_id)
    select v_play, o.item_id, o.id from public.content_options o where o.id = any(v_ids);
  end if;

  -- 처음 참여 포인트: 학생만, 콘텐츠마다 1번 (장부 고유 제약 user·reason·ref_id)
  if v_profile.account_type = 'student' and public.point_rule('content_play') > 0 then
    insert into public.point_ledger (user_id, amount, status, reason, ref_id)
    values (v_uid, public.point_rule('content_play')::integer, 'confirmed', 'content', p_id::text)
    on conflict do nothing
    returning amount into v_awarded;
  end if;

  return public.get_content_result(p_id) || jsonb_build_object('awarded', coalesce(v_awarded, 0));
end;
$$;

-- =========================================================
-- 7. 운영자: 전체 목록 · 열기/닫기 · 홈 배너 기간
-- =========================================================
create function public.admin_get_contents()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', c.id, 'kind', c.kind, 'title', c.title, 'emoji', c.emoji, 'season', c.season,
             'status', c.status, 'featured_until', c.featured_until,
             'plays', (select count(*) from public.content_plays p where p.content_id = c.id)
           ) order by c.created_at desc), '[]'::jsonb)
      from public.contents c
  );
end;
$$;

-- p_status: open/closed · p_featured_days: 오늘부터 며칠 배너 (0 = 배너 끄기, null = 그대로)
create function public.admin_set_content(p_id bigint, p_status text, p_featured_days integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin';
  end if;
  if p_status not in ('open', 'closed') or (p_featured_days is not null and p_featured_days not between 0 and 30) then
    raise exception 'invalid_request';
  end if;
  update public.contents
     set status = p_status,
         featured_until = case when p_featured_days is null then featured_until
                               when p_featured_days = 0 then null
                               else now() + make_interval(days => p_featured_days) end
   where id = p_id;
  if not found then
    raise exception 'content_not_found';
  end if;
end;
$$;

revoke execute on function public.get_contents() from public, anon;
revoke execute on function public.get_content(bigint) from public, anon;
revoke execute on function public.get_content_result(bigint) from public, anon;
revoke execute on function public.submit_content(bigint, jsonb) from public, anon;
revoke execute on function public.admin_get_contents() from public, anon;
revoke execute on function public.admin_set_content(bigint, text, integer) from public, anon;
grant execute on function public.get_contents() to authenticated;
grant execute on function public.get_content(bigint) to authenticated;
grant execute on function public.get_content_result(bigint) to authenticated;
grant execute on function public.submit_content(bigint, jsonb) to authenticated;
grant execute on function public.admin_get_contents() to authenticated;
grant execute on function public.admin_set_content(bigint, text, integer) to authenticated;

-- 확인: true 4개면 성공
select exists (select 1 from information_schema.tables where table_name = 'content_plays') as 표,
       (select count(*) from pg_proc where proname in ('get_contents', 'get_content', 'get_content_result', 'submit_content',
                                                       'admin_get_contents', 'admin_set_content')) = 6 as 함수,
       exists (select 1 from public.point_rules where key = 'content_play') as 포인트규칙,
       (select relrowsecurity from pg_class where relname = 'content_answers') as RLS;
