// 커뮤니티 배너 한 장: 빙고·테스트 (2026-11-30, 커뮤니티 배너 = "같이 노는 것")
// 열린 콘텐츠 중 새 것(배너 기간)을, 없으면 맨 앞 것을 보여 주고, 누르면 [테스트·빙고] 탭으로
import { Image } from "expo-image";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { type ContentItem, characterImage, fetchContents } from "@/lib/contents";

type Props = { width: number; height: number; onPress: () => void };

export default function ContentTeaserBanner({ width, height, onPress }: Props) {
  const [items, setItems] = useState<ContentItem[]>([]);

  useFocusEffect(
    useCallback(() => {
      fetchContents()
        .then(setItems)
        .catch(() => setItems([]));
    }, []),
  );

  const first = items.find((c) => c.featured) ?? items[0];
  const tests = items.filter((c) => c.kind === "test").length;

  return (
    <Pressable onPress={onPress} style={[styles.slide, { width, height }]} accessibilityLabel="테스트·빙고 보러 가기">
      <View style={styles.main}>
        <Text style={styles.kicker}>테스트 · 빙고</Text>
        <Text style={styles.title} numberOfLines={2}>
          {first ? `${first.emoji ? `${first.emoji} ` : ""}${first.title}` : "나는 어떤 대학생일까?"}
        </Text>
        <Text style={styles.sub}>
          {tests > 0 ? `유형 테스트 ${tests}개 · ` : ""}결과를 친구와 비교해 보세요
        </Text>
        <View style={styles.go}>
          <Text style={styles.goText}>하러 가기</Text>
        </View>
      </View>
      <Image source={characterImage("question")} style={styles.char} contentFit="contain" accessible={false} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slide: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: spacing.lg,
    backgroundColor: colors.accent,
    overflow: "hidden",
  },
  main: {
    flex: 1,
    gap: spacing.xs,
    alignSelf: "center",
  },
  kicker: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onAccentSoft,
  },
  title: {
    fontSize: fontSize.title,
    lineHeight: 30,
    fontWeight: "900",
    color: colors.onAccent,
  },
  sub: {
    fontSize: fontSize.small,
    color: colors.onAccentSoft,
  },
  go: {
    alignSelf: "flex-start",
    marginTop: spacing.sm,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.onAccent,
  },
  goText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  char: {
    width: 120,
    height: 120,
    marginBottom: -spacing.md,
  },
});
