// 홈 "마감 임박" (2026-12-10 홈 E안, HANDOFF.md 6번): 카드 하나에 마감 가까운 설문 3줄
// 한 줄: 왼쪽 배지(오늘 마감 = 파랑 "오늘" · 그 뒤 = 연파랑 "D-n") · 제목 한 줄 · "설문 n분 · 응답 41/50명" · 오른쪽 포인트 칩
// 마감일이 있는 설문이 없으면 칸 전체를 숨긴다
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { listCardStyles } from "@/components/listCardStyles";
import Badge from "@/components/ui/Badge";
import SectionHeader from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { formatPoints } from "@/lib/format";
import type { SurveyCard } from "@/lib/surveys";

const COUNT = 3;
const DAY = 24 * 60 * 60 * 1000;
const KST = 9 * 60 * 60 * 1000;

// 오늘 마감이면 0, 내일이면 1 … (한국 날짜 기준)
function daysLeft(closesAt: string): number {
  const day = (t: number) => Math.floor((t + KST) / DAY);
  return day(new Date(closesAt).getTime()) - day(Date.now());
}

// 마감일이 있고 아직 안 지난 설문, 마감 가까운 순 3개
export function pickClosing(list: SurveyCard[]): SurveyCard[] {
  const now = Date.now();
  return list
    .filter((s) => s.closes_at && new Date(s.closes_at).getTime() > now)
    .sort((a, b) => new Date(a.closes_at ?? 0).getTime() - new Date(b.closes_at ?? 0).getTime())
    .slice(0, COUNT);
}

export default function HomeClosing({ surveys }: { surveys: SurveyCard[] }) {
  if (surveys.length === 0) return null;
  return (
    <View>
      <SectionHeader
        title="마감 임박"
        subtitle="놓치기 전에 참여해 보세요"
        actionLabel="전체 보기"
        onAction={() => router.navigate("/surveys")}
      />
      <View style={styles.card}>
        {surveys.map((s, i) => {
          const left = s.closes_at ? daysLeft(s.closes_at) : 0;
          const today = left <= 0;
          return (
            <Pressable
              key={s.id}
              onPress={() => router.push({ pathname: "/survey/[id]", params: { id: String(s.id) } })}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed]}
            >
              <View style={[styles.badge, today ? styles.badgeToday : styles.badgeSoon]}>
                <Text style={[styles.badgeText, today ? styles.badgeTextToday : styles.badgeTextSoon]}>
                  {today ? "오늘" : `D-${left}`}
                </Text>
              </View>
              <View style={styles.main}>
                <Text style={listCardStyles.title} numberOfLines={1}>
                  {s.title}
                </Text>
                <Text style={listCardStyles.sub}>
                  설문 {s.est_minutes}분 · 응답 {s.response_count}/{s.target_responses}명
                </Text>
              </View>
              {s.reward_points > 0 && <Badge label={`+${formatPoints(s.reward_points)}`} tone="accent" />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 오늘의 질문·HOT과 같은 테두리 상자. 줄 위아래 여백을 같게 (2026-12-03)
  card: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: {
    opacity: 0.6,
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeToday: {
    backgroundColor: colors.primary,
  },
  badgeSoon: {
    backgroundColor: colors.primarySoft,
  },
  badgeText: {
    fontSize: fontSize.small,
    fontWeight: "800",
  },
  badgeTextToday: {
    color: colors.onPrimary,
  },
  badgeTextSoon: {
    color: colors.primaryStrong,
  },
  main: {
    flex: 1,
    gap: 2,
  },
});
