-- 2026-12-06 학기 결산 다듬기 (피드백 반영, 사용자 결정 11/30)
-- · 비교에 쓰는 투표·오늘의 질문은 참여 wrapped_min_voters(10)명 이상 (사용자가 늘면 올린다)
-- · 반반으로 갈린 것(1위가 둘 이상)은 다수·소수 어느 쪽에도 세지 않는다
-- · "나만 그런 줄 알았지?": 내 선택 중 가장 많은 사람이 같이 고른 것 (common)
-- · 성격 칭호 2개 추가: 공감 수집가(나만 그래?에서 "나도 그래" + 다수), 호기심 탐험가(활동 6가지 중 4가지 이상)
--   활동형 칭호(설문 천사 등)는 지우지 않고 뒤로: 비교할 기록이 적은 사람이 대부분 "새내기"가 되지 않게
-- 바뀌는 함수: wrapped_picks(돌려주는 칸이 늘어 지우고 다시) · get_my_wrapped (20261205000001 다시 씀)

insert into public.point_rules (key, value, description) values
  ('wrapped_min_voters', 10, '학기 결산: 비교에 쓰는 투표·오늘의 질문의 최소 참여 인원 (result_min_count보다 작으면 그 값)');

alter table public.wrapped_titles drop constraint wrapped_titles_rule_check;
alter table public.wrapped_titles add constraint wrapped_titles_rule_check
  check (rule in ('minority', 'majority', 'relate', 'explorer', 'responses', 'daily', 'votes', 'contents', 'comments', 'default'));

-- 새 칭호 두 개를 분석형 다음(3·4번)에 넣고, 활동형은 뒤로
update public.wrapped_titles set sort_order = sort_order + 2 where sort_order >= 3;
insert into public.wrapped_titles (code, sort_order, name, emoji, description, rule, threshold) values
  ('relate', 3, '공감 수집가', '🤝', '나만 그런 줄 알았던 순간들, 사실 모두의 이야기였어요', 'relate', 60),
  ('explorer', 4, '호기심 탐험가', '🔍', '관심사가 한곳에 머물지 않았어요', 'explorer', 4);

-- 선택 하나하나: 종류(밸런스·나만 그래?·골라 줘·오늘의 질문) · 고른 보기 번호 · 1위가 하나뿐인지
drop function public.wrapped_picks(uuid, timestamptz);
create function public.wrapped_picks(p_uid uuid, p_start timestamptz)
returns table (kind text, choice integer, question text, label text, total integer, mine integer, top integer, top_n integer)
language sql
stable
security definer
set search_path = ''
as $$
  with mv as (
    select v.post_id, min(v.choice) as choice, max(p.kind) as kind, max(p.question) as question, max(p.options) as options
      from public.post_votes v
      join public.posts p on p.id = v.post_id
     where v.user_id = p_uid and v.created_at >= p_start
       and p.kind in ('balance', 'relate', 'pick') and p.moderation = 'visible'
     group by v.post_id
  ),
  pc as (
    select x.post_id, x.choice, count(*)::integer as c
      from public.post_votes x where x.post_id in (select post_id from mv) group by x.post_id, x.choice
  ),
  dq as (
    select d.question_id, d.choice from public.daily_answers d where d.user_id = p_uid and d.created_at >= p_start
  ),
  dc as (
    select x.question_id, x.choice, count(*)::integer as c
      from public.daily_answers x where x.question_id in (select question_id from dq) group by x.question_id, x.choice
  )
  select mv.kind, mv.choice::integer, mv.question, mv.options[mv.choice + 1],
         (select count(distinct x.user_id) from public.post_votes x where x.post_id = mv.post_id)::integer,
         coalesce((select c from pc where pc.post_id = mv.post_id and pc.choice = mv.choice), 0),
         (select max(c) from pc where pc.post_id = mv.post_id),
         (select count(*) from pc where pc.post_id = mv.post_id and pc.c = (select max(c) from pc p2 where p2.post_id = mv.post_id))::integer
    from mv
  union all
  select 'daily', case when dq.choice = 'a' then 0 else 1 end, q.question,
         case when dq.choice = 'a' then q.option_a else q.option_b end,
         (select sum(c) from dc where dc.question_id = dq.question_id)::integer,
         coalesce((select c from dc where dc.question_id = dq.question_id and dc.choice = dq.choice), 0),
         (select max(c) from dc where dc.question_id = dq.question_id),
         (select count(*) from dc where dc.question_id = dq.question_id and dc.c = (select max(c) from dc d2 where d2.question_id = dq.question_id))::integer
    from dq
    join public.daily_questions q on q.id = dq.question_id;
$$;
revoke execute on function public.wrapped_picks(uuid, timestamptz) from public, anon, authenticated;

-- 내 학기 결산 (20261205000001 + common · relate · explorer · 동점 제외 · 최소 인원)
-- 추가 칸: common:{question, choice, pct} | null, areas(활동한 종류 수)
create or replace function public.get_my_wrapped()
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
  v_min integer := greatest(public.point_rule('result_min_count'), public.point_rule('wrapped_min_voters'))::integer;
  v_counts jsonb;
  v_responses integer; v_votes integer; v_daily integer; v_contents integer;
  v_worldcups integer; v_comments integer; v_surveys integer; v_badges integer;
  v_areas integer;
  v_compared integer; v_major integer;
  v_major_pct integer; v_minor_pct integer;
  v_relate_n integer; v_relate_agree integer;
  v_surprise jsonb;
  v_common jsonb;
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
  v_areas := (v_responses > 0)::integer + (v_votes > 0)::integer + (v_daily > 0)::integer
           + (v_contents > 0)::integer + (v_worldcups > 0)::integer + (v_comments > 0)::integer;

  v_counts := jsonb_build_object('responses', v_responses, 'votes', v_votes, 'daily', v_daily, 'contents', v_contents,
                                 'worldcups', v_worldcups, 'comments', v_comments, 'surveys', v_surveys, 'badges', v_badges);

  select jsonb_build_object('key', k, 'count', c) into v_top
    from (values ('responses', v_responses), ('votes', v_votes), ('daily', v_daily),
                 ('contents', v_contents), ('worldcups', v_worldcups), ('comments', v_comments)) as t(k, c)
   where c > 0
   order by c desc
   limit 1;

  -- 비교: 참여 v_min명 이상 · 1위가 둘 이상(반반)인 건 빼고
  select count(*), count(*) filter (where p.mine = p.top)
    into v_compared, v_major
    from public.wrapped_picks(v_uid, v_start) p
   where p.total >= v_min and not (p.mine = p.top and p.top_n > 1);
  if v_compared > 0 then
    v_major_pct := round(100.0 * v_major / v_compared)::integer;
    v_minor_pct := 100 - v_major_pct;
  end if;

  -- 가장 의외였던 선택 (가장 적은 사람이 고른 것)
  select jsonb_build_object('question', p.question, 'choice', p.label, 'pct', round(100.0 * p.mine / p.total)::integer)
    into v_surprise
    from public.wrapped_picks(v_uid, v_start) p
   where p.total >= v_min and p.mine < p.top
   order by p.mine::numeric / p.total, p.total desc
   limit 1;

  -- 나만 그런 줄 알았지? (가장 많은 사람이 같이 고른 것, 1위가 나 하나일 때만)
  select jsonb_build_object('question', p.question, 'choice', p.label, 'pct', round(100.0 * p.mine / p.total)::integer)
    into v_common
    from public.wrapped_picks(v_uid, v_start) p
   where p.total >= v_min and p.mine = p.top and p.top_n = 1
   order by p.mine::numeric / p.total desc, p.total desc
   limit 1;

  -- 공감 수집가: 나만 그래?에서 "나도 그래"(보기 0)를 골랐고 그게 다수였던 비율
  select count(*), count(*) filter (where p.choice = 0 and p.mine = p.top and p.top_n = 1)
    into v_relate_n, v_relate_agree
    from public.wrapped_picks(v_uid, v_start) p
   where p.kind = 'relate' and p.total >= v_min;

  v_short := (v_responses + v_votes + v_daily + v_contents) < public.point_rule('wrapped_min_actions');

  -- 칭호: 순서대로 처음 맞는 것 (분석형은 비교할 게 10개 이상, 공감은 나만 그래? 5개 이상일 때만)
  for v_t in select * from public.wrapped_titles order by sort_order loop
    v_ok := case v_t.rule
      when 'minority' then v_compared >= 10 and v_minor_pct >= v_t.threshold
      when 'majority' then v_compared >= 10 and v_major_pct >= v_t.threshold
      when 'relate' then v_relate_n >= 5 and 100.0 * v_relate_agree / v_relate_n >= v_t.threshold
      when 'explorer' then v_areas >= v_t.threshold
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
    'counts', v_counts, 'areas', v_areas, 'top_area', v_top,
    'surprise', v_surprise, 'common', v_common,
    'compared', v_compared, 'majority_pct', v_major_pct, 'minority_pct', v_minor_pct,
    'title', v_title
  );
end;
$$;

-- 확인: 칭호 10 · 최소 인원 10
select (select count(*) from public.wrapped_titles) as 칭호수,
       (select value from public.point_rules where key = 'wrapped_min_voters') as 최소인원;
