// 한국어 조사 고르기 (닉네임 뒤 "은/는", "과/와", "이랑/랑"). 2026-12-14 나의 옛썰·싱크로율
// 한글이 아니면(영어 닉네임 등) 받침이 없는 쪽으로

function hasFinal(word: string): boolean {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0;
}

export function eunNeun(word: string): string {
  return word + (hasFinal(word) ? "은" : "는");
}

export function gwaWa(word: string): string {
  return word + (hasFinal(word) ? "과" : "와");
}

export function irang(word: string): string {
  return word + (hasFinal(word) ? "이랑" : "랑");
}
