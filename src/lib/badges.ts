// 배지 (2026-12-02 콘텐츠 확장 4단계). 서버 함수 20261202000001_badges.sql
// 활동 횟수만 · 포인트 없이 표시만. 배지 목록·목표 숫자는 서버 badges 표
import { supabase } from "@/lib/supabase";

export type NewBadge = { code: string; name: string; emoji: string; description: string };

export type MyBadge = NewBadge & {
  target: number;
  // 지금까지 횟수 (목표를 넘으면 목표로)
  count: number;
  // 받은 시각 (안 받았으면 null)
  earned_at: string | null;
};

// 새로 조건을 채운 배지를 받고, 이번에 새로 받은 것만 돌려준다 (실패하면 빈 목록: 보조 기능이라 조용히)
export async function claimNewBadges(): Promise<NewBadge[]> {
  const { data, error } = await supabase.rpc("claim_my_badges");
  if (error) return [];
  return (data as NewBadge[] | null) ?? [];
}

export async function fetchMyBadges(): Promise<MyBadge[]> {
  const { data, error } = await supabase.rpc("get_my_badges");
  if (error) throw error;
  return (data as MyBadge[] | null) ?? [];
}
