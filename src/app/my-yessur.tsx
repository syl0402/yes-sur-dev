// ys-153 나의 옛썰 · F-703 (2026-12-02 콘텐츠 확장 4단계: 배지 모음. 5단계에 9칸 카드가 이 화면 위에 들어간다)
// 받은 배지는 색, 못 받은 배지는 회색 + 진행(21/30). 학기 칭호는 보여 주지 않는다 (학기 결산에서 공개)
import { Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import Card from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { fetchMyBadges, type MyBadge } from "@/lib/badges";

export default function MyYessur() {
  // undefined = 불러오는 중
  const [badges, setBadges] = useState<MyBadge[] | undefined>(undefined);

  useFocusEffect(
    useCallback(() => {
      fetchMyBadges()
        .then(setBadges)
        .catch(() => setBadges([]));
    }, []),
  );

  const earned = badges?.filter((b) => b.earned_at).length ?? 0;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Stack.Screen options={{ title: "나의 옛썰" }} />

      <View style={styles.secret}>
        <Text style={styles.secretTitle}>🔒 이번 학기의 나는 어떤 사람일까?</Text>
        <Text style={styles.secretText}>투표와 선택이 쌓이고 있어요. 학기 칭호는 학기말 결산에서 공개해요.</Text>
      </View>

      <Card style={styles.card}>
        <View style={styles.head}>
          <Text style={styles.title}>배지</Text>
          {badges && (
            <Text style={styles.count}>
              <Text style={styles.countStrong}>{earned}</Text> / {badges.length}
            </Text>
          )}
        </View>
        {badges === undefined ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={styles.grid}>
            {badges.map((b) => {
              const got = !!b.earned_at;
              return (
                <View key={b.code} style={[styles.badge, got && styles.badgeOn]}>
                  <View style={[styles.medal, got && styles.medalOn]}>
                    <Text style={[styles.emoji, !got && styles.emojiOff]}>{b.emoji}</Text>
                  </View>
                  <Text style={[styles.name, !got && styles.nameOff]} numberOfLines={2}>
                    {b.name}
                  </Text>
                  <Text style={styles.desc} numberOfLines={2}>
                    {got ? b.description : `${b.count} / ${b.target}`}
                  </Text>
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  secret: {
    gap: 4,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryDeep,
  },
  secretTitle: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  secretText: {
    fontSize: fontSize.small,
    lineHeight: 19,
    color: colors.onPrimaryMuted,
  },
  card: {
    gap: spacing.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  title: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
  },
  count: {
    fontSize: fontSize.label,
    color: colors.textMuted,
  },
  countStrong: {
    fontWeight: "800",
    color: colors.primary,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  badge: {
    width: "31%",
    flexGrow: 1,
    alignItems: "center",
    gap: 4,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  badgeOn: {
    backgroundColor: colors.accentSoft,
  },
  medal: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.border,
  },
  medalOn: {
    borderWidth: 2,
    borderColor: colors.accent,
    backgroundColor: colors.surface,
  },
  emoji: {
    fontSize: 24,
  },
  emojiOff: {
    opacity: 0.35,
  },
  name: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  nameOff: {
    color: colors.textMuted,
  },
  desc: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
});
