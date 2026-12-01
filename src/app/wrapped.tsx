// ys-156 학기 결산 · F-706
// 2026-12-11 결산 디자인 반영 (docs/design/yessur-home-wrapped-handoff Mix.dc.html, 사용자 결정 12/01)
//   장마다 다른 바탕 · 화면 오른쪽(70%)을 누르면 다음, 왼쪽(30%)은 이전 · 위 진행 막대 + 닫기
//   2026-12-11 사용자 요청 "인스타 스토리처럼": 화면 끝까지(상태 표시줄까지) 바탕색 · 보기만 하는 장은 막대가 차오르며 6초 뒤 저절로 다음
//   꾹 누르고 있으면 멈춤 · 퀴즈·선물 상자·공유 장은 저절로 넘어가지 않음 (누를 때까지 기다림) · 동작 줄이기면 저절로 넘김 없음
//   인트로 → 함께한 이야기 → (너의 원픽) → 가장 의외였던 선택(퀴즈) → 나 vs 대학생 전체 → (나만 그런 줄 알았지?) → 칭호(선물 상자) → 공유
//   선택 장은 하나만: 원픽(월드컵·테스트 기록) 우선, 없고 공감 비율이 높으면 공감 장. 기록이 적으면(short) 비교 장을 빼고 첫 투표 버튼
//   답·퀴즈는 절대 자동으로 넘어가지 않는다. 칭호 장에서 다음을 누르면 먼저 공개
// 계산은 모두 서버 (get_my_wrapped, 마지막 20261211000001_wrapped_v5.sql)
import { Image } from "expo-image";
import { Stack, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Switch,
  View,
  type GestureResponderEvent,
  useWindowDimensions,
} from "react-native";
import Animated, {
  Easing,
  FadeInDown,
  ZoomIn,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path } from "react-native-svg";

import AppIcon from "@/components/AppIcon";
import {
  ShareWrapped,
  type WrappedShare,
} from "@/components/share/CommunityShareCards";
import SharePreviewSheet from "@/components/share/SharePreviewSheet";
import Button from "@/components/ui/Button";
import Confetti from "@/components/ui/Confetti";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import TitleIcon, { Sparkle } from "@/components/wrapped/TitleIcon";
import { wrappedIcons } from "@/constants/icons";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { contentImageUrl } from "@/lib/contentImage";
import { WEB_URL, characterImage } from "@/lib/contents";
import { formatDate } from "@/lib/format";
import { showNotice } from "@/lib/notice";
import { supabase } from "@/lib/supabase";
import {
  AREA_LABELS,
  type Wrapped,
  type WrappedArea,
  fetchMyWrapped,
} from "@/lib/wrapped";

// 결과 이미지 공유(화면 찍기)는 폰 앱에서만 된다 (웹은 링크)
const CAN_SHARE_IMAGE = Platform.OS !== "web";
const AREAS: WrappedArea[] = [
  "responses",
  "votes",
  "daily",
  "contents",
  "worldcups",
  "comments",
];
// "상위 n%" 줄은 이 안일 때만 (HANDOFF: 상위 50% 밖이면 빼기)
const TOP_PCT_MAX = 50;
// 보기만 하는 장이 저절로 넘어가기까지 (인스타 스토리처럼)
const STORY_MS = 6000;
// 결산 카드 안 기준 판 (디자인 390 너비 · 9:16). 카드 크기에 맞춰 통째로 줄이거나 늘린다
const CANVAS_W = 390;
const CANVAS_H = Math.round((CANVAS_W * 16) / 9);
// 카드 아래 얇은 줄 높이
const FOOTER_H = 52;

type Page =
  | "intro"
  | "story"
  | "pick"
  | "surprise"
  | "majority"
  | "common"
  | "title"
  | "share";

// 장마다 바탕 · 어두운 바탕인지(진행 막대·닫기 색)
const PAGE_BG: Record<Page, { bg: string; dark: boolean }> = {
  intro: { bg: colors.primary, dark: true },
  story: { bg: colors.onAccent, dark: true },
  pick: { bg: colors.accent, dark: false },
  surprise: { bg: colors.background, dark: false },
  majority: { bg: colors.primary, dark: true },
  common: { bg: colors.primarySoft, dark: false },
  title: { bg: colors.onAccent, dark: true },
  share: { bg: colors.primary, dark: true },
};

// 저절로 넘어가는 장 (퀴즈·선물 상자·공유는 사람이 누를 때까지)
const AUTO_PAGES: Page[] = ["intro", "story", "pick", "majority", "common"];

// 희귀했던 선택 퀴즈: 진짜 % + 그럴듯한 가짜 2개 (항상 같은 보기가 나오게 계산으로)
function quizOptions(pct: number): number[] {
  const a = pct < 50 ? Math.min(95, pct + 27) : Math.max(3, pct - 25);
  const b = pct < 50 ? Math.min(97, pct + 51) : Math.max(1, pct - 45);
  return [...new Set([pct, a, b])].sort((x, y) => x - y);
}

// 받침 있으면 "은", 없으면 "는" (투표는 · 질문은)
function topic(word: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return code >= 0 && code <= 11171 && code % 28 !== 0 ? "은" : "는";
}

export default function WrappedScreen() {
  // undefined = 불러오는 중, null = 못 불러옴
  const [w, setW] = useState<Wrapped | null | undefined>(undefined);
  const [school, setSchool] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetchMyWrapped(),
      supabase.from("profiles").select("universities(name)").maybeSingle(),
    ]).then(([data, { data: p }]) => {
      if (!alive) return;
      setW(data);
      const uni = p?.universities as
        { name: string } | { name: string }[] | null | undefined;
      setSchool((Array.isArray(uni) ? uni[0]?.name : uni?.name) ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);

  if (w === undefined) {
    return (
      <View style={[styles.center, { backgroundColor: colors.primary }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ActivityIndicator color={colors.onPrimary} />
      </View>
    );
  }
  if (w === null || !w.available || !w.counts || !w.title) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "학기 결산" }} />
        <EmptyState
          title="아직 결산이 열리지 않았어요"
          message={
            w?.open
              ? `${formatDate(w.open)}에 열려요.`
              : "잠시 후 다시 시도해 주세요."
          }
          emoji="🎁"
        />
      </View>
    );
  }

  return (
    <WrappedStory w={w} counts={w.counts} title={w.title} school={school} />
  );
}

type Counts = NonNullable<Wrapped["counts"]>;
type Title = NonNullable<Wrapped["title"]>;

function WrappedStory({
  w,
  counts,
  title,
  school,
}: {
  w: Wrapped;
  counts: Counts;
  title: Title;
  school: string | null;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const [page, setPage] = useState(0);
  const [withName, setWithName] = useState(true);
  const [sharing, setSharing] = useState(false);
  // 퀴즈에서 고른 % (null = 아직)
  const [guess, setGuess] = useState<number | null>(null);
  // 칭호 장: 선물 상자를 열었는지
  const [revealed, setRevealed] = useState(false);
  // 꾹 누르고 있는 동안 멈춤
  const [held, setHeld] = useState(false);
  // 지금 장의 진행 막대 (0~1)
  const progress = useSharedValue(0);

  const name = w.nickname ?? "옛썰러";
  const semester = w.semester ?? "이번 학기";
  const hasPick = !!(w.pick_worldcup || w.pick_tests?.length);
  const commonPage = !w.short && !!w.common && !!w.common_page && !hasPick;
  const pages: Page[] = ["intro", "story"];
  if (hasPick) pages.push("pick");
  if (!w.short && w.surprise) pages.push("surprise");
  if (!w.short && (w.majority_pct != null || (w.common && !commonPage)))
    pages.push("majority");
  if (commonPage) pages.push("common");
  pages.push("title", "share");
  const current = pages[Math.min(page, pages.length - 1)];
  const look = PAGE_BG[current];

  const go = (d: number) => {
    if (current === "title" && d > 0 && !revealed) {
      setRevealed(true);
      return;
    }
    progress.set(0);
    setPage((p) => Math.max(0, Math.min(pages.length - 1, p + d)));
  };
  // 화면 왼쪽 30%는 이전, 나머지는 다음 (버튼·퀴즈 등은 각자 먼저 받는다)
  const onTap = (e: GestureResponderEvent) =>
    go(e.nativeEvent.pageX < width * 0.3 ? -1 : 1);

  const total = pages.length;
  const auto = AUTO_PAGES.includes(current) && !reduce && page < total - 1;
  const advance = useCallback(() => {
    progress.set(0);
    setPage((p) => Math.min(total - 1, p + 1));
  }, [progress, total]);

  // 지금 장에서 남은 비율 (1 = 처음부터). 장이 바뀌면 처음부터
  const remain = useRef(1);
  useEffect(() => {
    remain.current = 1;
  }, [page]);

  // 보기만 하는 장: 막대가 차오르고 다 차면 다음 장. 누르고 있으면 그 자리에서 멈췄다가 떼면 남은 만큼
  useEffect(() => {
    if (!auto) return;
    if (held) {
      cancelAnimation(progress);
      remain.current = Math.max(0.05, 1 - progress.get());
      return;
    }
    progress.set(1 - remain.current);
    progress.set(
      withTiming(
        1,
        { duration: remain.current * STORY_MS, easing: Easing.linear },
        (done) => {
          if (done) runOnJS(advance)();
        },
      ),
    );
    return () => cancelAnimation(progress);
  }, [auto, held, page, progress, advance]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));

  // 웹(휴대폰 브라우저): 맨 위 상태 표시줄 칸도 장 바탕색으로 (theme-color · body 바탕)
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const meta =
      document.querySelector('meta[name="theme-color"]') ??
      document.head.appendChild(document.createElement("meta"));
    meta.setAttribute("name", "theme-color");
    const before = {
      theme: meta.getAttribute("content"),
      body: document.body.style.backgroundColor,
    };
    meta.setAttribute("content", colors.storyBackdrop);
    document.body.style.backgroundColor = colors.storyBackdrop;
    return () => {
      if (before.theme) meta.setAttribute("content", before.theme);
      else meta.removeAttribute("content");
      document.body.style.backgroundColor = before.body;
    };
  }, []);

  const top = w.top_area ? AREA_LABELS[w.top_area.key] : null;
  const topPct =
    w.top_pct != null && w.top_pct <= TOP_PCT_MAX ? w.top_pct : null;
  const topLine =
    top && topPct
      ? `특히 ${top.label}${topic(top.label)} 옛썰러 상위 ${topPct}%`
      : null;

  const shareData: WrappedShare = {
    semester,
    heading: withName ? name : "나",
    code: title.code,
    title: title.name,
    description: title.description,
    stats: [
      ...(w.top_area && top
        ? [
            {
              value: `${w.top_area.count}${top.unit}`,
              label: top.label,
              top: true,
            },
          ]
        : []),
      ...(["responses", "votes"] as const)
        .filter((a) => a !== w.top_area?.key)
        .map((a) => ({
          value: `${counts[a]}${AREA_LABELS[a].unit}`,
          label: AREA_LABELS[a].label,
          top: false,
        })),
      { value: `${w.likes ?? 0}개`, label: "받은 좋아요", top: false },
    ].slice(0, 3),
    topLine: topLine ? `${topLine}였어요` : null,
    who: [withName ? name : null, school].filter(Boolean).join(" · "),
  };

  const shareLink = async () => {
    const message = `이번 학기 나는 "${title.name}"래 ㅋㅋ 너는 어떤 옛썰러였어? 👉 ${WEB_URL}/wrapped`;
    try {
      await Share.share({ message });
      supabase.rpc("log_share", { p_kind: "content" }).then(() => undefined);
    } catch {
      showNotice("링크를 보내지 못했어요", message);
    }
  };

  const render = (p: Page): ReactNode => {
    switch (p) {
      case "intro":
        return (
          <>
            <View style={styles.ring} />
            <Rise i={1}>
              <Text style={styles.kicker}>YES SUR WRAPPED · {semester}</Text>
            </Rise>
            <Rise i={2}>
              <Text style={[styles.big, styles.onDark]}>
                이번 학기,{"\n"}네 선택이 말해 주는{"\n"}
                <Text style={[styles.big, styles.lime]}>{name}</Text>의 모습은?
              </Text>
            </Rise>
            <Rise i={3}>
              <Text style={[styles.hintDark, styles.left]}>
                화면을 눌러서 넘겨 보세요 · 꾹 누르면 멈춰요
              </Text>
            </Rise>
            <Rise i={4} style={styles.introCharWrap}>
              <View style={styles.bubble}>
                <Text style={styles.bubbleText}>안녕! 결산 보러 왔구나</Text>
              </View>
              <Image
                source={characterImage("cheer")}
                style={styles.introChar}
                contentFit="contain"
              />
            </Rise>
            <Deco
              size={24}
              color={colors.accent}
              style={{ left: 36, bottom: 210 }}
            />
            <Deco
              size={14}
              color={colors.onPrimary}
              style={{ right: 40, top: 160 }}
            />
          </>
        );
      case "story": {
        const stats = [
          { value: counts.responses, unit: "개", label: "응답한 설문" },
          counts.received
            ? {
                value: counts.received,
                unit: "개",
                label: "내 설문이 받은 응답",
              }
            : { value: counts.daily, unit: "번", label: "오늘의 질문" },
          { value: counts.votes, unit: "번", label: "커뮤니티 투표" },
        ].sort((a, b) => b.value - a.value);
        return (
          <>
            <Rise i={1}>
              <Chip label="함께한 이야기" dark />
            </Rise>
            <Rise i={2}>
              <Text style={[styles.h2, styles.onDark]}>
                이번 학기, 너는 얼마나{"\n"}많은 이야기를 나눴을까?
              </Text>
            </Rise>
            <View style={styles.bubbles}>
              {stats.map((s, i) => (
                <Pop
                  key={s.label}
                  delay={400 + i * 300}
                  style={[styles.statCircle, CIRCLES[i]]}
                >
                  <Text
                    style={[styles.statValue, { fontSize: CIRCLE_FONT[i] }]}
                  >
                    {s.value}
                    <Text style={styles.statUnit}>{s.unit}</Text>
                  </Text>
                  <Text style={styles.statLabel}>{s.label}</Text>
                </Pop>
              ))}
              {stats[0].value > 0 && (
                <Pop delay={1200} style={styles.mostTag}>
                  <Text style={styles.mostTagText}>제일 많이!</Text>
                </Pop>
              )}
            </View>
            {topLine && (
              <Rise i={5} style={styles.topCard}>
                <Image
                  source={characterImage("cheer")}
                  style={styles.topCardChar}
                  contentFit="contain"
                />
                <Text style={styles.topCardText}>
                  특히 {top?.label}
                  {top ? topic(top.label) : ""}
                  {"\n"}옛썰러{" "}
                  <Text style={[styles.topCardText, styles.blue]}>
                    상위 {topPct}%
                  </Text>
                  였어!
                </Text>
              </Rise>
            )}
            <Deco
              size={18}
              color={colors.accent}
              style={{ right: 36, top: 250 }}
            />
          </>
        );
      }
      case "pick": {
        const wc = w.pick_worldcup;
        const img = contentImageUrl(wc?.image_path);
        return (
          <>
            <Rise i={1}>
              <Chip label="너의 원픽" />
            </Rise>
            <Rise i={2}>
              <Text style={styles.h2}>
                이번 학기 네 마음을{"\n"}사로잡은 건...
              </Text>
            </Rise>
            {wc && (
              <Rise i={3} style={styles.polaroid}>
                <Tape
                  color={colors.primaryMuted}
                  style={{ left: "35%", top: -12 }}
                />
                {img ? (
                  <Image
                    source={{ uri: img }}
                    style={styles.polaroidImage}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.polaroidImage, styles.polaroidEmpty]}>
                    <Text style={styles.polaroidInitial}>
                      {wc.name.slice(0, 1)}
                    </Text>
                  </View>
                )}
                <Text style={styles.polaroidName}>{wc.name}</Text>
                <Text style={styles.polaroidSub} numberOfLines={1}>
                  옛썰대전 · {wc.worldcup} · 최종 우승
                </Text>
              </Rise>
            )}
            {!!w.pick_tests?.length && (
              <>
                <Rise i={4}>
                  <Text style={styles.pickLead}>
                    {wc ? "그리고 테스트가 말한 너는" : "테스트가 말한 너는"}
                  </Text>
                </Rise>
                <Rise i={5} style={styles.testGrid}>
                  {w.pick_tests.map((t) => (
                    <View key={t.test} style={styles.testCard}>
                      <Image
                        source={characterImage(t.character)}
                        style={styles.testChar}
                        contentFit="contain"
                      />
                      <View style={styles.flex}>
                        <Text style={styles.testName} numberOfLines={1}>
                          {t.name}
                        </Text>
                        <Text style={styles.testTitle} numberOfLines={1}>
                          {t.test}
                        </Text>
                      </View>
                    </View>
                  ))}
                </Rise>
              </>
            )}
            <Deco
              size={18}
              color={colors.onPrimary}
              style={{ right: 34, top: 140 }}
            />
          </>
        );
      }
      case "surprise": {
        const s = w.surprise;
        if (!s) return null;
        return (
          <>
            <Rise i={1}>
              <Chip label="너의 가장 의외였던 선택" light />
            </Rise>
            <Rise i={2} style={styles.quoteCard}>
              <Tape color={colors.accent} style={{ right: 30, top: -12 }} />
              <Text style={styles.quote}>“{s.question}”</Text>
              <View style={styles.myPick}>
                <Text style={styles.myPickText}>내 선택 · {s.choice}</Text>
              </View>
            </Rise>
            <Rise i={3}>
              <Text style={styles.h2}>
                이 답을 고른 사람은{"\n"}몇 %였을까?
              </Text>
            </Rise>
            <Rise i={4} style={styles.quiz}>
              {quizOptions(s.pct).map((q) => {
                const done = guess !== null;
                const right = done && q === s.pct;
                const wrong = done && q === guess && q !== s.pct;
                return (
                  <Pressable
                    key={q}
                    onPress={() => guess === null && setGuess(q)}
                    disabled={done}
                    style={[
                      styles.quizOption,
                      right && styles.quizRight,
                      wrong && styles.quizWrong,
                    ]}
                  >
                    <Text style={[styles.quizText, right && styles.onDark]}>
                      {q}%
                    </Text>
                    <Text style={[styles.quizTag, right && styles.onDark]}>
                      {right ? "정답!" : wrong ? "아쉽!" : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </Rise>
            {guess !== null && (
              <Animated.View entering={ZoomIn.duration(400)}>
                <Text style={styles.result}>
                  이 답을 고른 옛썰러는{" "}
                  <Text style={[styles.result, styles.blue]}>{s.pct}%</Text>
                </Text>
                <Text style={styles.resultSub}>
                  남들과 조금 다른 취향이었네!
                </Text>
              </Animated.View>
            )}
          </>
        );
      }
      case "majority":
        return (
          <>
            <Rise i={1}>
              <Chip label="나 vs 대학생 전체" dark />
            </Rise>
            {w.majority_pct != null && (
              <>
                <Rise i={2}>
                  <Text style={[styles.h3, styles.onDark]}>
                    네 선택 중 다수 의견과 같았던 건
                  </Text>
                </Rise>
                <Rise i={3}>
                  <Text style={styles.huge}>
                    {w.majority_pct}
                    <Text style={styles.hugeUnit}>%</Text>
                  </Text>
                  <View style={styles.barTrack}>
                    <View
                      style={[styles.barFill, { width: `${w.majority_pct}%` }]}
                    />
                  </View>
                </Rise>
                <Rise i={4}>
                  <Text style={[styles.h3, styles.onDark]}>
                    {w.majority_pct >= 60
                      ? "생각보다 대중픽 취향일지도?"
                      : w.majority_pct <= 40
                        ? "확실히 남다른 취향이에요"
                        : "딱 반반, 균형 잡힌 취향"}
                  </Text>
                </Rise>
              </>
            )}
            {w.common && !commonPage && (
              <Rise i={5} style={styles.commonCard}>
                <Text style={styles.commonKicker}>나만 그런 줄 알았지?</Text>
                <Text style={styles.commonBody}>
                  “{w.common.question}”에 “{w.common.choice}”를 고른 너.
                  옛썰러의{" "}
                  <Text style={[styles.commonBody, styles.blueStrong]}>
                    {w.common.pct}%
                  </Text>
                  도 같은 생각이었어요.
                </Text>
              </Rise>
            )}
            <Deco
              size={22}
              color={colors.accent}
              style={{ right: 30, top: 200 }}
            />
          </>
        );
      case "common": {
        const c = w.common;
        if (!c) return null;
        const filled = Math.round(c.pct / 10);
        return (
          <>
            <Rise i={1}>
              <Chip label="나만 그런 줄 알았지?" light />
            </Rise>
            <Rise i={2} style={styles.quoteCard}>
              <Tape
                color={colors.primaryMuted}
                style={{ left: 30, top: -12 }}
              />
              <Text style={styles.quote}>“{c.question}”</Text>
              <View style={styles.myPick}>
                <Text style={styles.myPickText}>{c.choice}</Text>
              </View>
            </Rise>
            <Rise i={3}>
              <Text style={styles.commonLabel}>같은 생각이었던 옛썰러</Text>
              <Text style={[styles.huge, styles.blue]}>
                {c.pct}
                <Text style={[styles.hugeUnit, styles.blue]}>%</Text>
              </Text>
            </Rise>
            <Rise i={4} style={styles.people}>
              {Array.from({ length: 10 }, (_, i) => (
                <Person
                  key={i}
                  color={i < filled ? colors.primary : colors.onPrimaryMuted}
                />
              ))}
            </Rise>
            <Rise i={5}>
              <Text style={styles.h3}>사실 다들 그렇게 생각하고 있었어요</Text>
            </Rise>
          </>
        );
      }
      case "title":
        return (
          <>
            <Drum />
            <Text style={[styles.h1, styles.onDark, styles.centerText]}>
              이번 학기의 너는!
            </Text>
            {revealed ? (
              <>
                <Confetti height={460} />
                <Animated.View
                  entering={ZoomIn.duration(500)}
                  style={styles.titleCard}
                >
                  <Tape
                    color={colors.accent}
                    style={{
                      left: 40,
                      top: -12,
                      transform: [{ rotate: "-4deg" }],
                    }}
                  />
                  <Tape
                    color={colors.primaryMuted}
                    style={{
                      right: 36,
                      top: -10,
                      transform: [{ rotate: "5deg" }],
                    }}
                  />
                  <TitleIcon code={title.code} size={56} box={88} />
                  <Text style={styles.titleName}>{title.name}</Text>
                  <Text style={styles.titleDesc}>{title.description}</Text>
                  <Image
                    source={characterImage("cheer")}
                    style={styles.titleChar}
                    contentFit="contain"
                  />
                </Animated.View>
              </>
            ) : (
              <View style={styles.giftWrap}>
                <Gift onPress={() => setRevealed(true)} />
                <Text style={styles.hintDark}>상자를 눌러서 열어 봐</Text>
              </View>
            )}
            <Deco
              size={20}
              color={colors.accent}
              style={{ left: 30, top: 300 }}
            />
            <Deco
              size={26}
              color={colors.accent}
              style={{ right: 34, top: 420 }}
            />
          </>
        );
      case "share":
        return (
          <>
            <Rise i={1}>
              <Chip label="이게 바로 이번 학기의 나" dark />
            </Rise>
            <Rise i={1} style={styles.shareHead}>
              <TitleIcon
                code={title.code}
                size={40}
                box={52}
                boxColor={colors.surface}
              />
              <Text
                style={[styles.h1, styles.onDark, styles.flex]}
                numberOfLines={2}
              >
                {title.name}
              </Text>
            </Rise>
            <Rise i={2} style={styles.recordCard}>
              <View style={styles.recordHead}>
                <Text style={styles.recordTitle}>자세한 기록</Text>
                {top && w.top_area && (
                  <Text style={styles.recordSub}>
                    제일 많이 한 건{" "}
                    <Text
                      style={[styles.recordSub, styles.blueStrong, styles.bold]}
                    >
                      {top.label} {w.top_area.count}
                      {top.unit}
                    </Text>
                  </Text>
                )}
              </View>
              <View style={styles.grid}>
                {AREAS.map((a) => {
                  const on = w.top_area?.key === a;
                  return (
                    <View key={a} style={[styles.tile, on && styles.tileOn]}>
                      <AppIcon
                        name={wrappedIcons[a]}
                        size={18}
                        color={on ? colors.onAccentSoft : colors.primary}
                      />
                      <Text style={styles.tileValue}>
                        {counts[a] ?? 0}
                        {AREA_LABELS[a].unit}
                      </Text>
                      <Text style={styles.tileLabel}>
                        {AREA_LABELS[a].label}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <View style={styles.recordFoot}>
                <Text style={styles.recordSub}>
                  {w.joined ? `${formatDate(w.joined)} 첫 만남` : ""}
                </Text>
                <View style={styles.likes}>
                  <AppIcon
                    name={wrappedIcons.heart}
                    size={13}
                    color={colors.primary}
                  />
                  <Text style={styles.recordSub}>
                    받은 좋아요 {w.likes ?? 0}개
                  </Text>
                </View>
              </View>
            </Rise>
            <Rise i={3} style={styles.shareButtons}>
              {w.short && (
                <Button
                  title="첫 투표 하러 가기"
                  variant="accent"
                  onPress={() => router.replace("/community")}
                />
              )}
              {CAN_SHARE_IMAGE && (
                <Pressable
                  style={styles.nameRow}
                  onPress={() => setWithName((v) => !v)}
                >
                  <Text style={styles.nameLabel}>
                    공유 이미지에 닉네임 넣기
                  </Text>
                  <Switch
                    value={withName}
                    onValueChange={setWithName}
                    trackColor={{
                      true: colors.accent,
                      false: colors.onPrimarySoft,
                    }}
                    thumbColor={colors.surface}
                  />
                </Pressable>
              )}
              {CAN_SHARE_IMAGE && (
                <Button
                  title="이미지로 공유"
                  variant={w.short ? "soft" : "accent"}
                  onPress={() => setSharing(true)}
                />
              )}
              <Button
                title="너는 어떤 옛썰러였어? 링크 보내기"
                variant="outline"
                onPress={shareLink}
              />
            </Rise>
          </>
        );
    }
  };

  // 인스타 스토리처럼: 검은 바탕 위 9:16 둥근 카드 (2026-12-11 피드백 "비율이 별로, 위화감")
  // 카드 안은 디자인 기준 판(CANVAS_W × CANVAS_H)에 그대로 그리고 카드 크기에 맞춰 통째로 줄이거나 늘린다 → 어느 폰이든 같은 비율
  // 아래 얇은 줄(FOOTER_H) 자리를 남기고 카드 크기를 정한다
  const cardW = Math.min(width, ((height - insets.top - insets.bottom - FOOTER_H) * 9) / 16);
  const cardH = (cardW * 16) / 9;
  const k = cardW / CANVAS_W;

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false, animation: "fade" }} />
      <StatusBar style="light" />
      <View style={[styles.card, { width: cardW, height: cardH, backgroundColor: look.bg }]}>
        <View
          style={[
            styles.canvas,
            {
              left: (cardW - CANVAS_W) / 2,
              top: (cardH - CANVAS_H) / 2,
              transform: [{ scale: k }],
            },
          ]}
        >
          {/* 장 전체가 누르기 칸: 왼쪽 30% 이전 · 나머지 다음 · 꾹 누르면 멈춤 */}
          {/* 화면 읽기는 내용을 그대로 읽게 accessible 끔 → 위 닫기 옆 이전·다음 버튼으로 넘긴다 */}
          <Pressable
            style={styles.flex}
            onPress={onTap}
            onLongPress={() => setHeld(true)}
            onPressOut={() => setHeld(false)}
            delayLongPress={250}
            accessible={false}
          >
            <View key={current} style={styles.page}>
              {render(current)}
            </View>
          </Pressable>

      {/* 진행 막대(양 끝까지 꽉) + 그 아래 오른쪽 닫기 (인스타 스토리처럼, 2026-12-11 피드백: X 때문에 막대가 쏠려 보임) */}
      <View
        style={styles.topBar}
        pointerEvents="box-none"
      >
        <View style={styles.segs}>
          {pages.map((p, i) => {
            const on = look.dark ? colors.onPrimary : colors.onAccent;
            return (
              <View
                key={p}
                style={[
                  styles.seg,
                  {
                    backgroundColor: look.dark
                      ? colors.onPrimarySoft
                      : colors.border,
                  },
                ]}
              >
                {(i < page || (i === page && !auto)) && (
                  <View
                    style={[
                      styles.segFill,
                      { width: "100%", backgroundColor: on },
                    ]}
                  />
                )}
                {i === page && auto && (
                  <Animated.View
                    style={[styles.segFill, { backgroundColor: on }, fill]}
                  />
                )}
              </View>
            );
          })}
        </View>
        <View style={styles.topRow} pointerEvents="box-none">
          {/* 화면 읽기용 이전·다음 (눈에는 안 보임) */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="이전 장"
            onPress={() => go(-1)}
            style={styles.srOnly}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="다음 장"
            onPress={() => go(1)}
            style={styles.srOnly}
          />
          <Pressable
            hitSlop={10}
            accessibilityLabel="닫기"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/home")
            }
            style={styles.close}
          >
            <AppIcon
              name={wrappedIcons.close}
              size={24}
              color={look.dark ? colors.onPrimary : colors.onAccent}
            />
          </Pressable>
        </View>
      </View>
        </View>
      </View>

      {/* 카드 아래 얇은 줄 (인스타의 메시지 칸 자리): 왼쪽 이름 · 오른쪽 몇 번째 장 / 마지막 장은 처음부터 (2026-12-11 사용자 결정: 공유는 마지막 장에만, 안내 문구 없음) */}
      <View style={[styles.footer, { width: cardW }]}>
        <Text style={styles.footerText} numberOfLines={1}>
          YES SUR WRAPPED · {semester}
        </Text>
        {page < pages.length - 1 ? (
          <Text style={styles.footerText}>
            {page + 1} / {pages.length}
          </Text>
        ) : (
          <Pressable hitSlop={10} onPress={() => go(-(pages.length - 1))} accessibilityRole="button">
            <Text style={[styles.footerText, styles.footerAction]}>처음부터 다시 보기</Text>
          </Pressable>
        )}
      </View>

      {sharing && (
        <SharePreviewSheet
          shape="story"
          kind="content"
          renderCard={(cw, ref) => (
            <ShareWrapped ref={ref} width={cw} data={shareData} />
          )}
          onClose={() => setSharing(false)}
        />
      )}
    </View>
  );
}

// ---------- 장식·작은 부품 ----------

// 차례로 아래에서 떠오르기 (i = 순서)
function Rise({
  i,
  children,
  style,
}: {
  i: number;
  children: ReactNode;
  style?: object;
}) {
  return (
    <Animated.View
      entering={FadeInDown.delay(i * 200).duration(450)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}

// 튀어나오기
function Pop({
  delay,
  children,
  style,
}: {
  delay: number;
  children: ReactNode;
  style?: object;
}) {
  return (
    <Animated.View entering={ZoomIn.delay(delay).duration(500)} style={style}>
      {children}
    </Animated.View>
  );
}

function Chip({
  label,
  dark,
  light,
}: {
  label: string;
  dark?: boolean;
  light?: boolean;
}) {
  return (
    <View
      style={[
        styles.chip,
        dark ? styles.chipDark : light ? styles.chipLight : styles.chipLime,
      ]}
    >
      <Text
        style={[
          styles.chipText,
          dark ? styles.lime : light ? styles.blue : styles.textNavy,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

// 카드 위에 붙인 테이프 (원픽 사진 · 칭호 카드 · 인용 카드)
function Tape({ color, style }: { color: string; style: object }) {
  return <View style={[styles.tape, { backgroundColor: color }, style]} />;
}

function Deco({
  size,
  color,
  style,
}: {
  size: number;
  color: string;
  style: object;
}) {
  return (
    <View style={[styles.deco, style]} pointerEvents="none">
      <Sparkle size={size} color={color} />
    </View>
  );
}

function Person({ color }: { color: string }) {
  return (
    <Svg width={24} height={28} viewBox="0 0 26 30" accessible={false}>
      <Circle cx="13" cy="7" r="6" fill={color} />
      <Path d="M2 30c0-7 5-12 11-12s11 5 11 12z" fill={color} />
    </Svg>
  );
}

// "두구두구..." 글자마다 통통 튀기
function Drum() {
  return (
    <View style={styles.drum}>
      {["두", "구", "두", "구"].map((ch, i) => (
        <Bounce key={i} delay={i * 100}>
          <Text style={styles.drumText}>{ch}</Text>
        </Bounce>
      ))}
      <Text style={styles.drumText}>...</Text>
    </View>
  );
}

function Bounce({ delay, children }: { delay: number; children: ReactNode }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    const t = setTimeout(() => {
      y.value = withRepeat(
        withSequence(
          withTiming(-8, { duration: 300 }),
          withTiming(0, { duration: 300 }),
        ),
        -1,
      );
    }, delay);
    return () => clearTimeout(t);
  }, [reduce, delay, y]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value }],
  }));
  return <Animated.View style={anim}>{children}</Animated.View>;
}

// 선물 상자 (흔들흔들, 누르면 칭호 공개)
function Gift({ onPress }: { onPress: () => void }) {
  const reduce = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    r.value = withRepeat(
      withSequence(
        withTiming(-6, { duration: 225 }),
        withTiming(6, { duration: 450 }),
        withTiming(0, { duration: 225 }),
      ),
      -1,
    );
  }, [reduce, r]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ rotate: `${r.value}deg` }],
  }));
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="칭호 공개하기"
    >
      <Animated.View style={[styles.gift, anim]}>
        <View style={styles.giftBody} />
        <View style={styles.giftLid} />
        <View style={styles.giftRibbon} />
        <View style={[styles.giftBow, styles.giftBowL]} />
        <View style={[styles.giftBow, styles.giftBowR]} />
        <Text style={styles.giftMark}>?</Text>
      </Animated.View>
    </Pressable>
  );
}

// 함께한 이야기 동그라미 3개: 큰 것(연두) · 중간(흰색) · 작은 것(연파랑)
const CIRCLES = [
  {
    left: 16,
    top: 10,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: colors.accent,
  },
  {
    right: 16,
    top: 130,
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: colors.surface,
  },
  {
    left: 76,
    top: 228,
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.primaryMuted,
  },
];
const CIRCLE_FONT = [56, 38, 28];

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
    backgroundColor: colors.storyBackdrop,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  footerText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimaryMuted,
  },
  footerAction: {
    color: colors.onPrimary,
  },
  card: {
    borderRadius: radius.md,
    overflow: "hidden",
  },
  canvas: {
    position: "absolute",
    width: CANVAS_W,
    height: CANVAS_H,
  },
  flex: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  page: {
    flex: 1,
    paddingTop: 64,
    paddingBottom: spacing.lg,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    overflow: "hidden",
  },
  topBar: {
    position: "absolute",
    top: spacing.sm + 2,
    left: spacing.sm,
    right: spacing.sm,
    gap: spacing.xs,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  segs: {
    flexDirection: "row",
    gap: 4,
  },
  seg: {
    flex: 1,
    height: 3,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  segFill: {
    height: "100%",
  },
  srOnly: {
    width: 1,
    height: 1,
    opacity: 0,
  },
  close: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  // 글자
  kicker: {
    fontSize: fontSize.small,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: colors.accent,
  },
  h1: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "800",
    color: colors.text,
  },
  big: {
    fontSize: 32,
    lineHeight: 42,
    fontWeight: "800",
    color: colors.text,
  },
  h2: {
    fontSize: fontSize.title + 2,
    lineHeight: 33,
    fontWeight: "800",
    color: colors.text,
  },
  h3: {
    fontSize: fontSize.subtitle + 2,
    lineHeight: 28,
    fontWeight: "800",
    color: colors.text,
  },
  huge: {
    fontSize: 96,
    lineHeight: 104,
    fontWeight: "800",
    letterSpacing: -4,
    color: colors.onPrimary,
  },
  hugeUnit: {
    fontSize: 44,
    letterSpacing: 0,
    color: colors.onPrimary,
  },
  onDark: {
    color: colors.onPrimary,
  },
  lime: {
    color: colors.accent,
  },
  blue: {
    color: colors.primary,
  },
  blueStrong: {
    color: colors.primaryStrong,
  },
  textNavy: {
    color: colors.onAccent,
  },
  bold: {
    fontWeight: "800",
  },
  centerText: {
    textAlign: "center",
  },
  left: {
    textAlign: "left",
  },
  hintDark: {
    fontSize: fontSize.body,
    color: colors.onPrimaryMuted,
    textAlign: "center",
  },
  chip: {
    alignSelf: "flex-start",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  chipDark: {
    backgroundColor: colors.onPrimarySoft,
  },
  chipLight: {
    backgroundColor: colors.primaryFaint,
  },
  chipLime: {
    backgroundColor: colors.accentSoft,
  },
  chipText: {
    fontSize: fontSize.caption,
    fontWeight: "800",
  },
  deco: {
    position: "absolute",
  },
  tape: {
    position: "absolute",
    width: 84,
    height: 24,
    borderRadius: 3,
    opacity: 0.65,
    zIndex: 1,
  },
  // 인트로
  ring: {
    position: "absolute",
    right: -90,
    bottom: 110,
    width: 320,
    height: 320,
    borderRadius: 160,
    borderWidth: 42,
    borderColor: colors.onPrimarySoft,
  },
  introCharWrap: {
    marginTop: "auto",
    alignItems: "flex-end",
  },
  bubble: {
    marginRight: 120,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderBottomRightRadius: 4,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  bubbleText: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.onAccent,
  },
  introChar: {
    width: 210,
    height: 160,
  },
  // 함께한 이야기
  bubbles: {
    height: 340,
  },
  statCircle: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    ...shadow.card,
  },
  statValue: {
    fontWeight: "800",
    letterSpacing: -2,
    color: colors.onAccent,
  },
  statUnit: {
    fontSize: fontSize.subtitle,
    letterSpacing: 0,
    color: colors.onAccent,
  },
  statLabel: {
    marginTop: 4,
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.iconStrong,
  },
  mostTag: {
    position: "absolute",
    left: 150,
    top: 0,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    transform: [{ rotate: "8deg" }],
  },
  mostTagText: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  topCard: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    padding: spacing.md,
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
  },
  topCardChar: {
    width: 52,
    height: 40,
  },
  topCardText: {
    flex: 1,
    fontSize: fontSize.body,
    lineHeight: 23,
    fontWeight: "800",
    color: colors.onAccent,
  },
  // 원픽
  polaroid: {
    alignSelf: "center",
    width: 240,
    padding: spacing.sm + 4,
    paddingBottom: spacing.md,
    borderRadius: 10,
    backgroundColor: colors.surface,
    transform: [{ rotate: "-3deg" }],
    ...shadow.card,
  },
  polaroidImage: {
    width: "100%",
    height: 170,
    borderRadius: 6,
  },
  polaroidEmpty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryFaint,
  },
  polaroidInitial: {
    fontSize: 48,
    fontWeight: "800",
    color: colors.primaryStrong,
  },
  polaroidName: {
    marginTop: spacing.sm + 4,
    fontSize: fontSize.title,
    fontWeight: "800",
    color: colors.onAccent,
    textAlign: "center",
  },
  polaroidSub: {
    marginTop: 2,
    fontSize: fontSize.caption,
    color: colors.iconStrong,
    textAlign: "center",
  },
  pickLead: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.accentInk,
  },
  testGrid: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  testCard: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  testChar: {
    width: 38,
    height: 38,
  },
  testName: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.onAccent,
  },
  testTitle: {
    fontSize: fontSize.caption - 1,
    color: colors.iconStrong,
  },
  // 의외의 선택
  quoteCard: {
    padding: spacing.md + 4,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  quote: {
    fontSize: fontSize.title,
    lineHeight: 30,
    fontWeight: "800",
    color: colors.onAccent,
  },
  myPick: {
    alignSelf: "flex-start",
    marginTop: spacing.sm + 4,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  myPickText: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.primaryStrong,
  },
  quiz: {
    gap: spacing.sm,
  },
  quizOption: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  quizRight: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  quizWrong: {
    borderColor: colors.borderStrong,
  },
  quizText: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.onAccent,
  },
  quizTag: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.textMuted,
  },
  result: {
    fontSize: fontSize.body,
    lineHeight: 24,
    fontWeight: "800",
    color: colors.onAccent,
  },
  resultSub: {
    fontSize: fontSize.body,
    lineHeight: 24,
    color: colors.iconStrong,
  },
  // 나 vs 대학생 전체
  barTrack: {
    marginTop: spacing.sm + 4,
    height: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  commonCard: {
    marginTop: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
  },
  commonKicker: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onAccentSoft,
  },
  commonBody: {
    marginTop: 6,
    fontSize: fontSize.body - 1,
    lineHeight: 24,
    color: colors.onAccent,
  },
  // 공감 장
  commonLabel: {
    marginTop: spacing.md,
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.iconStrong,
  },
  people: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  // 칭호
  drum: {
    flexDirection: "row",
    justifyContent: "center",
  },
  drumText: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.accent,
  },
  giftWrap: {
    marginTop: 56,
    alignItems: "center",
    gap: 22,
  },
  gift: {
    width: 180,
    height: 160,
  },
  giftBody: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 44,
    bottom: 0,
    borderRadius: 26,
    backgroundColor: colors.accent,
  },
  giftLid: {
    position: "absolute",
    left: -8,
    right: -8,
    top: 24,
    height: 38,
    borderRadius: radius.lg,
    backgroundColor: colors.accentDeep,
  },
  giftRibbon: {
    position: "absolute",
    left: 76,
    width: 28,
    top: 24,
    bottom: 0,
    backgroundColor: colors.primary,
  },
  giftBow: {
    position: "absolute",
    top: -4,
    width: 38,
    height: 32,
    borderWidth: 7,
    borderColor: colors.primary,
  },
  giftBowL: {
    left: 48,
    borderTopLeftRadius: 19,
    borderTopRightRadius: 19,
    borderBottomLeftRadius: 19,
    transform: [{ rotate: "10deg" }],
  },
  giftBowR: {
    right: 48,
    borderTopLeftRadius: 19,
    borderTopRightRadius: 19,
    borderBottomRightRadius: 19,
    transform: [{ rotate: "-10deg" }],
  },
  giftMark: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 76,
    textAlign: "center",
    fontSize: 52,
    lineHeight: 60,
    fontWeight: "800",
    color: colors.onAccent,
  },
  titleCard: {
    alignSelf: "center",
    width: 300,
    marginTop: spacing.xl,
    paddingTop: 30,
    paddingBottom: 22,
    paddingHorizontal: 22,
    alignItems: "center",
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
  },
  titleName: {
    marginTop: spacing.md,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "800",
    color: colors.onAccent,
    textAlign: "center",
  },
  titleDesc: {
    marginTop: spacing.sm,
    fontSize: fontSize.body - 1,
    lineHeight: 24,
    color: colors.iconStrong,
    textAlign: "center",
  },
  titleChar: {
    marginTop: spacing.sm + 4,
    width: 120,
    height: 90,
  },
  // 공유
  shareHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
  },
  recordCard: {
    padding: spacing.md,
    borderRadius: radius.sheet,
    backgroundColor: colors.surface,
  },
  recordHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  recordTitle: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onAccent,
  },
  recordSub: {
    fontSize: fontSize.caption,
    color: colors.iconStrong,
  },
  grid: {
    marginTop: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  tile: {
    width: "31.8%",
    padding: spacing.sm + 4,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceSubtle,
  },
  tileOn: {
    backgroundColor: colors.accentSoft,
  },
  tileValue: {
    marginTop: 6,
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.onAccent,
  },
  tileLabel: {
    fontSize: fontSize.caption - 1,
    color: colors.iconStrong,
  },
  recordFoot: {
    marginTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  likes: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  shareButtons: {
    gap: spacing.sm,
  },
  nameRow: {
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.onPrimarySoft,
  },
  nameLabel: {
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.onPrimary,
  },
});
