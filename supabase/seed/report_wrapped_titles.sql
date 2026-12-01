-- 학기 결산 칭호 분포 (2026-11-30). SQL Editor에서 통째로 실행. 아무것도 바꾸지 않는다 (임시 표는 창을 닫으면 사라짐)
-- 한 사람씩 그 사람으로 결산을 계산해 칭호·장 수 재료를 모은다. 개인 정보(닉네임·이메일)는 남기지 않는다

drop table if exists tmp_wrapped;
create temp table tmp_wrapped (title text, emoji text, short boolean, compared integer, has_pick boolean, has_surprise boolean);

do $$
declare
  v_id uuid;
  v_w jsonb;
begin
  for v_id in select id from public.profiles loop
    perform set_config('request.jwt.claim.sub', v_id::text, true);
    perform set_config('request.jwt.claims', jsonb_build_object('sub', v_id)::text, true);
    v_w := public.get_my_wrapped();
    insert into tmp_wrapped values (
      v_w->'title'->>'name', v_w->'title'->>'emoji', (v_w->>'short')::boolean,
      coalesce((v_w->>'compared')::integer, 0),
      (v_w->'pick_worldcup') is not null and jsonb_typeof(v_w->'pick_worldcup') <> 'null'
        or coalesce(jsonb_array_length(nullif(v_w->'pick_tests', 'null'::jsonb)), 0) > 0,
      (v_w->'surprise') is not null and jsonb_typeof(v_w->'surprise') <> 'null'
    );
  end loop;
end;
$$;

-- 1) 칭호별 인원 (짧은 버전 = 기록이 적어 선택 비교 장이 빠진 사람)
select emoji || ' ' || title as 칭호,
       count(*) as 인원,
       round(100.0 * count(*) / sum(count(*)) over ())::integer as "비율%",
       count(*) filter (where short) as 짧은버전
  from tmp_wrapped
 group by title, emoji
 order by 인원 desc;
