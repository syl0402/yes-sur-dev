// 학기 결산 Wrapped (2026-12-05 콘텐츠 확장). 서버 함수 20261205000001_wrapped.sql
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
  counts?: Record<WrappedArea | "surveys" | "badges", number>;
  top_area?: { key: WrappedArea; count: number } | null;
  surprise?: { question: string; choice: string; pct: number } | null;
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
  worldcups: { label: "월드컵", unit: "판", emoji: "🏆" },
  comments: { label: "댓글", unit: "개", emoji: "💬" },
};

export async function fetchMyWrapped(): Promise<Wrapped | null> {
  const { data, error } = await supabase.rpc("get_my_wrapped");
  if (error) return null;
  return data as Wrapped;
}
