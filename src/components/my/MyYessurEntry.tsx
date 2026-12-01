// 마이 홈 "나의 옛썰" 입구 카드 (2026-12-14 나의 옛썰 디자인 MyEntryA)
// 연파랑 카드: 왼쪽 "나의 옛썰 ›" · "고른 카드 n장 · 배지 n/n" · 결산 기간이면 남색 "결산 도착" 칩
// 오른쪽: 앨범 앞 3장을 작은 흰 카드로 부채처럼 (-10° · 0° · 10°). 누르면 나의 옛썰
// 홈에 돌아올 때마다 새로 (카드·배지가 바뀌니까). 실패한 값은 빼고 보여 준다
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import AppIcon from "@/components/AppIcon";
import { CardIcon } from "@/components/myCard/CardTile";
import { Text } from "@/components/ui/Text";
import { myYessurIcons } from "@/constants/icons";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { fetchMyBadges } from "@/lib/badges";
import { buildCard, fetchMyCard, type LibraryItem } from "@/lib/myCard";
import { fetchMyWrapped } from "@/lib/wrapped";

const FAN = [
  { rotate: "-10deg", left: 0, top: 14, z: 1 },
  { rotate: "0deg", left: 40, top: 0, z: 3 },
  { rotate: "10deg", left: 80, top: 14, z: 2 },
];

export default function MyYessurEntry() {
  const [front, setFront] = useState<(LibraryItem | null)[]>([null, null, null]);
  const [picked, setPicked] = useState<number | null>(null);
  const [badge, setBadge] = useState<{ got: number; all: number } | null>(null);
  const [wrapped, setWrapped] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchMyCard()
        .then(({ library, picks }) => {
          const slots = buildCard(library, picks);
          setFront(slots.slice(0, 3).map((s) => s.item));
          setPicked(slots.filter((s) => s.item).length);
        })
        .catch(() => setPicked(null));
      fetchMyBadges()
        .then((b) => setBadge({ got: b.filter((x) => x.earned_at).length, all: b.length }))
        .catch(() => setBadge(null));
      fetchMyWrapped().then((w) => setWrapped(!!(w?.available && w.banner)));
    }, []),
  );

  const line = [picked !== null ? `고른 카드 ${picked}장` : null, badge ? `배지 ${badge.got}/${badge.all}` : null].filter(Boolean).join(" · ");

  return (
    <Pressable
      onPress={() => router.push("/my-yessur")}
      accessibilityLabel={`나의 옛썰 ${line}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Text style={styles.title}>나의 옛썰</Text>
          <AppIcon name={myYessurIcons.forward} size={18} color={colors.primary} />
        </View>
        {!!line && <Text style={styles.sub}>{line}</Text>}
        {wrapped && (
          <View style={styles.chip}>
            <Text style={styles.chipText}>결산 도착</Text>
          </View>
        )}
      </View>
      <View style={styles.fan} accessible={false}>
        {FAN.map((f, i) => {
          const it = front[i];
          return (
            <View key={i} style={[styles.mini, { left: f.left, top: f.top, zIndex: f.z, transform: [{ rotate: f.rotate }] }]}>
              {it ? <CardIcon item={it} size={34} /> : <View style={styles.miniEmpty} />}
              <View style={styles.miniLine} />
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 112,
    paddingVertical: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primarySoft,
    overflow: "hidden",
  },
  pressed: {
    opacity: 0.8,
  },
  main: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  title: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.onAccent,
  },
  sub: {
    fontSize: fontSize.small,
    color: colors.textStrong,
  },
  chip: {
    alignSelf: "flex-start",
    marginTop: spacing.xs,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.onAccent,
  },
  chipText: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  // 부채꼴 작은 카드 3장
  fan: {
    width: 136,
    height: 84,
  },
  mini: {
    position: "absolute",
    width: 56,
    height: 70,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  miniEmpty: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryFaint,
  },
  miniLine: {
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primarySoft,
  },
});
