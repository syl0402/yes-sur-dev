// 앱에서 쓰는 아이콘 이름을 한 곳에 모은다.
// 디자인팀이 아이콘을 바꾸면 이 파일의 이름만 고치면 앱 전체에 반영된다.
// 아이콘 목록: https://icons.expo.fyi (Ionicons) · 피그마 시안 아이콘은 "fig-" (2026-11-10, 시안과 똑같은 그림)
import type Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";

import type { FigmaIconName } from "@/constants/figmaIcons";

// Ionicons 이름 또는 피그마 시안 그림("fig-", src/constants/figmaIcons.ts)
export type IconName = ComponentProps<typeof Ionicons>["name"] | FigmaIconName;

// 하단 탭
export const tabIcons = {
  home: "home-outline",
  surveys: "list-outline",
  community: "chatbubbles-outline",
  data: "bar-chart-outline",
  my: "person-outline",
} satisfies Record<string, IconName>;

// 홈 바로가기·설문 카드 (2026-10-31 디자인, 2026-11-10 피그마 홈 시안: 바로가기는 꽉 찬 아이콘 4칸)
export const homeIcons = {
  surveys: "fig-document",
  create: "fig-pen",
  data: "fig-poll",
  community: "fig-chat",
  // 추천 설문 카드의 올린 곳 (피그마 fa-solid:university)
  host: "fig-university",
  // 개인이 올린 설문 (피그마 bi:person-fill)
  person: "fig-person",
  // 포인트 알약 앞 동전 (피그마 ri:copper-coin-fill과 비슷한 모양)
  coin: "fig-coin",
  time: "time-outline",
  // 목록 카드 소요 시간 (꽉 찬 시계, 2026-11-09 피그마)
  timeFill: "fig-time",
  sparkle: "sparkles",
  // 포인트 카드 "이번 주" 앞 별 (피그마 star-filled)
  star: "fig-star",
} satisfies Record<string, IconName>;

// 비밀번호 보기 (2026-11-02)
export const passwordIcons = {
  show: "eye-outline",
  hide: "eye-off-outline",
} satisfies Record<string, IconName>;

// 화면 위쪽 뒤로 가기·나가기 (2026-11-03, "나가기" 글자 대신 화살표로 통일)
export const headerIcons = {
  // '<' 하나로 통일 (2026-11-14 온보딩 시안)
  back: "chevron-back",
  // 설문 응답 나가기 X (2026-11-12 설문 흐름 시안)
  close: "close",
} satisfies Record<string, IconName>;

// 마이 탭 바로가기 (2026-11-10, 이모지 → 아이콘)
export const myIcons = {
  feedback: "chatbubble-ellipses-outline",
  invite: "gift-outline",
  posts: "pencil-outline",
  partner: "briefcase-outline",
  forward: "chevron-forward",
  // 2026-11-14 마이 탭 시안: 도움 목록 (사용 안내 · 테스터 안내서)
  guide: "book-outline",
  testerGuide: "clipboard-outline",
} satisfies Record<string, IconName>;

// 홈 오른쪽 위 ☰ 메뉴 (2026-11-10, 푸망 방식: 앱 이동·서비스 안내)
export const menuIcons = {
  open: "fig-menu",
  close: "close-outline",
  home: "home-outline",
  search: "search-outline",
  about: "information-circle-outline",
  feedback: "chatbubble-ellipses-outline",
  partner: "briefcase-outline",
  terms: "document-text-outline",
  privacy: "shield-checkmark-outline",
  logout: "log-out-outline",
} satisfies Record<string, IconName>;

// 설문 등록 ② 문항 (2026-11-13 설문 흐름 시안): 답변 방식 · 문항 위/아래/복제/삭제
export const questionIcons = {
  single: "radio-button-on-outline",
  multi: "checkbox-outline",
  scale: "options-outline",
  text: "document-text-outline",
  shortText: "remove-outline",
  up: "chevron-up",
  down: "chevron-down",
  copy: "copy-outline",
  remove: "trash-outline",
  caret: "fig-caret",
} satisfies Record<string, IconName>;

// 웰컴 미션 (2026-11-12)
export const missionIcons = {
  check: "checkmark",
  lock: "lock-closed",
  gift: "gift",
  back: "chevron-back",
  close: "close",
  forward: "chevron-forward",
  // 미션 판 아래 "저녁 7시 미션 알림 받기" (2026-11-14)
  bell: "notifications",
} satisfies Record<string, IconName>;

// 화면 곳곳의 작은 표시 아이콘 (2026-11-10, 기능 이모지 → 선 아이콘)
export const uiIcons = {
  search: "fig-search",
  // 오른쪽 아래 둥근 "새로 쓰기" 버튼 (2026-11-10 피그마: + → 연필)
  write: "fig-pen",
  // 데이터 카드: 응답 수 앞 · 열람 알약 · 우리 학교 칩 (2026-11-10 피그마)
  responses: "fig-list",
  // 정렬 버튼 ▼ · 묶음 제목 오른쪽 › (2026-11-10 피그마)
  caretDown: "fig-caret",
  chevron: "fig-chevron",
  read: "fig-book",
  campus: "fig-school",
  // 오늘의 질문 팝업 "알림 받기" (2026-11-10)
  bell: "notifications-outline",
  bellOn: "notifications",
  // 설문 탭 "내 설문" 칩
  mine: "person",
  gift: "fig-gift",
  streak: "flame",
  alert: "alert-circle-outline",
  admin: "construct-outline",
  chart: "bar-chart-outline",
  // 설문 상세·응답 (2026-11-12 설문 흐름 시안): 인증 단체 · 응답 대상 · 결과 공개 안내 · 고른 보기 체크
  verified: "checkmark-circle",
  audience: "people-outline",
  privacy: "shield-checkmark-outline",
  check: "checkmark",
  // 데이터 허브 열람 전 잠긴 인사이트·문항 결과 (2026-11-14)
  lock: "lock-closed",
  insight: "bulb-outline",
  // 결과 화면 아래 고정 바 [출처] [공유] (2026-11-14)
  cite: "copy-outline",
  share: "share-social-outline",
} satisfies Record<string, IconName>;

// 결과 "핵심 인사이트" 아이콘 (2026-11-10, 이모지 → 선 아이콘). 키는 인사이트 문장을 만드는 쪽의 이모지
export const insightIcons: Record<string, IconName> = {
  "💡": "bulb-outline",
  "⚖️": "git-compare-outline",
  "🔍": "search-outline",
  "⭐": "star-outline",
  "📉": "trending-down-outline",
};

// 데이터 결과 스크랩 (2026-11-10, ★ 저장 → 스크랩)
export const bookmarkIcons = {
  on: "fig-bookmark",
  off: "bookmark-outline",
} satisfies Record<string, IconName>;

// 월드컵 (2026-11-14 커뮤니티 시안): 고른 카드 체크 · 결과 시상대 트로피 · 이전 선택 되돌리기
export const worldcupIcons = {
  check: "checkmark",
  trophy: "trophy",
  undo: "arrow-undo",
} satisfies Record<string, IconName>;

// 댓글 (2026-11-14 커뮤니티 시안): 더보기 · 보내기 · 답글 그만 · 카드 아랫줄 참여 수 · 댓글 수
export const commentIcons = {
  more: "ellipsis-horizontal",
  send: "arrow-up",
  close: "close",
  people: "people-outline",
  chat: "chatbubble-outline",
  // 홈 오늘의 질문 BEST 댓글 좋아요 수 (2026-12-10)
  like: "heart",
} satisfies Record<string, IconName>;

// 의견 보내기 화면 캡처 첨부 (2026-11-14 마이 탭 시안)
export const feedbackIcons = {
  image: "image-outline",
  remove: "close",
} satisfies Record<string, IconName>;

// 가입 후 사용 안내 그림 (2026-11-14 온보딩 시안)
export const guideIcons = {
  forward: "chevron-forward",
  unlock: "lock-open",
  heart: "heart-outline",
  heartOn: "heart",
  close: "close",
  bell: "notifications",
} satisfies Record<string, IconName>;

// 학기 결산 (2026-12-11 결산 디자인): 자세한 기록 6칸 · 좋아요 · 닫기
export const wrappedIcons = {
  responses: "list",
  votes: "stats-chart",
  daily: "sunny",
  contents: "grid",
  worldcups: "trophy",
  comments: "chatbubble-ellipses",
  heart: "heart",
  close: "close",
} satisfies Record<string, IconName>;

// 나의 옛썰 · 싱크로율 (2026-12-14 나의 옛썰 디자인)
export const myYessurIcons = {
  share: "share-outline",
  edit: "pencil",
  link: "link",
  close: "close",
  check: "checkmark",
  heart: "heart",
  forward: "chevron-forward",
} satisfies Record<string, IconName>;
