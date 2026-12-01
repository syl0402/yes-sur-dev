// 나의 옛썰 9칸 카드 (2026-12-03 콘텐츠 확장 5단계). 서버 함수 20261203000001_my_card.sql
// 라이브러리는 서버가 내 기록에서 모아 주고, 사용자가 바꾼 칸만 서버에 저장한다. 나머지 칸은 여기서 자동 추천
import { supabase } from "@/lib/supabase";

export type LibraryKind = "content" | "badge" | "worldcup" | "vote";

export type LibraryItem = {
  key: string;
  kind: LibraryKind;
  // 빙고·테스트는 콘텐츠 종류(bingo/test), 배지는 배지 code (2026-12-14, 서버 20261214000001 전에는 없음)
  sub?: string | null;
  // 작은 글씨 (콘텐츠·월드컵 이름, "배지", 투표 질문)
  label: string;
  // 큰 글씨 (결과·배지·최애·"짜장파")
  name: string;
  emoji: string | null;
  // 결과 캐릭터 이름 (빙고·테스트)
  character: string | null;
  // 월드컵 후보 사진 경로
  image: string | null;
  at: string;
};

export const CARD_SLOTS = 9;

// 자동 추천 순서: 빙고·테스트 결과 → 배지 → 월드컵 최애 → 투표 취향 (같은 종류는 최근 것부터, 서버가 최근순으로 준다)
const AUTO_ORDER: LibraryKind[] = ["content", "badge", "worldcup", "vote"];

export const KIND_TITLES: Record<LibraryKind, string> = {
  content: "빙고·테스트 결과",
  badge: "배지",
  worldcup: "옛썰대전 최애",
  vote: "투표 취향",
};

export async function fetchMyCard(): Promise<{ library: LibraryItem[]; picks: { slot: number; key: string }[] }> {
  const { data, error } = await supabase.rpc("get_my_card");
  if (error) throw error;
  const d = data as { library: LibraryItem[] | null; picks: { slot: number; key: string }[] | null };
  return { library: d.library ?? [], picks: d.picks ?? [] };
}

// key null = 자동 추천으로 되돌리기
export async function setCardSlot(slot: number, key: string | null): Promise<void> {
  const { error } = await supabase.rpc("set_my_card_slot", { p_slot: slot, p_key: key });
  if (error) throw error;
}

// 9칸: 바꾼 칸은 그대로, 나머지는 자동 추천 순서대로 (이미 쓴 카드는 빼고). 모자라면 null(빈칸)
export function buildCard(
  library: LibraryItem[],
  picks: { slot: number; key: string }[],
): { item: LibraryItem | null; picked: boolean }[] {
  const byKey = new Map(library.map((it) => [it.key, it]));
  const slots: { item: LibraryItem | null; picked: boolean }[] = Array.from({ length: CARD_SLOTS }, () => ({
    item: null,
    picked: false,
  }));
  const used = new Set<string>();
  for (const p of picks) {
    const it = byKey.get(p.key);
    if (it && p.slot >= 0 && p.slot < CARD_SLOTS) {
      slots[p.slot] = { item: it, picked: true };
      used.add(it.key);
    }
  }
  const auto = AUTO_ORDER.flatMap((k) => library.filter((it) => it.kind === k && !used.has(it.key)));
  let next = 0;
  for (const s of slots) {
    if (s.item) continue;
    const it = auto[next++];
    if (!it) break;
    s.item = it;
  }
  return slots;
}
