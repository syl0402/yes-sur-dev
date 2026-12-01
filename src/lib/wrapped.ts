// 학기 결산 Wrapped (2026-12-05 콘텐츠 확장). 서버 함수 20261205000001_wrapped.sql → 20261211000001_wrapped_v5.sql
// 평소에 숨겨 둔 학기 칭호·소수 의견 비율·대학생과 일치율을 여기서 처음 보여 준다. 열 때마다 서버가 지금까지 기록으로 계산
import { supabase } from "@/lib/supabase";

export type WrappedArea = "responses" | "votes" | "daily" | "contents" | "worldcups" | "comments";

export type Wrapped = {
  available: boolean;
  open: string;
  // 홈 배너 기간인지
  banner?: boolean;
  semester?: string;
  nickname?: string | null;
  // 기록이 적으면 짧은 버전
  short?: boolean;
  // received: 내 설문이 받은 응답 (2026-12-08)
  counts?: Record<WrappedArea | "surveys" | "badges" | "received", number>;
  top_area?: { key: WrappedArea; count: number } | null;
  // 가장 많이 한 활동이 그 활동을 한 사람 중 상위 몇 % (1~100, 2026-12-11). 앱은 50 넘으면 숨김
  top_pct?: number | null;
  surprise?: { question: string; choice: string; pct: number } | null;
  // 나만 그런 줄 알았지? (가장 많은 사람이 같이 고른 내 선택, 2026-12-06)
  common?: { question: string; choice: string; pct: number } | null;
  // 활동한 종류 수 (6가지 중)
  areas?: number;
  // 3차(2026-12-07): "나만 그런 줄 알았지?"를 따로 한 장으로 (같은 비율이 기준 이상)
  common_page?: boolean;
  // 공유 장 보조 기록: 가입한 날 · 내 댓글이 받은 좋아요
  joined?: string | null;
  likes?: number;
  // 너의 원픽: 최근 월드컵 우승 후보 · 테스트 결과(최근 2개)
  pick_worldcup?: { worldcup: string; name: string; image_path: string | null } | null;
  pick_tests?: { test: string; name: string; character: string | null }[] | null;
  compared?: number;
  majority_pct?: number | null;
  minority_pct?: number | null;
  title?: { code: string; name: string; emoji: string; description: string };
};

export const AREA_LABELS: Record<WrappedArea, { label: string; unit: string; emoji: string }> = {
  responses: { label: "설문 응답", unit: "개", emoji: "📝" },
  votes: { label: "커뮤니티 투표", unit: "번", emoji: "🗳️" },
  daily: { label: "오늘의 질문", unit: "번", emoji: "🔥" },
  contents: { label: "빙고·테스트", unit: "개", emoji: "📋" },
  worldcups: { label: "옛썰대전", unit: "판", emoji: "🏆" },
  comments: { label: "댓글", unit: "개", emoji: "💬" },
};

export async function fetchMyWrapped(): Promise<Wrapped | null> {
  const { data, error } = await supabase.rpc("get_my_wrapped");
  if (error) return null;
  return data as Wrapped;
}
