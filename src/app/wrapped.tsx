// ys-156 학기 결산 · F-706 (2026-12-05 콘텐츠 확장: Spotify Wrapped처럼 옆으로 넘기는 이야기)
// 1 만나 볼 시간 → 2 이번 학기 활동 → 3 가장 의외였던 선택 → 4 대학생과 일치율 → 5 학기 칭호 → 6 공유
// 기록이 적으면(short) 3·4장을 빼고, 비교할 게 없으면 그 장을 뺀다. 계산은 모두 서버
import { Image } from "expo-image";
import { Stack, router } from "expo-router";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, Share, StyleSheet, Switch, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ShareWrapped, type WrappedShare } from "@/components/share/CommunityShareCards";
import SharePreviewSheet from "@/components/share/SharePreviewSheet";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { WEB_URL, characterImage } from "@/lib/contents";
import { formatDate } from "@/lib/format";
import { showNotice } from "@/lib/notice";
import { supabase } from "@/lib/supabase";
import { AREA_LABELS, type Wrapped, type WrappedArea, fetchMyWrapped } from "@/lib/wrapped";

// 결과 이미지 공유(화면 찍기)는 폰 앱에서만 된다 (웹은 링크)
const CAN_SHARE_IMAGE = Platform.OS !== "web";
const AREAS: WrappedArea[] = ["responses", "votes", "daily", "contents", "worldcups", "comments"];

type Page = "intro" | "activity" | "surprise" | "majority" | "title" | "share";

export default function WrappedScreen() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // undefined = 불러오는 중, null = 못 불러옴
  const [w, setW] = useState<Wrapped | null | undefined>(undefined);
  const [page, setPage] = useState(0);
  const [school, setSchool] = useState<string | null>(null);
  const [withName, setWithName] = useState(true);
  const [sharing, setSharing] = useState(false);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([fetchMyWrapped(), supabase.from("profiles").select("universities(name)").maybeSingle()]).then(
      ([data, { data: p }]) => {
        if (!alive) return;
        setW(data);
        const uni = p?.universities as { name: string } | { name: string }[] | null | undefined;
        setSchool((Array.isArray(uni) ? uni[0]?.name : uni?.name) ?? null);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  if (w === undefined) {
    return (
      <View style={[styles.center, styles.dark]}>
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
          message={w?.open ? `${formatDate(w.open)}에 열려요.` : "잠시 후 다시 시도해 주세요."}
          emoji="🎁"
        />
      </View>
    );
  }

  const name = w.nickname ?? "옛썰러";
  const semester = w.semester ?? "이번 학기";
  const pages: Page[] = ["intro", "activity"];
  if (!w.short && w.surprise) pages.push("surprise");
  if (!w.short && w.majority_pct != null) pages.push("majority");
  pages.push("title", "share");

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(pages.length - 1, i));
    scroller.current?.scrollTo({ x: next * width, animated: true });
    setPage(next);
  };

  const shareData: WrappedShare = {
    label: `${semester} 결산`,
    heading: `${withName ? name : "나"}의 ${semester}`,
    emoji: w.title.emoji,
    title: w.title.name,
    description: w.title.description,
    stats: [
      { value: `${w.counts.votes}번`, label: "커뮤니티 투표" },
      { value: `${w.counts.daily}번`, label: "오늘의 질문" },
      ...(w.minority_pct != null && !w.short ? [{ value: `${w.minority_pct}%`, label: "소수 의견" }] : []),
    ],
    who: [withName ? name : null, school].filter(Boolean).join(" · "),
  };

  const shareLink = async () => {
    const message = `나 옛썰 ${semester} 결산 칭호가 "${w.title?.name}"래 ㅋㅋ 너도 받아 봐 👉 ${WEB_URL}/wrapped`;
    try {
      await Share.share({ message });
      supabase.rpc("log_share", { p_kind: "content" }).then(() => undefined);
    } catch {
      showNotice("링크를 보내지 못했어요", message);
    }
  };

  const top = w.top_area ? AREA_LABELS[w.top_area.key] : null;

  const render = (p: Page) => {
    switch (p) {
      case "intro":
        return (
          <>
            <Text style={styles.kicker}>YES SUR WRAPPED</Text>
            <Text style={styles.big}>
              {semester}의{"\n"}
              {name}
            </Text>
            <Image source={characterImage("cheer")} style={styles.char} contentFit="contain" />
            <Text style={styles.body}>이번 학기의 나를 만나 볼 시간이에요.{"\n"}옆으로 넘겨 보세요.</Text>
          </>
        );
      case "activity":
        return (
          <>
            <Text style={styles.kicker}>이번 학기 활동</Text>
            <Text style={styles.mid}>{top ? `가장 많이 한 건\n${top.label} ${w.top_area?.count}${top.unit}` : "이번 학기 옛썰과 함께했어요"}</Text>
            <View style={styles.grid}>
              {AREAS.map((a) => (
                <View key={a} style={[styles.tile, w.top_area?.key === a && styles.tileOn]}>
                  <Text style={styles.tileEmoji}>{AREA_LABELS[a].emoji}</Text>
                  <Text style={[styles.tileValue, w.top_area?.key === a && styles.tileValueOn]}>
                    {w.counts?.[a] ?? 0}
                    {AREA_LABELS[a].unit}
                  </Text>
                  <Text style={[styles.tileLabel, w.top_area?.key === a && styles.tileLabelOn]}>{AREA_LABELS[a].label}</Text>
                </View>
              ))}
            </View>
            {w.short && <Text style={styles.note}>다음 학기엔 더 많이 보여 드릴게요!</Text>}
          </>
        );
      case "surprise":
        return (
          <>
            <Text style={styles.kicker}>가장 의외였던 선택</Text>
            <Text style={styles.body}>{w.surprise?.question}</Text>
            <View style={styles.pill}>
              <Text style={styles.pillText}>{w.surprise?.choice}</Text>
            </View>
            <Text style={styles.mid}>이 선택을 한 사람은{"\n"}단 {w.surprise?.pct}%</Text>
          </>
        );
      case "majority":
        return (
          <>
            <Text style={styles.kicker}>대학생들과 얼마나 같았을까?</Text>
            <Text style={styles.huge}>{w.majority_pct}%</Text>
            <Text style={styles.mid}>내 선택이 다수와 같았어요</Text>
            <Text style={styles.body}>
              같이 비교한 투표·오늘의 질문 {w.compared}개 중{"\n"}소수 의견을 고른 건 {w.minority_pct}%
            </Text>
          </>
        );
      case "title":
        return (
          <>
            <Text style={styles.kicker}>이번 학기 칭호</Text>
            <Text style={styles.emoji}>{w.title?.emoji}</Text>
            <View style={styles.titleBox}>
              <Text style={styles.titleText}>{w.title?.name}</Text>
            </View>
            <Text style={styles.body}>{w.title?.description}</Text>
          </>
        );
      case "share":
        return (
          <>
            <Text style={styles.kicker}>{semester} 결산 끝!</Text>
            <Text style={styles.mid}>
              {w.title?.emoji} {w.title?.name}
            </Text>
            <Text style={styles.body}>친구에게 나의 학기를 자랑해 보세요.</Text>
            {CAN_SHARE_IMAGE && (
              <View style={styles.nameRow}>
                <Text style={styles.nameLabel}>공유 이미지에 닉네임 넣기</Text>
                <Switch
                  value={withName}
                  onValueChange={setWithName}
                  trackColor={{ true: colors.accent, false: colors.onPrimarySoft }}
                  thumbColor={colors.surface}
                />
              </View>
            )}
            <View style={styles.shareButtons}>
              {CAN_SHARE_IMAGE && <Button title="이미지로 공유" onPress={() => setSharing(true)} />}
              <Button title="친구에게 링크 보내기" variant="soft" onPress={shareLink} />
            </View>
          </>
        );
    }
  };

  return (
    <View style={[styles.screen, styles.dark, { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.topBar}>
        <View style={styles.dots}>
          {pages.map((p, i) => (
            <View key={p} style={[styles.dot, i === page && styles.dotOn]} />
          ))}
        </View>
        <Text style={styles.close} onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}>
          닫기
        </Text>
      </View>

      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        style={styles.pager}
      >
        {pages.map((p) => (
          <View key={p} style={[styles.page, { width }]}>
            {render(p)}
          </View>
        ))}
      </ScrollView>

      <View style={styles.nav}>
        <Button title="이전" variant="outline" onPress={() => goTo(page - 1)} disabled={page === 0} style={styles.navPrev} />
        {page < pages.length - 1 ? (
          <Button title="다음" onPress={() => goTo(page + 1)} style={styles.navNext} />
        ) : (
          <Button title="처음부터" variant="soft" onPress={() => goTo(0)} style={styles.navNext} />
        )}
      </View>

      {sharing && (
        <SharePreviewSheet
          shape="story"
          kind="content"
          renderCard={(cw, ref) => <ShareWrapped ref={ref} width={cw} data={shareData} />}
          onClose={() => setSharing(false)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  dark: {
    backgroundColor: colors.primaryDeep,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  dots: {
    flexDirection: "row",
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.onPrimarySoft,
  },
  dotOn: {
    width: 22,
    backgroundColor: colors.accent,
  },
  close: {
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.onPrimaryMuted,
    padding: spacing.xs,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  kicker: {
    fontSize: fontSize.small,
    fontWeight: "800",
    letterSpacing: 1,
    color: colors.accent,
    textAlign: "center",
  },
  big: {
    fontSize: 32,
    lineHeight: 42,
    fontWeight: "900",
    color: colors.onPrimary,
    textAlign: "center",
  },
  huge: {
    fontSize: 72,
    lineHeight: 80,
    fontWeight: "900",
    color: colors.accent,
  },
  mid: {
    fontSize: fontSize.title,
    lineHeight: 32,
    fontWeight: "800",
    color: colors.onPrimary,
    textAlign: "center",
  },
  body: {
    fontSize: fontSize.body,
    lineHeight: 24,
    color: colors.onPrimaryMuted,
    textAlign: "center",
  },
  note: {
    fontSize: fontSize.label,
    color: colors.accent,
    textAlign: "center",
  },
  char: {
    width: 160,
    height: 160,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.sm,
    maxWidth: 360,
  },
  tile: {
    width: 108,
    alignItems: "center",
    gap: 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.onPrimarySoft,
  },
  tileOn: {
    backgroundColor: colors.accent,
  },
  tileEmoji: {
    fontSize: 20,
  },
  tileValue: {
    fontSize: fontSize.subtitle,
    fontWeight: "900",
    color: colors.onPrimary,
  },
  tileValueOn: {
    color: colors.onAccent,
  },
  tileLabel: {
    fontSize: fontSize.caption,
    color: colors.onPrimaryMuted,
  },
  tileLabelOn: {
    color: colors.onAccent,
  },
  pill: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  pillText: {
    fontSize: fontSize.subtitle,
    fontWeight: "900",
    color: colors.onAccent,
  },
  emoji: {
    fontSize: 72,
    lineHeight: 84,
  },
  titleBox: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
  },
  titleText: {
    fontSize: 26,
    lineHeight: 34,
    fontWeight: "900",
    color: colors.onAccent,
    textAlign: "center",
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  nameLabel: {
    fontSize: fontSize.label,
    color: colors.onPrimaryMuted,
  },
  shareButtons: {
    alignSelf: "stretch",
    gap: spacing.sm,
  },
  nav: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  navPrev: {
    flex: 1,
  },
  navNext: {
    flex: 2,
  },
});
