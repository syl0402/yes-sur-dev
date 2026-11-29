// 홈 새 콘텐츠 배너 (2026-12-01 콘텐츠 확장): 홈 배너 기간(featured) 안의 빙고·테스트 하나를 맨 위 근처에
// 누르면 바로 그 콘텐츠로. 했으면 "내 결과 보기". 없거나 불러오기 실패면 숨긴다
import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { type ContentItem, characterImage, fetchContents } from "@/lib/contents";
import { formatPoints } from "@/lib/format";

export default function HomeContentBanner() {
  const [item, setItem] = useState<ContentItem | null>(null);

  // 홈에 돌아올 때마다 새로 (했는지·포인트 받았는지가 바뀌니까)
  useFocusEffect(
    useCallback(() => {
      fetchContents()
        .then((list) => setItem(list.find((c) => c.featured) ?? null))
        .catch(() => setItem(null));
    }, []),
  );

  if (!item) return null;

  const open = () =>
    router.push(
      item.played
        ? { pathname: "/content/result", params: { id: String(item.id) } }
        : { pathname: "/content/[id]", params: { id: String(item.id) } },
    );

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityLabel={`${item.title} ${item.played ? "내 결과 보기" : "하러 가기"}`}
    >
      <View style={styles.main}>
        <Text style={styles.kicker}>NEW{item.season ? ` · ${item.season}` : ""}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {item.emoji ? `${item.emoji} ` : ""}
          {item.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {item.played
            ? `내 결과 · ${item.my_result ?? ""}`
            : `참여 ${item.plays.toLocaleString()}명${item.reward > 0 ? ` · 처음 참여 +${formatPoints(item.reward)}` : ""}`}
        </Text>
        <View style={styles.go}>
          <Text style={styles.goText}>{item.played ? "내 결과 보기" : "하러 가기"}</Text>
        </View>
      </View>
      <Image source={characterImage("question")} style={styles.char} contentFit="contain" accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.85,
  },
  main: {
    flex: 1,
    gap: 4,
  },
  kicker: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onAccentSoft,
  },
  title: {
    fontSize: fontSize.subtitle,
    lineHeight: 24,
    fontWeight: "900",
    color: colors.onAccent,
  },
  sub: {
    fontSize: fontSize.small,
    color: colors.onAccentSoft,
  },
  go: {
    alignSelf: "flex-start",
    marginTop: spacing.xs,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.onAccent,
  },
  goText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  char: {
    width: 76,
    height: 76,
    marginBottom: -spacing.sm,
  },
});
