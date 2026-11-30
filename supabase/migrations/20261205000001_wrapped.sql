-- 2026-12-05 학기 결산 Wrapped (콘텐츠 확장, docs/content/콘텐츠-확장-기획.md)
-- · 평소에 숨겨 둔 학기 칭호 · 소수 의견 비율 · 대학생과 일치율을 여기서 처음 공개한다
-- · 열 때마다 학기 시작일부터 지금까지의 기록으로 계산한다 (따로 저장하지 않음)
-- · 공개 날짜(wrapped_open_date) 전에는 운영자만 열 수 있다. 사용자 결정(11/30): 테스터가 곧 떠나서 바로 공개
-- · 비교는 참여 result_min_count명 이상인 투표·오늘의 질문만 (몇 명뿐이면 남의 선택이 드러날 수 있어서)
-- · 기록이 적으면(wrapped_min_actions 미만) 짧은 버전 · 포인트 없음
-- · 칭호 이름·기준은 wrapped_titles 표에서 바꾼다

create table public.wrapped_titles (
  code text primary key,
  sort_order integer not null,
  name text not null check (char_length(name) between 1 and 20),
  emoji text not null check (char_length(emoji) <= 8),
  description text not null check (char_length(description) <= 60),
  rule text not null check (rule in ('minority', 'majority', 'responses', 'daily', 'votes', 'contents', 'comments', 'default')),
  -- minority·majority = %, 나머지 = 횟수
  threshold numeric not null default 0
);
alter table public.wrapped_titles enable row level security;
revoke all on public.wrapped_titles from anon, authenticated;

-- 분석형(소수·대중픽)이 먼저, 아니면 활동형, 마지막은 기본
insert into public.wrapped_titles (code, sort_order, name, emoji, description, rule, threshold) values
  ('minority', 1, '소수 의견 수호자', '🎯', '남들과 다른 선택을 두려워하지 않았어요', 'minority', 40),
  ('majority', 2, '의외의 대중픽 인간', '🫶', '남들과 다르다고 생각했지만, 사실은 다수와 함께였어요', 'majority', 75),
  ('responses', 3, '설문 천사', '😇', '대학생들의 궁금증에 가장 성실하게 답했어요', 'responses', 10),
  ('daily', 4, '꼬박꼬박 출석왕', '🔥', '오늘의 질문을 거의 빠짐없이 챙겼어요', 'daily', 20),
  ('votes', 5, '투표 중독자', '🗳️', '고민되는 질문엔 늘 한 표를 던졌어요', 'votes', 30),
  ('contents', 6, '콘텐츠 탐험가', '🧭', '빙고와 테스트를 두루 즐겼어요', 'contents', 3),
  ('comments', 7, '수다쟁이', '💬', '댓글로 커뮤니티를 북적이게 만들었어요', 'comments', 10),
  ('default', 8, '새내기 옛썰러', '🌱', '옛썰과 함께한 첫 학기, 다음 학기가 더 기대돼요', 'default', 0);

insert into public.point_rules (key, value, description) values
  ('wrapped_start_date', 20260901, '학기 결산: 이 날짜부터의 기록으로 계산 (YYYYMMDD, 2026 2학기)'),
  ('wrapped_open_date', 20261130, '학기 결산: 이 날짜부터 모두에게 공개, 그 전엔 운영자만 (YYYYMMDD)'),
  ('wrapped_banner_days', 14, '학기 결산: 공개 후 홈 배너를 보여 주는 일수'),
  ('wrapped_min_actions', 5, '학기 결산: 응답·투표·오늘의 질문·빙고·테스트가 합쳐 이만큼 안 되면 짧은 버전');

-- 내 선택 하나하나와 그 선택의 비율 (투표·오늘의 질문). 앱에서 직접 못 부름
create function public.wrapped_picks(p_uid uuid, p_start timestamptz)
returns table (question text, label text, total integer, mine integer, top integer)
language sql
stable
security definer
set search_path = ''
as $$
  with mv as (
    select v.post_id, min(v.choice) as choice, max(p.question) as question, max(p.options) as options
      from public.post_votes v
      join public.posts p on p.id = v.post_id
     where v.user_id = p_uid and v.created_at >= p_start
       and p.kind in ('balance', 'relate', 'pick') and p.moderation = 'visible'
     group by v.post_id
  )
  select mv.question, mv.options[mv.choice + 1],
         (select count(distinct x.user_id) from public.post_votes x where x.post_id = mv.post_id)::integer,
         (select count(*) from public.post_votes x where x.post_id = mv.post_id and x.choice = mv.choice)::integer,
         (select max(c) from (select count(*) as c from public.post_votes x where x.post_id = mv.post_id group by x.choice) z)::integer
    from mv
  union all
  select q.question, case when d.choice = 'a' then q.option_a else q.option_b end,
         (select count(*) from public.daily_answers x where x.question_id = d.question_id)::integer,
         (select count(*) from public.daily_answers x where x.question_id = d.question_id and x.choice = d.choice)::integer,
         (select max(c) from (select count(*) as c from public.daily_answers x where x.question_id = d.question_id group by x.choice) z)::integer
    from public.daily_answers d
    join public.daily_questions q on q.id = d.question_id
   where d.user_id = p_uid and d.created_at >= p_start;
$$;
revoke execute on function public.wrapped_picks(uuid, timestamptz) from public, anon, authenticated;

-- 내 학기 결산
-- {available, open, banner, semester, nickname, short,
--  counts:{responses, votes, daily, contents, worldcups, comments, surveys, badges},
--  top_area:{key, count} | null, surprise:{question, choice, pct} | null,
--  compared, majority_pct | null, minority_pct | null, title:{code, name, emoji, description}}
create function public.get_my_wrapped()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_open date := to_date(public.point_rule('wrapped_open_date')::bigint::text, 'YYYYMMDD');
  v_start timestamptz := (to_date(public.point_rule('wrapped_start_date')::bigint::text, 'YYYYMMDD')::timestamp) at time zone 'Asia/Seoul';
  v_min integer := public.point_rule('result_min_count')::integer;
  v_counts jsonb;
  v_responses integer; v_votes integer; v_daily integer; v_contents integer;
  v_worldcups integer; v_comments integer; v_surveys integer; v_badges integer;
  v_compared integer; v_major integer;
  v_major_pct integer; v_minor_pct integer;
  v_surprise jsonb;
  v_top jsonb;
  v_title jsonb;
  v_t public.wrapped_titles%rowtype;
  v_ok boolean;
  v_short boolean;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if v_today < v_open and not public.is_admin() then
    return jsonb_build_object('available', false, 'open', v_open);
  end if;

  select count(*) into v_responses from public.responses where user_id = v_uid and status = 'confirmed' and submitted_at >= v_start;
  select count(distinct post_id) into v_votes from public.post_votes where user_id = v_uid and created_at >= v_start;
  select count(*) into v_daily from public.daily_answers where user_id = v_uid and created_at >= v_start;
  select count(*) into v_contents from public.content_plays where user_id = v_uid and created_at >= v_start;
  select count(*) into v_worldcups from public.worldcup_plays where user_id = v_uid and created_at >= v_start;
  select count(*) into v_comments from public.comments where author_id = v_uid and created_at >= v_start and moderation not in ('removed', 'deleted');
  select count(*) into v_surveys from public.surveys where owner_id = v_uid and created_at >= v_start;
  select count(*) into v_badges from public.user_badges where user_id = v_uid and earned_at >= v_start;

  v_counts := jsonb_build_object('responses', v_responses, 'votes', v_votes, 'daily', v_daily, 'contents', v_contents,
                                 'worldcups', v_worldcups, 'comments', v_comments, 'surveys', v_surveys, 'badges', v_badges);

  -- 가장 많이 한 것
  select jsonb_build_object('key', k, 'count', c) into v_top
    from (values ('responses', v_responses), ('votes', v_votes), ('daily', v_daily),
                 ('contents', v_contents), ('worldcups', v_worldcups), ('comments', v_comments)) as t(k, c)
   where c > 0
   order by c desc
   limit 1;

  -- 다수와 같았던 비율 · 가장 의외였던 선택 (참여 v_min명 이상만)
  select count(*), count(*) filter (where p.mine = p.top) into v_compared, v_major
    from public.wrapped_picks(v_uid, v_start) p where p.total >= v_min;
  if v_compared > 0 then
    v_major_pct := round(100.0 * v_major / v_compared)::integer;
    v_minor_pct := 100 - v_major_pct;
  end if;
  select jsonb_build_object('question', p.question, 'choice', p.label, 'pct', round(100.0 * p.mine / p.total)::integer)
    into v_surprise
    from public.wrapped_picks(v_uid, v_start) p
   where p.total >= v_min and p.mine < p.top
   order by p.mine::numeric / p.total, p.total desc
   limit 1;

  v_short := (v_responses + v_votes + v_daily + v_contents) < public.point_rule('wrapped_min_actions');

  -- 칭호: 순서대로 처음 맞는 것 (분석형은 비교할 게 10개 이상일 때만)
  for v_t in select * from public.wrapped_titles order by sort_order loop
    v_ok := case v_t.rule
      when 'minority' then v_compared >= 10 and v_minor_pct >= v_t.threshold
      when 'majority' then v_compared >= 10 and v_major_pct >= v_t.threshold
      when 'responses' then v_responses >= v_t.threshold
      when 'daily' then v_daily >= v_t.threshold
      when 'votes' then v_votes >= v_t.threshold
      when 'contents' then v_contents >= v_t.threshold
      when 'comments' then v_comments >= v_t.threshold
      else true
    end;
    if v_ok then
      v_title := jsonb_build_object('code', v_t.code, 'name', v_t.name, 'emoji', v_t.emoji, 'description', v_t.description);
      exit;
    end if;
  end loop;

  return jsonb_build_object(
    'available', true, 'open', v_open,
    'banner', v_today < v_open + public.point_rule('wrapped_banner_days')::integer,
    'semester', '2026 2학기',
    'nickname', (select nickname from public.profiles where id = v_uid),
    'short', v_short,
    'counts', v_counts, 'top_area', v_top, 'surprise', v_surprise,
    'compared', v_compared, 'majority_pct', v_major_pct, 'minority_pct', v_minor_pct,
    'title', v_title
  );
end;
$$;

revoke execute on function public.get_my_wrapped() from public, anon;
grant execute on function public.get_my_wrapped() to authenticated;

-- 확인: 칭호 8 · true
select (select count(*) from public.wrapped_titles) as 칭호수,
       exists (select 1 from pg_proc where proname = 'get_my_wrapped') as 함수;
