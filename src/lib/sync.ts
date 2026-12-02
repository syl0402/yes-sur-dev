// 친구 싱크로율 (2026-12-04 콘텐츠 확장 6단계). 서버 함수 20261204000001_friend_sync.sql
// 링크(…?from=코드)로 연결 → 둘 다 답한 빙고·테스트·투표·오늘의 질문이 같은지 비교. 둘이 같은 답일 때만 그 답을 보여 준다 (다른 답은 서버가 안 보냄)
import { WEB_URL } from "@/lib/contents";
import { supabase } from "@/lib/supabase";

export type Sync = {
  id: number;
  nickname: string;
  common: number;
  same: number;
  // 같이 답한 게 적으면 null
  pct: number | null;
  min_common: number;
  // 2026-12-14: 같은 선택은 둘이 고른 답, 갈린 선택은 내 답만 (상대 답은 서버가 보내지 않음). 빙고 칸은 목록에서 빠짐
  same_items?: SyncSame[];
  diff_items?: SyncDiff[];
  // false = 새 안내 전에 연결한 사이: 답과 질문 목록이 오지 않는다 (%와 개수만)
  answers_ok?: boolean;
  // 목록(get_my_syncs)에서만: 같이 고른 것 2개
  same_top?: SyncSame[];
};

export type SyncSame = { src: string; question: string; answer: string | null };
export type SyncDiff = { src: string; question: string; mine: string | null };

export type ShareOwner = { nickname: string; is_me: boolean; sync_id: number | null };

// 내 공유 코드는 한 번 받으면 앱이 켜져 있는 동안 다시 묻지 않는다
let myCode: string | null = null;

export async function getMyShareCode(): Promise<string | null> {
  if (myCode) return myCode;
  const { data, error } = await supabase.rpc("get_my_share_code");
  if (error) return null;
  myCode = data as string;
  return myCode;
}

// 링크의 코드 주인 (없는 코드면 null)
export async function fetchShareOwner(code: string): Promise<ShareOwner | null> {
  const { data, error } = await supabase.rpc("get_share_owner", { p_code: code });
  if (error) return null;
  return (data as ShareOwner | null) ?? null;
}

export async function connectSync(code: string): Promise<number> {
  // 연결 화면에서 "같은 답은 서로 보여요" 안내를 본 뒤 부른다. 서버가 옛 버전이면(PGRST202) 코드만 보낸다
  let { data, error } = await supabase.rpc("connect_sync", { p_code: code, p_show_answers: true });
  if (error?.code === "PGRST202") ({ data, error } = await supabase.rpc("connect_sync", { p_code: code }));
  if (error) throw error;
  return data as number;
}

export async function fetchSync(id: number): Promise<Sync> {
  const { data, error } = await supabase.rpc("get_sync", { p_id: id });
  if (error) throw error;
  return data as Sync;
}

export async function fetchMySyncs(): Promise<Sync[]> {
  const { data, error } = await supabase.rpc("get_my_syncs");
  if (error) throw error;
  return (data as Sync[] | null) ?? [];
}

export async function removeSync(id: number): Promise<void> {
  const { error } = await supabase.rpc("remove_sync", { p_id: id });
  if (error) throw error;
}

// 싱크로율만 보자고 보내는 링크 (빙고·테스트 없이, 2026-12-01). 웹으로 열리고 로그인 뒤 연결 화면으로
export function syncInviteMessage(code: string): string {
  return `나랑 옛썰 취향 싱크로율 볼래? 👉 ${WEB_URL}/sync/join?from=${code}`;
}

// 링크의 코드 모양 확인 (소문자·숫자 8자)
export function isShareCode(v: unknown): v is string {
  return typeof v === "string" && /^[a-z0-9]{8}$/.test(v);
}
