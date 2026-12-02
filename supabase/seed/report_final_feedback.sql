-- 최종 피드백 설문 지금까지 모인 내용 (2026-12-03). SQL Editor에서 통째로 실행. 읽기만 한다
-- 확정 응답만 · 질문마다 보기별 인원/평균/주관식. 누가 답했는지(닉네임·메일·응답 시각·응답 묶음)는 나오지 않는다
-- 주관식은 응답 순서를 알 수 없게 가나다순
with sv as (
  select id from public.surveys where title like '[최종 피드백]%' order by created_at desc limit 1
),
rs as (
  select r.id from public.responses r join sv on sv.id = r.survey_id where r.status = 'confirmed'
),
qs as (
  select q.id, q.sort_order, q.type, q.text from public.questions q join sv on sv.id = q.survey_id where not q.is_attention_check
),
an as (
  select a.* from public.answers a join rs on rs.id = a.response_id join qs on qs.id = a.question_id
),
nq as (
  select q.id, (select count(*) from an where an.question_id = q.id) as n from qs q
)
select 질문, 종류, 답, 인원, "비율%" from (
  select -1 as k, 0 as k2, '전체 확정 응답' as 질문, '' as 종류, '' as 답, (select count(*) from rs)::integer as 인원, null::integer as "비율%"
  union all
  select q.sort_order, o.sort_order, q.text, '객관식', o.text, c.n,
         case when nq.n > 0 then round(100.0 * c.n / nq.n)::integer end
    from qs q
    join nq on nq.id = q.id
    join public.question_options o on o.question_id = q.id
    cross join lateral (select count(*)::integer as n from an where an.question_id = q.id and o.id = any(an.option_ids)) c
  union all
  select q.sort_order, an.scale_value, q.text, '척도', an.scale_value || '점', count(*)::integer,
         round(100.0 * count(*) / max(nq.n))::integer
    from qs q join nq on nq.id = q.id join an on an.question_id = q.id
   where an.scale_value is not null
   group by q.sort_order, q.text, an.scale_value
  union all
  select q.sort_order, 900, q.text, '척도 평균', round(avg(an.scale_value), 1)::text, count(*)::integer, null
    from qs q join an on an.question_id = q.id
   where an.scale_value is not null
   group by q.sort_order, q.text
  union all
  select q.sort_order, 1000, q.text, case when q.type = 'text' then '주관식' else '기타 의견' end, an.text_value, null, null
    from qs q join an on an.question_id = q.id
   where nullif(btrim(an.text_value), '') is not null
) t
order by k, k2, 답;
