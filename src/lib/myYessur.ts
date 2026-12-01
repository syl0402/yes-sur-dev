// 나의 옛썰 화면이 함께 쓰는 아이콘·이름 (2026-12-14 나의 옛썰 디자인 docs/design/yessur-my-yessur-handoff)
// 아이콘은 칭호 아이콘(TitleIcon)과 같은 두 가지 색 세트. 흰 바탕 위에서는 tone="pastel"
import { colors } from "@/constants/theme";
import type { LibraryItem } from "@/lib/myCard";

// 카드 종류 (필터 칩 · 카드 아래 작은 글씨)
export type CardKind = "test" | "bingo" | "worldcup" | "vote" | "badge";

export const CARD_KIND_LABEL: Record<CardKind, string> = {
  test: "테스트",
  bingo: "빙고",
  worldcup: "옛썰대전",
  vote: "투표",
  badge: "배지",
};

// 카드 바꾸기 시트의 묶음 제목
export const CARD_GROUP_TITLE: Record<CardKind, string> = {
  test: "테스트 결과",
  bingo: "빙고 결과",
  worldcup: "옛썰대전 최애",
  vote: "투표 취향",
  badge: "배지",
};

export function cardKind(it: LibraryItem): CardKind {
  if (it.kind === "content") return it.sub === "bingo" ? "bingo" : "test";
  return it.kind;
}

// 배지 code → 칭호 아이콘 그림 (같은 활동이면 같은 그림)
const BADGE_GLYPH: Record<string, string> = {
  vote_30: "votes",
  daily_30: "daily",
  survey_create_1: "surveys",
  response_10: "responses",
  comment_10: "comments",
  worldcup_5: "worldcups",
  content_3: "contents",
  mission_all: "default",
};

export function badgeGlyph(code: string | null | undefined): string {
  return BADGE_GLYPH[code ?? ""] ?? "default";
}

// 카드 아이콘 그림 (테스트는 캐릭터 그림을 따로 쓴다)
export function cardGlyph(it: LibraryItem): string {
  const k = cardKind(it);
  if (k === "badge") return badgeGlyph(it.sub);
  if (k === "bingo") return "contents";
  if (k === "worldcup") return "worldcups";
  return "votes";
}

// 아이콘 뒤 동그라미 색: 테스트·투표 연파랑 · 빙고·배지 연연두 · 옛썰대전 크림 (HANDOFF 공통 규칙, 앱 테마 색)
export function cardCircle(k: CardKind): string {
  if (k === "bingo" || k === "badge") return colors.accentSoft;
  if (k === "worldcup") return colors.warningSoft;
  return colors.primaryFaint;
}

// 싱크로율 별명 (HANDOFF: 80 이상 · 60 이상 · 40 이상 · 그 아래)
export function syncNickname(pct: number): string {
  if (pct >= 80) return "거의 쌍둥이";
  if (pct >= 60) return "꽤 잘 통해요";
  if (pct >= 40) return "반반 친구";
  return "정반대 매력";
}

// 싱크로율 비교 항목 종류 → 아이콘 그림 · 동그라미 색
export function syncGlyph(src: string): { glyph: string; circle: string } {
  if (src === "daily") return { glyph: "daily", circle: colors.primaryFaint };
  if (src === "test") return { glyph: "contents", circle: colors.accentSoft };
  return { glyph: "votes", circle: colors.primaryFaint };
}
