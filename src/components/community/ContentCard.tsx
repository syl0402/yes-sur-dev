// 커뮤니티 [테스트·빙고] 목록 카드 (2026-11-30 콘텐츠 확장). 모양은 월드컵 카드와 같은 목록 카드
// 새 콘텐츠(홈 배너 기간)는 NEW · 처음 참여 포인트가 남았으면 +10P · 했으면 내 결과와 [결과 보기]
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";

import { listCardStyles } from "@/components/listCardStyles";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { type ContentItem, KIND_LABELS } from "@/lib/contents";
import { formatPoints } from "@/lib/format";

export default function ContentCard({ item: c }: { item: ContentItem }) {
  const play = () => router.push({ pathname: "/content/[id]", params: { id: String(c.id) } });
  const see = () => router.push({ pathname: "/content/result", params: { id: String(c.id) } });
  const kindLabel = c.kind === "bingo" && c.grid_size ? `${KIND_LABELS.bingo} ${c.grid_size}×${c.grid_size}` : KIND_LABELS[c.kind];

  return (
    <Card onPress={c.played ? see : play} style={[listCardStyles.card, styles.card]}>
      <View style={styles.head}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{kindLabel}</Text>
        </View>
        {c.featured && <Badge label="NEW" tone="hot" />}
        {c.reward > 0 && <Badge label={`+${formatPoints(c.reward)}`} tone="lime" />}
        <Text style={styles.meta} numberOfLines={1}>
          {c.season ?? "옛썰 공식"}
        </Text>
      </View>
      <Text style={styles.title}>
        {c.emoji ? `${c.emoji} ` : ""}
        {c.title}
      </Text>
      {!!c.description && <Text style={styles.desc}>{c.description}</Text>}
      {c.played && c.my_result && (
        <View style={styles.mine}>
          <Text style={styles.mineText}>내 결과 · {c.my_result}</Text>
        </View>
      )}
      <View style={styles.footer}>
        <Text style={styles.plays}>참여 {c.plays.toLocaleString()}명</Text>
        {c.played ? (
          <View style={styles.buttons}>
            <Button title="다시 하기" variant="outline" small onPress={play} />
            <Button title="결과 보기" variant="soft" small onPress={see} />
          </View>
        ) : (
          <Button title="하러 가기" variant="soft" small onPress={play} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  badgeText: {
    fontSize: fontSize.caption,
    lineHeight: 20,
    fontWeight: "600",
    color: colors.primaryStrong,
  },
  meta: {
    flex: 1,
    textAlign: "right",
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  title: {
    fontSize: fontSize.body,
    lineHeight: 23,
    fontWeight: "800",
    color: colors.text,
  },
  desc: {
    fontSize: fontSize.label,
    color: colors.textMuted,
  },
  mine: {
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  mineText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onAccentSoft,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  plays: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  buttons: {
    flexDirection: "row",
    gap: spacing.xs,
  },
});
