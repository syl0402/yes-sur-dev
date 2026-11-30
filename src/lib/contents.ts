// 콘텐츠: 현실 빙고 · 유형 테스트 (2026-11-30 콘텐츠 확장, docs/content/콘텐츠-확장-기획.md)
// 서버 함수 20261130000001_contents.sql. 결과·점수·포인트는 서버가 정한다. 앱은 고른 것만 보낸다
import { supabase } from "@/lib/supabase";

export type ContentKind = "bingo" | "test";

// 목록 한 줄 (get_contents)
export type ContentItem = {
  id: number;
  kind: ContentKind;
  title: string;
  description: string | null;
  emoji: string | null;
  season: string | null;
  grid_size: number | null;
  // 홈 배너·NEW 기간인지
  featured: boolean;
  plays: number;
  played: boolean;
  my_result: string | null;
  // 아직 안 받았으면 받을 포인트, 받았으면 0
  reward: number;
};

// 하기 화면 (get_content). 테스트 보기가 어느 유형인지는 서버가 주지 않는다
export type ContentDetail = {
  id: number;
  kind: ContentKind;
  title: string;
  description: string | null;
  emoji: string | null;
  season: string | null;
  grid_size: number | null;
  played: boolean;
  items: { id: number; text: string; scene: string | null; options: { id: number; text: string }[] }[];
};

// 결과 (get_content_result · submit_content). hidden이면 다른 사람과 비교하는 숫자는 오지 않는다
export type ContentResult = {
  kind: ContentKind;
  title: string;
  season: string | null;
  grid_size: number | null;
  result: { key: string; name: string; tagline: string | null; traits: string[]; character: string | null } | null;
  score: number | null;
  lines: number | null;
  checked: number[];
  plays: number;
  min_count: number;
  hidden: boolean;
  // 빙고
  avg?: number;
  top_pct?: number;
  top?: { id: number; text: string; pct: number; mine: boolean }[];
  // 테스트
  same_pct?: number;
  types?: { key: string; name: string; pct: number }[];
  school: { plays: number; hidden: boolean; avg?: number | null; rank?: number | null; top_name?: string | null };
  // 제출 직후에만: 이번에 받은 포인트 (처음이면 금액, 아니면 0)
  awarded?: number;
};

// 앱이 보여 주는 콘텐츠 종류 (새 종류를 서버에 먼저 넣어도 화면이 생기기 전엔 숨긴다)
export const ENABLED_KINDS: ContentKind[] = ["bingo", "test"];

export const KIND_LABELS: Record<ContentKind, string> = {
  bingo: "빙고",
  test: "유형 테스트",
};

// 결과 캐릭터: 서버가 주는 이름 → 앱에 있는 그림 (없는 이름이면 기본 그림)
const CHARACTERS: Record<string, number> = {
  cheer: require("../../assets/images/characters/cheer.png"),
  study: require("../../assets/images/characters/study.png"),
  chef: require("../../assets/images/characters/chef.png"),
  coin: require("../../assets/images/characters/coin.png"),
  headset: require("../../assets/images/characters/headset.png"),
  phone: require("../../assets/images/characters/phone.png"),
  question: require("../../assets/images/characters/question.png"),
};

export function characterImage(key: string | null | undefined): number {
  return CHARACTERS[key ?? ""] ?? CHARACTERS.cheer;
}

export async function fetchContents(): Promise<ContentItem[]> {
  const { data, error } = await supabase.rpc("get_contents");
  if (error) throw error;
  return ((data as ContentItem[] | null) ?? []).filter((c) => ENABLED_KINDS.includes(c.kind));
}

export async function fetchContent(id: number): Promise<ContentDetail> {
  const { data, error } = await supabase.rpc("get_content", { p_id: id });
  if (error) throw error;
  return data as ContentDetail;
}

export async function fetchContentResult(id: number): Promise<ContentResult> {
  const { data, error } = await supabase.rpc("get_content_result", { p_id: id });
  if (error) throw error;
  return data as ContentResult;
}

// 빙고 {checked: [칸 id]} · 테스트 {choices: [보기 id]}
export async function submitContent(
  id: number,
  answers: { checked: number[] } | { choices: number[] },
): Promise<ContentResult> {
  const { data, error } = await supabase.rpc("submit_content", { p_id: id, p_answers: answers });
  if (error) throw error;
  return data as ContentResult;
}

// 친구에게 보내는 링크 (웹으로 열린다. 로그인·가입 뒤 이 콘텐츠로 바로 간다, src/lib/returnTo.ts)
// TODO(임시): 앱이 깔린 폰에서 앱으로 바로 열기(App Links)는 새 앱 빌드 때 · 정식 출시용 빌드 · app.json intentFilters
export const WEB_URL = "https://yessur.expo.app";

// code: 내 공유 코드 (받은 친구가 나와 싱크로율을 볼 수 있게, 2026-12-04)
export function contentLink(id: number, code?: string | null): string {
  return `${WEB_URL}/content/${id}${code ? `?from=${code}` : ""}`;
}

// 링크와 함께 보내는 문구
export function contentShareMessage(id: number, r: ContentResult, code?: string | null): string {
  const name = r.result?.name ?? "";
  if (r.kind === "bingo") {
    return `나 ${r.title} ${r.score ?? 0}칸, "${name}" 나옴 ㅋㅋ 너는 몇 칸? 👉 ${contentLink(id, code)}`;
  }
  return `${r.title} 해 봤는데 나 "${name}" 나옴 ㅋㅋ 너는? 👉 ${contentLink(id, code)}`;
}

// 빙고 화면 표시용: 완성된 줄에 든 칸 번호(0부터, 왼쪽 위 → 오른쪽 아래)와 줄 수. 실제 결과는 서버가 다시 계산한다
export function bingoLines(checked: Set<number>, n: number): { cells: Set<number>; lines: number } {
  const groups: number[][] = [];
  for (let r = 0; r < n; r++) groups.push(Array.from({ length: n }, (_, c) => r * n + c));
  for (let c = 0; c < n; c++) groups.push(Array.from({ length: n }, (_, r) => r * n + c));
  groups.push(Array.from({ length: n }, (_, i) => i * n + i));
  groups.push(Array.from({ length: n }, (_, i) => i * n + (n - 1 - i)));
  const cells = new Set<number>();
  let lines = 0;
  for (const g of groups) {
    if (g.every((i) => checked.has(i))) {
      lines++;
      g.forEach((i) => cells.add(i));
    }
  }
  return { cells, lines };
}
