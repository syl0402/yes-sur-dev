// 홈 슬라이드 배너 (2026-11-30 사용자 피드백: 배너가 세로로 쌓여 홈이 복잡함 → 한 칸에서 넘기기)
// 홈 배너 = "나에게 온 것, 지금 꼭 알릴 것" (같이 노는 콘텐츠는 커뮤니티 배너)
// 순서: 받을 미션 보상 → 학기 결산(공개 후 2주) → 새 빙고·테스트(배너 기간) → 웰컴 미션
// 최종 피드백 설문은 잘 보이게 따로 카드로 (FinalSurveyCard, 2026-11-30)
// 5초마다 넘김. 손으로 넘기면 멈추고, 동작 줄이기면 처음부터 안 넘긴다. 한 장뿐이면 점·자동 넘김 없음
import { Image } from "expo-image";
import { type Href, router, useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { type ContentItem, characterImage, fetchContents } from "@/lib/contents";
import { formatPoints } from "@/lib/format";
import { MISSION_DAYS, type MyMissions, bannerMission, doneCount, isMissionOver } from "@/lib/missions";
import { fetchMyWrapped } from "@/lib/wrapped";

const HEIGHT = 128;
const AUTO_MS = 5000;

type Slide = {
  key: string;
  tone: "white" | "navy" | "lime";
  kicker: string;
  title: string;
  sub?: string;
  go: string;
  href: Href;
  image?: number;
  emoji?: string;
  // 웰컴 미션 진행 (n / 14)
  progress?: number;
};

function missionSlide(m: MyMissions): Slide | null {
  const today = bannerMission(m);
  if (!today) return null;
  const over = isMissionOver(m);
  const done = today.status === "done";
  return {
    key: "mission",
    tone: "white",
    kicker: over ? `웰컴 미션 · 남은 미션 DAY ${today.day}` : `웰컴 미션 DAY ${today.day}${done ? " 완료" : ""}`,
    title: done && today.day < MISSION_DAYS ? `내일 DAY ${today.day + 1}이 열려요` : today.title,
    sub: done ? undefined : `+${formatPoints(today.reward)}`,
    go: "미션 ›",
    href: "/missions",
    image: characterImage("study"),
    progress: doneCount(m) / MISSION_DAYS,
  };
}

export default function HomeCarousel({ missions }: { missions: MyMissions | null }) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [wrapped, setWrapped] = useState<string | null>(null);
  const [content, setContent] = useState<ContentItem | null>(null);
  const [page, setPage] = useState(0);
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const pageRef = useRef(0);

  // 홈에 돌아올 때마다 새로 (결산 공개·설문 응답·참여 여부가 바뀌니까). 실패한 칸은 빠진다
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      fetchMyWrapped().then((w) => setWrapped(w?.available && w.banner ? (w.semester ?? "이번 학기") : null));
      fetchContents()
        .then((list) => setContent(list.find((c) => c.featured) ?? null))
        .catch(() => setContent(null));
      return () => setFocused(false);
    }, []),
  );

  const mission = missions ? missionSlide(missions) : null;
  const missionReady = !!missions?.missions.some((x) => x.status === "ready");
  const slides: Slide[] = [];
  if (mission && missionReady) slides.push(mission);
  if (wrapped) {
    slides.push({
      key: "wrapped",
      tone: "navy",
      kicker: "YES SUR WRAPPED",
      title: `${wrapped} 결산이 도착했어요`,
      sub: "이번 학기 나의 칭호는?",
      go: "열어 보기 ›",
      href: "/wrapped",
      emoji: "🎁",
    });
  }
  if (content) {
    slides.push({
      key: "content",
      tone: "lime",
      kicker: `NEW${content.season ? ` · ${content.season}` : ""}`,
      title: `${content.emoji ? `${content.emoji} ` : ""}${content.title}`,
      sub: content.played ? `내 결과 · ${content.my_result ?? ""}` : content.reward > 0 ? `처음 참여 +${formatPoints(content.reward)}` : undefined,
      go: content.played ? "결과 ›" : "하러 가기 ›",
      href: content.played
        ? { pathname: "/content/result", params: { id: String(content.id) } }
        : { pathname: "/content/[id]", params: { id: String(content.id) } },
      image: characterImage("question"),
    });
  }
  if (mission && !missionReady) slides.push(mission);

  const total = slides.length;

  useEffect(() => {
    if (reduce || touched || !focused || total <= 1 || width === 0) return;
    const timer = setInterval(() => {
      const next = (pageRef.current + 1) % total;
      scroller.current?.scrollTo({ x: next * width, animated: true });
      pageRef.current = next;
      setPage(next);
    }, AUTO_MS);
    return () => clearInterval(timer);
  }, [reduce, touched, focused, total, width]);

  if (total === 0) return null;
  const shown = Math.min(page, total - 1);

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => setTouched(true)}
          onMomentumScrollEnd={(e) => {
            const p = Math.round(e.nativeEvent.contentOffset.x / width);
            pageRef.current = p;
            setPage(p);
          }}
        >
          {slides.map((s) => (
            <View key={s.key} style={{ width }}>
              <Pressable
                onPress={() => router.push(s.href)}
                accessibilityLabel={`${s.kicker} ${s.title}`}
                style={({ pressed }) => [styles.slide, TONES[s.tone].box, pressed && styles.pressed]}
              >
                {s.image ? (
                  <View style={[styles.thumb, TONES[s.tone].thumb]}>
                    <Image source={s.image} style={styles.thumbImage} contentFit="contain" accessible={false} />
                  </View>
                ) : (
                  <Text style={styles.emoji}>{s.emoji}</Text>
                )}
                <View style={styles.main}>
                  <Text style={[styles.kicker, TONES[s.tone].kicker]} numberOfLines={1}>
                    {s.kicker}
                  </Text>
                  <Text style={[styles.title, TONES[s.tone].title]} numberOfLines={2}>
                    {s.title}
                  </Text>
                  {!!s.sub && (
                    <Text style={[styles.sub, TONES[s.tone].sub]} numberOfLines={1}>
                      {s.sub}
                    </Text>
                  )}
                  {s.progress !== undefined && (
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.round(s.progress * 100)}%` }]} />
                    </View>
                  )}
                </View>
                <Text style={[styles.go, TONES[s.tone].go]}>{s.go}</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      )}
      {total > 1 && (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === shown && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

// 칸마다 바탕·글자색 (미션 흰색 · 결산 남색 · 새 콘텐츠 연두)
const TONES = {
  white: StyleSheet.create({
    box: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
    thumb: { backgroundColor: colors.primarySoft },
    kicker: { color: colors.primary },
    title: { color: colors.text },
    sub: { color: colors.primary },
    go: { color: colors.textMuted },
  }),
  navy: StyleSheet.create({
    box: { backgroundColor: colors.primaryDeep },
    thumb: {},
    kicker: { color: colors.accent },
    title: { color: colors.onPrimary },
    sub: { color: colors.onPrimaryMuted },
    go: { color: colors.accent },
  }),
  lime: StyleSheet.create({
    box: { backgroundColor: colors.accent },
    thumb: { backgroundColor: colors.accentSoft },
    kicker: { color: colors.onAccentSoft },
    title: { color: colors.onAccent },
    sub: { color: colors.onAccentSoft },
    go: { color: colors.onAccent },
  }),
};

const styles = StyleSheet.create({
  slide: {
    height: HEIGHT,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.85,
  },
  thumb: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbImage: {
    width: 56,
    height: 56,
  },
  emoji: {
    width: 64,
    fontSize: 38,
    textAlign: "center",
  },
  main: {
    flex: 1,
    gap: 3,
  },
  kicker: {
    fontSize: fontSize.caption,
    fontWeight: "800",
  },
  title: {
    fontSize: fontSize.body,
    lineHeight: 22,
    fontWeight: "800",
  },
  sub: {
    fontSize: fontSize.small,
    fontWeight: "600",
  },
  track: {
    marginTop: 4,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  go: {
    fontSize: fontSize.small,
    fontWeight: "800",
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: spacing.sm,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotOn: {
    width: 16,
    backgroundColor: colors.primary,
  },
});
