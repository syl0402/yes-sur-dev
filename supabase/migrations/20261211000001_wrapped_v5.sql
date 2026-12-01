-- 2026-12-11 학기 결산 디자인 반영 (docs/design/yessur-home-wrapped-handoff, 사용자 결정 12/01)
-- · top_pct: 가장 많이 한 활동(top_area)이 그 활동을 한 사람 중 상위 몇 %인지 (1~100). 앱은 50 넘으면 그 줄을 숨긴다
-- 바뀌는 함수: get_my_wrapped (20261209000001 다시 씀)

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
  v_joined date;
  v_likes integer;
  v_worldcup jsonb;
  v_tests jsonb;
  v_received integer;
  v_mine integer;
  v_top_pct integer;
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
  -- 내 설문이 받은 응답 (내가 한 응답은 빼고)
  select count(*) into v_received
    from public.responses r
    join public.surveys s on s.id = r.survey_id
   where s.owner_id = v_uid and r.user_id <> v_uid and r.status = 'confirmed' and r.submitted_at >= v_start;
  v_areas := (v_responses > 0)::integer + (v_votes > 0)::integer + (v_daily > 0)::integer
           + (v_contents > 0)::integer + (v_worldcups > 0)::integer + (v_comments > 0)::integer;

  v_counts := jsonb_build_object('responses', v_responses, 'votes', v_votes, 'daily', v_daily, 'contents', v_contents,
                                 'worldcups', v_worldcups, 'comments', v_comments, 'surveys', v_surveys, 'badges', v_badges,
                                 'received', v_received);

  select jsonb_build_object('key', k, 'count', c) into v_top
    from (values ('responses', v_responses), ('votes', v_votes), ('daily', v_daily),
                 ('contents', v_contents), ('worldcups', v_worldcups), ('comments', v_comments)) as t(k, c)
   where c > 0
   order by c desc
   limit 1;

  -- 가장 많이 한 활동이 옛썰러(그 활동을 한 번이라도 한 사람) 중 상위 몇 %인지 (2026-12-11 결산 디자인)
  if v_top is not null then
    v_mine := (v_top->>'count')::integer;
    case v_top->>'key'
      when 'responses' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(*) as n from public.responses where status = 'confirmed' and submitted_at >= v_start and user_id is not null group by user_id) t;
      when 'votes' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(distinct post_id) as n from public.post_votes where created_at >= v_start group by user_id) t;
      when 'daily' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(*) as n from public.daily_answers where created_at >= v_start group by user_id) t;
      when 'contents' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(*) as n from public.content_plays where created_at >= v_start and user_id is not null group by user_id) t;
      when 'worldcups' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(*) as n from public.worldcup_plays where created_at >= v_start and user_id is not null group by user_id) t;
      when 'comments' then
        select greatest(1, ceil(100.0 * (count(*) filter (where t.n > v_mine) + 1) / nullif(count(*), 0)))::integer
        into v_top_pct
        from (select count(*) as n from public.comments where created_at >= v_start and author_id is not null and moderation not in ('removed', 'deleted') group by author_id) t;
      else
        v_top_pct := null;
    end case;
  end if;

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

  -- 첫 만남 (가입한 날)
  select (created_at at time zone 'Asia/Seoul')::date into v_joined from public.profiles where id = v_uid;

  -- 내 댓글이 받은 좋아요 (내가 누른 건 빼고)
  select count(*) into v_likes
    from public.comment_likes l
    join public.comments c on c.id = l.comment_id
   where c.author_id = v_uid and l.user_id <> v_uid and l.created_at >= v_start
     and c.moderation not in ('removed', 'deleted');

  -- 너의 원픽: 가장 최근 월드컵 우승 후보
  select jsonb_build_object('worldcup', w.title, 'name', c.name, 'image_path', c.image_path)
    into v_worldcup
    from public.worldcup_plays p
    join public.worldcups w on w.id = p.worldcup_id
    join public.worldcup_candidates c on c.id = p.winner_id
   where p.user_id = v_uid and p.created_at >= v_start
   order by p.created_at desc
   limit 1;

  -- 너의 원픽: 테스트 결과 (최근 2개)
  select jsonb_agg(jsonb_build_object('test', x.title, 'name', x.name, 'character', x.character))
    into v_tests
    from (
      select ct.title, r.name, r.character
        from public.content_plays p
        join public.contents ct on ct.id = p.content_id and ct.kind = 'test'
        join public.content_results r on r.id = p.result_id
       where p.user_id = v_uid and p.updated_at >= v_start
       order by p.updated_at desc
       limit 2
    ) x;

  v_short := (v_responses + v_votes + v_daily + v_contents) < public.point_rule('wrapped_min_actions');

  -- 칭호 (2026-12-09)
  -- 1) 선택 성향·다양함: 순서대로 처음 맞는 것 (분석형은 비교할 게 10개 이상, 공감은 나만 그래? 5개 이상일 때만)
  for v_t in select * from public.wrapped_titles where rule in ('minority', 'majority', 'relate', 'explorer') order by sort_order loop
    v_ok := case v_t.rule
      when 'minority' then v_compared >= 10 and v_minor_pct >= v_t.threshold
      when 'majority' then v_compared >= 10 and v_major_pct >= v_t.threshold
      when 'relate' then v_relate_n >= 5 and 100.0 * v_relate_agree / v_relate_n >= v_t.threshold
      when 'explorer' then v_areas >= v_t.threshold
      else false
    end;
    if v_ok then
      v_title := jsonb_build_object('code', v_t.code, 'name', v_t.name, 'emoji', v_t.emoji, 'description', v_t.description);
      exit;
    end if;
  end loop;

  -- 2) 활동이 조금이라도 쌓였으면(월드컵·댓글·설문 등록까지 합쳐 wrapped_min_actions 이상): 가장 두드러진 활동
  --    (내 횟수 ÷ 그 칭호의 기준 횟수가 가장 큰 것, 같으면 순서 앞). 월드컵만 많이 한 사람도 원픽 감별사를 받게
  if v_title is null and (v_responses + v_votes + v_daily + v_contents + v_worldcups + v_comments + v_surveys)
                         >= public.point_rule('wrapped_min_actions') then
    select jsonb_build_object('code', t.code, 'name', t.name, 'emoji', t.emoji, 'description', t.description)
      into v_title
      from public.wrapped_titles t
      join (values ('received', v_received), ('surveys', v_surveys), ('responses', v_responses), ('worldcups', v_worldcups),
                   ('votes', v_votes), ('daily', v_daily), ('contents', v_contents), ('comments', v_comments)) as a(rule, n)
        on a.rule = t.rule
     where a.n > 0 and t.threshold > 0
     order by a.n / t.threshold desc, t.sort_order
     limit 1;
  end if;

  -- 3) 기록이 적으면(또는 위에서 못 정하면): 새내기
  if v_title is null then
    select jsonb_build_object('code', t.code, 'name', t.name, 'emoji', t.emoji, 'description', t.description)
      into v_title
      from public.wrapped_titles t
     where t.rule = 'default'
     order by t.sort_order
     limit 1;
  end if;

  return jsonb_build_object(
    'available', true, 'open', v_open,
    'banner', v_today < v_open + public.point_rule('wrapped_banner_days')::integer,
    'semester', '2026 2학기',
    'nickname', (select nickname from public.profiles where id = v_uid),
    'short', v_short,
    'counts', v_counts, 'areas', v_areas, 'top_area', v_top, 'top_pct', v_top_pct,
    'surprise', v_surprise, 'common', v_common,
    'common_page', coalesce((v_common->>'pct')::integer >= public.point_rule('wrapped_common_page_pct'), false),
    'joined', v_joined, 'likes', v_likes,
    'pick_worldcup', v_worldcup, 'pick_tests', v_tests,
    'compared', v_compared, 'majority_pct', v_major_pct, 'minority_pct', v_minor_pct,
    'title', v_title
  );
end;
$$;

-- 확인: ok 가 나오면 정상 (값 확인은 앱에서)
select 'ok' as 결과;
