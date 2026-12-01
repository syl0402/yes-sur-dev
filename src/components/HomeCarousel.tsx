// 홈 "새 소식" 배너 (2026-12-10 홈 E안, docs/design/yessur-home-wrapped-handoff/HANDOFF.md 4번)
// 순서: 학기 결산(공개 후 2주) → 새 빙고·테스트(배너 기간) → 친구 초대 → 월드컵(가장 최근)
// 2026-12-01 피드백 "시안이 더 예쁨": 시안 E.dc.html 모양 그대로 — 높이 168 · 캐릭터 대신 오른쪽 위 장식
//   (결산: 연두 고리 · 빙고: 3×3 작은 판 · 친구 초대: 파란 상자 속 사람+ · 월드컵: 기울인 후보 카드 2장 VS) · 제목 2줄 · 아래 설명 + 이동
// 웰컴 미션은 포인트 카드 안 줄 (2026-12-10). 최종 피드백 설문은 따로 카드 (FinalSurveyCard)
// 카드 너비 = 화면 - 40 (다음 장이 살짝 보임). 3.8초마다 넘김. 손으로 넘기면 멈추고, 동작 줄이기면 처음부터 안 넘긴다. 점을 누르면 그 장으로
import { Image } from "expo-image";
import { type Href, router, useFocusEffect } from "expo-router";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import SectionHeader from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { contentImageUrl } from "@/lib/contentImage";
import { type ContentItem, characterImage, fetchContents } from "@/lib/contents";
import { formatPoints } from "@/lib/format";
import { fetchRules } from "@/lib/rules";
import { supabase } from "@/lib/supabase";
import { fetchMyWrapped } from "@/lib/wrapped";

const HEIGHT = 168;
const AUTO_MS = 3800;
// 다음 장이 보이는 폭과 장 사이 간격
const PEEK = 40;
const GAP = 10;

type Tone = "navy" | "lime" | "blue" | "cream";

type HomeWorldcup = {
  id: number;
  title: string;
  plays: number;
  top: { name: string; image_path: string | null }[] | null;
};

type Slide = {
  key: string;
  tone: Tone;
  kicker: string;
  title: string;
  sub?: string;
  go: string;
  href: Href;
  // 오른쪽 위 장식
  deco: "ring" | "grid" | "invite" | "duel" | "char";
  // 이동 문구를 진한 알약 버튼으로 (빙고)
  pill?: boolean;
  image?: number;
  duel?: { name: string; image: string | null }[];
};

export default function HomeCarousel({ isOrg }: { isOrg: boolean }) {
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [wrapped, setWrapped] = useState<string | null>(null);
  const [content, setContent] = useState<ContentItem | null>(null);
  const [invite, setInvite] = useState<{ inviter: number; invitee: number } | null>(null);
  const [worldcup, setWorldcup] = useState<HomeWorldcup | null>(null);
  const [page, setPage] = useState(0);
  const [touched, setTouched] = useState(false);
  const [focused, setFocused] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const pageRef = useRef(0);

  // 홈에 돌아올 때마다 새로. 실패한 칸은 빠진다
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      fetchMyWrapped().then((w) => setWrapped(w?.available && w.banner ? (w.semester ?? "이번 학기") : null));
      fetchContents()
        .then((list) => setContent(list.find((c) => c.featured) ?? null))
        .catch(() => setContent(null));
      fetchRules(["invite_reward_inviter", "invite_reward_invitee"])
        .then((r) =>
          setInvite(
            r.invite_reward_inviter !== undefined && r.invite_reward_invitee !== undefined
              ? { inviter: r.invite_reward_inviter, invitee: r.invite_reward_invitee }
              : null,
          ),
        )
        .catch(() => setInvite(null));
      supabase.rpc("get_home_worldcup").then(({ data, error }) => setWorldcup(error ? null : ((data as HomeWorldcup | null) ?? null)));
      return () => setFocused(false);
    }, []),
  );

  const slides: Slide[] = [];
  if (wrapped) {
    slides.push({
      key: "wrapped",
      tone: "navy",
      kicker: "YES SUR WRAPPED",
      title: `${wrapped} 결산이\n도착했어요`,
      sub: "이번 학기 나의 칭호는?",
      go: "열어 보기 ›",
      href: "/wrapped",
      deco: "ring",
    });
  }
  if (content) {
    slides.push({
      key: "content",
      tone: "lime",
      kicker: `NEW${content.season ? ` · ${content.season}` : ""}`,
      title: content.title,
      sub: content.played ? `내 결과 · ${content.my_result ?? ""}` : content.reward > 0 ? `처음 참여 +${formatPoints(content.reward)}` : undefined,
      go: content.played ? "내 결과 보기 ›" : "하러 가기 ›",
      href: content.played
        ? { pathname: "/content/result", params: { id: String(content.id) } }
        : { pathname: "/content/[id]", params: { id: String(content.id) } },
      deco: content.kind === "bingo" ? "grid" : "char",
      image: characterImage("question"),
      pill: true,
    });
  }
  if (!isOrg && invite) {
    slides.push({
      key: "invite",
      tone: "blue",
      kicker: "친구 초대",
      title: `친구 데려오면\n나 ${formatPoints(invite.inviter)}, 친구 ${formatPoints(invite.invitee)}`,
      sub: "초대 코드 복사 한 번이면 끝",
      go: "초대하기 ›",
      href: "/invite",
      deco: "invite",
    });
  }
  if (worldcup) {
    const top = worldcup.top ?? [];
    slides.push({
      key: "worldcup",
      tone: "cream",
      kicker: "옛썰대전",
      title: worldcup.title,
      sub: worldcup.plays > 0 ? `${worldcup.plays.toLocaleString()}명 참여 중` : "첫 번째로 골라 보세요",
      go: "참여하기 ›",
      href: { pathname: "/community/worldcup/[id]", params: { id: String(worldcup.id) } },
      deco: top.length === 2 ? "duel" : "char",
      image: characterImage("question"),
      duel: top.map((c) => ({ name: c.name, image: contentImageUrl(c.image_path) })),
    });
  }

  const total = slides.length;
  const cardW = Math.max(0, width - PEEK);
  const step = cardW + GAP;

  const goTo = useCallback(
    (i: number) => {
      scroller.current?.scrollTo({ x: i * step, animated: true });
      pageRef.current = i;
      setPage(i);
    },
    [step],
  );

  useEffect(() => {
    if (reduce || touched || !focused || total <= 1 || width === 0) return;
    const timer = setInterval(() => goTo((pageRef.current + 1) % total), AUTO_MS);
    return () => clearInterval(timer);
  }, [reduce, touched, focused, total, width, goTo]);

  if (total === 0) return null;
  const shown = Math.min(page, total - 1);

  return (
    <View>
      <SectionHeader title="새 소식" />
      <View style={styles.box} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <ScrollView
            ref={scroller}
            horizontal
            snapToInterval={step}
            decelerationRate="fast"
            disableIntervalMomentum
            showsHorizontalScrollIndicator={false}
            style={styles.scroller}
            contentContainerStyle={styles.track}
            onScrollBeginDrag={() => setTouched(true)}
            onMomentumScrollEnd={(e) => {
              const p = Math.min(total - 1, Math.round(e.nativeEvent.contentOffset.x / step));
              pageRef.current = p;
              setPage(p);
            }}
          >
            {slides.map((s) => {
              const t = TONES[s.tone];
              return (
                <Pressable
                  key={s.key}
                  onPress={() => router.push(s.href)}
                  accessibilityLabel={`${s.kicker} ${s.title}`}
                  style={({ pressed }) => [styles.slide, { width: cardW }, t.box, pressed && styles.pressed]}
                >
                  <Deco slide={s} />
                  <View style={[styles.head, s.deco === "duel" && styles.headWide]}>
                    <Text style={[styles.kicker, t.kicker]} numberOfLines={1}>
                      {s.kicker}
                    </Text>
                    <Text style={[styles.title, t.title]} numberOfLines={2}>
                      {s.title}
                    </Text>
                    {s.pill && !!s.sub && (
                      <Text style={[styles.sub, t.sub]} numberOfLines={1}>
                        {s.sub}
                      </Text>
                    )}
                  </View>
                  {s.pill ? (
                    <View style={styles.pillRow}>
                      <View style={styles.pill}>
                        <Text style={styles.pillText}>{s.go}</Text>
                      </View>
                    </View>
                  ) : (
                    <View style={styles.foot}>
                      {!!s.sub && (
                        <Text style={[styles.sub, t.sub]} numberOfLines={1}>
                          {s.sub}
                        </Text>
                      )}
                      <Text style={[styles.go, t.go]}>{s.go}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}
      </View>
      {total > 1 && (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <Pressable
              key={s.key}
              hitSlop={6}
              accessibilityLabel={`${i + 1}번째 소식`}
              onPress={() => {
                setTouched(true);
                goTo(i);
              }}
              style={styles.dotHit}
            >
              <View style={[styles.dot, i === shown && styles.dotOn]} />
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

// 오른쪽 위 장식 (시안 E.dc.html)
function Deco({ slide: s }: { slide: Slide }) {
  switch (s.deco) {
    case "ring":
      return <View style={styles.ring} />;
    case "grid":
      return (
        <View style={styles.grid}>
          {[1, 0, 1, 0, 1, 0, 0, 0, 1].map((on, i) => (
            <View key={i} style={[styles.gridCell, on ? styles.gridOn : styles.gridOff]} />
          ))}
        </View>
      );
    case "invite":
      return (
        <View style={styles.inviteBox}>
          <Svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <Circle cx="9" cy="8" r="3.5" />
            <Path d="M3 19c.8-3.2 3.2-5 6-5s5.2 1.8 6 5" />
            <Path d="M18 8v6M15 11h6" />
          </Svg>
        </View>
      );
    case "duel":
      return (
        <View style={styles.duel}>
          {s.duel?.slice(0, 2).map((c, i) => (
            <View key={c.name} style={styles.duelItem}>
              {i === 1 && <Text style={styles.vs}>VS</Text>}
              <View style={[styles.duelCard, { transform: [{ rotate: i === 0 ? "-8deg" : "8deg" }] }]}>
                {c.image ? (
                  <Image source={{ uri: c.image }} style={styles.duelImage} contentFit="cover" accessible={false} />
                ) : (
                  <Text style={styles.duelInitial}>{c.name.slice(0, 1)}</Text>
                )}
                <Text style={styles.duelName} numberOfLines={1}>
                  {c.name}
                </Text>
              </View>
            </View>
          ))}
        </View>
      );
    default:
      return s.image ? <Image source={s.image} style={styles.char} contentFit="contain" accessible={false} /> : null;
  }
}

// 칸마다 바탕·글자색 (결산 남색 · 빙고 연두 · 친구 초대 연파랑 · 월드컵 크림)
const TONES = {
  navy: StyleSheet.create({
    box: { backgroundColor: colors.onAccent },
    kicker: { color: colors.accent },
    title: { color: colors.onPrimary },
    sub: { color: colors.onPrimaryMuted },
    go: { color: colors.onPrimary },
  }),
  lime: StyleSheet.create({
    box: { backgroundColor: colors.accent },
    kicker: { color: colors.accentInk },
    title: { color: colors.onAccent },
    sub: { color: colors.accentInk },
    go: { color: colors.onAccent },
  }),
  blue: StyleSheet.create({
    box: { backgroundColor: colors.primarySoft },
    kicker: { color: colors.primaryStrong },
    title: { color: colors.onAccent },
    sub: { color: colors.iconStrong },
    go: { color: colors.primaryStrong },
  }),
  cream: StyleSheet.create({
    box: { backgroundColor: colors.warningSoft },
    kicker: { color: colors.warning },
    title: { color: colors.onAccent },
    sub: { color: colors.iconStrong },
    go: { color: colors.warning },
  }),
};

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.sm,
  },
  // 화면 오른쪽 끝까지 넘어가게
  scroller: {
    marginRight: -spacing.md,
  },
  track: {
    gap: GAP,
    paddingRight: spacing.md,
  },
  slide: {
    height: HEIGHT,
    justifyContent: "space-between",
    padding: 20,
    borderRadius: radius.xl,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.85,
  },
  // 위: 작은 제목 · 제목 2줄 (오른쪽 장식과 겹치지 않게 오른쪽 여백)
  head: {
    gap: 6,
    paddingRight: 84,
  },
  // 월드컵 후보 카드 2장 자리만큼 더 비움
  headWide: {
    paddingRight: 140,
  },
  kicker: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    letterSpacing: 1,
  },
  title: {
    fontSize: fontSize.title - 1,
    lineHeight: 28,
    fontWeight: "800",
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  sub: {
    flexShrink: 1,
    fontSize: fontSize.small,
  },
  go: {
    fontSize: fontSize.small,
    fontWeight: "800",
  },
  pillRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  pill: {
    paddingVertical: spacing.sm,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.onAccent,
  },
  pillText: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  // 결산: 오른쪽 위 연두 고리
  ring: {
    position: "absolute",
    right: -30,
    top: -30,
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 22,
    borderColor: colors.accent,
    opacity: 0.18,
  },
  // 빙고: 3×3 작은 판
  grid: {
    position: "absolute",
    right: 18,
    top: 18,
    width: 66,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },
  gridCell: {
    width: 19,
    height: 18,
    borderRadius: 5,
  },
  gridOn: {
    backgroundColor: colors.onAccent,
  },
  gridOff: {
    backgroundColor: colors.onAccent,
    opacity: 0.18,
  },
  // 친구 초대: 파란 상자
  inviteBox: {
    position: "absolute",
    right: 18,
    top: 22,
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  // 월드컵: 기울인 흰 카드 2장 + VS
  duel: {
    position: "absolute",
    right: 12,
    top: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  duelItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  vs: {
    marginLeft: 4,
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.warning,
  },
  duelCard: {
    width: 54,
    height: 70,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  duelImage: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
  },
  duelInitial: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.primary,
  },
  duelName: {
    maxWidth: 48,
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onAccent,
  },
  char: {
    position: "absolute",
    right: 14,
    top: 14,
    width: 64,
    height: 64,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 2,
    marginTop: spacing.sm,
  },
  dotHit: {
    width: 28,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  dotOn: {
    width: 18,
    backgroundColor: colors.primary,
  },
});
