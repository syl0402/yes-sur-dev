// 로그인하면 갈 곳 (2026-12-01 콘텐츠 공유 링크). 로그인 안 된 사람이 친구가 보낸 빙고·테스트 링크로 들어오면
// 그 주소를 잠깐 기억했다가, 로그인·가입을 마치면 홈 대신 그곳으로 보낸다. 30분이 지나면 잊는다
// 폰은 expo-sqlite localStorage(storage.native.ts), 웹은 브라우저 localStorage
const KEY = "yessur:return-to";
const TTL_MS = 30 * 60 * 1000;

// 기억할 주소: 빙고·테스트 화면 · 싱크로율 초대 (다른 화면은 지금처럼 홈으로)
export function isReturnable(path: string): boolean {
  return /^\/content\/\d+(\?from=[a-z0-9]{8})?$/.test(path) || /^\/sync\/join\?from=[a-z0-9]{8}$/.test(path) || path === "/wrapped";
}

export function saveReturnTo(path: string) {
  if (!isReturnable(path)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    // 저장이 안 되면 홈으로 간다 (지금과 같음)
  }
}

// 기억한 곳이 있는지만 본다 (지우지 않음)
export function peekReturnTo(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const { path, at } = JSON.parse(raw) as { path: string; at: number };
    return Date.now() - at < TTL_MS && isReturnable(path) ? path : null;
  } catch {
    return null;
  }
}

// 한 번 꺼내면 지운다. 없거나 오래됐으면 null
export function takeReturnTo(): string | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    localStorage.removeItem(KEY);
    const { path, at } = JSON.parse(raw) as { path: string; at: number };
    return Date.now() - at < TTL_MS && isReturnable(path) ? path : null;
  } catch {
    return null;
  }
}
