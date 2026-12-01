-- 2026-12-10 홈 화면 E안 (사용자 결정 12/01, docs/design/yessur-home-wrapped-handoff/HANDOFF.md)
-- 1. get_today_daily: + total(참여 인원, 답하기 전에도) · best_comment(좋아요 가장 많은 댓글 1개, 내가 차단한 사람 것 빼고)
-- 2. get_weekly_best: + options(보기 이름) · counts(보기별 수) · my_choice
--    결과(counts)는 커뮤니티 카드와 같은 규칙: 내가 투표했거나 내 글일 때만. 월드컵은 내가 해 봤을 때만 상위 2개 후보
-- 3. get_home_worldcup(): 홈 배너 "옛썰대전" — 가장 최근 월드컵과 지금 가장 많이 우승한 후보 2명(이름·사진)
-- 금액·포인트 관련 없음. 모두 로그인한 사람만, 읽기 전용

-- 1 ------------------------------------------------------------------
create or replace function public.get_today_daily()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_q public.daily_questions%rowtype;
  v_choice text;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into v_q from public.daily_questions where day = v_today;
  if not found then
    return null;
  end if;
  select choice into v_choice from public.daily_answers where question_id = v_q.id and user_id = v_uid;

  return jsonb_build_object(
    'id', v_q.id,
    'question', v_q.question,
    'option_a', v_q.option_a,
    'option_b', v_q.option_b,
    'my_choice', v_choice,
    'a', case when v_choice is not null then
           (select count(*) from public.daily_answers where question_id = v_q.id and choice = 'a') end,
    'b', case when v_choice is not null then
           (select count(*) from public.daily_answers where question_id = v_q.id and choice = 'b') end,
    -- 참여 인원 (어느 쪽이 많은지는 답한 뒤에만)
    'total', (select count(*) from public.daily_answers where question_id = v_q.id),
    'streak', public.daily_streak(v_uid, case when v_choice is not null then v_today else v_today - 1 end),
    'reward', public.point_rule('daily_reward'),
    'streak_days', public.point_rule('streak_days'),
    'streak_bonus', public.point_rule('streak_bonus'),
    'rewarded', exists (select 1 from public.profiles where id = v_uid and account_type = 'student'),
    'comment_count', (select count(*) from public.comments
                       where target_type = 'daily' and target_id = v_q.id and moderation = 'visible'),
    -- 좋아요 가장 많은 댓글 (같으면 먼저 쓴 것). 좋아요가 0이면 앱은 BEST 표시 없이 보여 준다
    'best_comment', (
      select jsonb_build_object('id', c.id, 'body', c.body, 'likes', l.n)
        from public.comments c
        cross join lateral (select count(*)::integer as n from public.comment_likes cl where cl.comment_id = c.id) l
       where c.target_type = 'daily' and c.target_id = v_q.id and c.moderation = 'visible'
         and not public.is_blocked_by(v_uid, c.author_id)
       order by l.n desc, c.created_at
       limit 1),
    -- 답한 뒤에만 그룹별 결과 (5명 미만 숨김)
    'groups', case when v_choice is not null then jsonb_build_object(
      'major',  public.daily_groups(v_q.id, 'major'),
      'grade',  public.daily_groups(v_q.id, 'grade'),
      'gender', public.daily_groups(v_q.id, 'gender'),
      'age',    public.daily_groups(v_q.id, 'age')) end
  );
end;
$$;

-- 2 ------------------------------------------------------------------
create or replace function public.get_weekly_best()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_since timestamptz;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;

  v_since := now() - make_interval(days => public.point_rule('weekly_best_days')::integer);

  with scored as (
    select 'post' as type, p.id, p.kind::text as kind, p.question, p.created_at,
           (select count(distinct v.user_id) from public.post_votes v where v.post_id = p.id)::integer as votes,
           (select count(*) from public.comments c
             where c.target_type = 'post' and c.target_id = p.id and c.moderation = 'visible')::integer as comment_count,
           to_jsonb(p.options) as options,
           -- 결과는 내가 투표했거나 내 글일 때만 (커뮤니티 카드와 같은 규칙)
           case when p.author_id = v_uid or exists (select 1 from public.post_votes mv where mv.post_id = p.id and mv.user_id = v_uid)
                then (select jsonb_agg((select count(*) from public.post_votes x where x.post_id = p.id and x.choice = i - 1) order by i)
                        from generate_subscripts(p.options, 1) as i) end as counts,
           (select min(mv.choice)::integer from public.post_votes mv where mv.post_id = p.id and mv.user_id = v_uid) as my_choice
      from public.posts p
     where p.moderation = 'visible'
       and p.created_at >= v_since
       and (p.kind <> 'promo' or public.promo_survey_open(p.survey_id))
       and not public.is_blocked_by(v_uid, p.author_id)
    union all
    select 'worldcup', w.id, 'worldcup', w.title, w.created_at,
           (select count(*) from public.worldcup_plays pl
             where pl.worldcup_id = w.id and pl.created_at >= v_since)::integer,
           (select count(*) from public.comments c
             where c.target_type = 'worldcup' and c.target_id = w.id and c.moderation = 'visible'
               and c.created_at >= v_since)::integer,
           -- 월드컵: 내가 해 봤으면 우승 많이 한 후보 2명과 우승 수
           case when exists (select 1 from public.worldcup_plays mp where mp.worldcup_id = w.id and mp.user_id = v_uid)
                then (select jsonb_agg(t.name order by t.n desc, t.sort_order) from (
                        select c.name, c.sort_order, count(*) as n from public.worldcup_plays pl
                          join public.worldcup_candidates c on c.id = pl.winner_id
                         where pl.worldcup_id = w.id group by c.id order by n desc, c.sort_order limit 2) t) end,
           case when exists (select 1 from public.worldcup_plays mp where mp.worldcup_id = w.id and mp.user_id = v_uid)
                then (select jsonb_agg(t.n order by t.n desc, t.sort_order) from (
                        select c.sort_order, count(*) as n from public.worldcup_plays pl
                          join public.worldcup_candidates c on c.id = pl.winner_id
                         where pl.worldcup_id = w.id group by c.id order by n desc, c.sort_order limit 2) t) end,
           null::integer
      from public.worldcups w
  ),
  top as (
    select * from scored
     where votes + comment_count >= public.point_rule('weekly_best_min')
     order by votes + comment_count desc, created_at desc
     limit public.point_rule('weekly_best_count')::integer
  )
  select coalesce(jsonb_agg(
           jsonb_build_object('type', type, 'id', id, 'kind', kind, 'question', question,
                              'votes', votes, 'comment_count', comment_count, 'created_at', created_at,
                              'options', options, 'counts', counts, 'my_choice', my_choice)
           order by votes + comment_count desc, created_at desc
         ), '[]'::jsonb)
    into v_result
    from top;

  return v_result;
end;
$$;

-- 3 ------------------------------------------------------------------
-- 홈 배너 옛썰대전: 가장 최근 월드컵 + 우승 많이 한 후보 2명 (아직 아무도 안 했으면 첫 두 후보). 이름·사진만
create or replace function public.get_home_worldcup()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() is null then null else (
    select jsonb_build_object(
      'id', w.id, 'title', w.title,
      'plays', (select count(*) from public.worldcup_plays pl where pl.worldcup_id = w.id),
      'top', (select jsonb_agg(jsonb_build_object('name', t.name, 'image_path', t.image_path) order by t.n desc, t.sort_order)
                from (select c.name, c.image_path, c.sort_order,
                             (select count(*) from public.worldcup_plays pl where pl.winner_id = c.id) as n
                        from public.worldcup_candidates c
                       where c.worldcup_id = w.id
                       order by n desc, c.sort_order
                       limit 2) t))
      from public.worldcups w
     order by w.created_at desc
     limit 1)
  end;
$$;
revoke execute on function public.get_home_worldcup() from public, anon;
grant execute on function public.get_home_worldcup() to authenticated;

-- 확인: 세 함수가 있으면 정상
select count(*) as 함수수 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('get_today_daily', 'get_weekly_best', 'get_home_worldcup');
