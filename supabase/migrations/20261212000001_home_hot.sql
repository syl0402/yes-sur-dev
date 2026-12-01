-- 2026-12-12 홈 "HOT 커뮤니티" 전용 목록 (2026-12-01 피드백: 글이 하나만 나옴)
-- 원인: 홈은 커뮤니티 HOT(get_weekly_best, 투표+댓글 최소 기준 있음)에서 투표형만 골라 써서, 사람이 적을 땐 1개만 남음
-- 바꾼 것: 홈은 따로 — 최근 weekly_best_days일 안의 투표형 글(밸런스·나만 그래?·골라 줘)과 월드컵 중
--   참여 + 댓글 많은 순으로 home_hot_count개. 최소 기준 없음 (커뮤니티 탭 HOT 기준은 그대로)
-- 돌려주는 칸은 get_weekly_best와 같음 (options · counts는 내가 투표했거나 내 글일 때만 · 월드컵은 해 봤을 때 1·2위)

insert into public.point_rules (key, value, description) values
  ('home_hot_count', 3, '홈 HOT 커뮤니티: 보여 줄 투표 수 (최근 weekly_best_days일, 참여+댓글 많은 순, 최소 기준 없음)');

create or replace function public.get_home_hot()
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
           case when p.author_id = v_uid or exists (select 1 from public.post_votes mv where mv.post_id = p.id and mv.user_id = v_uid)
                then (select jsonb_agg((select count(*) from public.post_votes x where x.post_id = p.id and x.choice = i - 1) order by i)
                        from generate_subscripts(p.options, 1) as i) end as counts,
           (select min(mv.choice)::integer from public.post_votes mv where mv.post_id = p.id and mv.user_id = v_uid) as my_choice
      from public.posts p
     where p.moderation = 'visible'
       and p.created_at >= v_since
       and p.kind in ('balance', 'relate', 'pick')
       and not public.is_blocked_by(v_uid, p.author_id)
    union all
    select 'worldcup', w.id, 'worldcup', w.title, w.created_at,
           (select count(*) from public.worldcup_plays pl
             where pl.worldcup_id = w.id and pl.created_at >= v_since)::integer,
           (select count(*) from public.comments c
             where c.target_type = 'worldcup' and c.target_id = w.id and c.moderation = 'visible'
               and c.created_at >= v_since)::integer,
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
     where votes + comment_count > 0
     order by votes + comment_count desc, created_at desc
     limit public.point_rule('home_hot_count')::integer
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
revoke execute on function public.get_home_hot() from public, anon;
grant execute on function public.get_home_hot() to authenticated;

-- 확인: 3 이 나오면 정상
select value as 홈_HOT_개수 from public.point_rules where key = 'home_hot_count';
