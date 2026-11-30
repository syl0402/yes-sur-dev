// 홈 최종 피드백 설문 카드 (2026-11-30 사용자 요청: 슬라이드 배너 안이면 잘 안 보여서 따로)
// 제목이 "[최종 피드백]"으로 시작하는 설문이 열려 있고 내가 아직 안 답했을 때만. 웰컴 미션 14일차와 같은 기준
// 포인트 카드 바로 아래. 답하면 사라진다
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { formatPoints } from "@/lib/format";
import { supabase } from "@/lib/supabase";

const FINAL_PREFIX = "[최종 피드백]";

type Final = { id: number; title: string; reward: number; closes_at: string | null };

async function fetchFinalSurvey(): Promise<Final | null> {
  const { data } = await supabase
    .from("surveys")
    .select("id, title, reward_points, closes_at")
    .like("title", `${FINAL_PREFIX}%`)
    .eq("status", "open")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data || (data.closes_at && new Date(data.closes_at).getTime() < Date.now())) return null;
  const { data: mine } = await supabase.from("responses").select("id").eq("survey_id", data.id).maybeSingle();
  return mine ? null : { id: data.id, title: data.title, reward: data.reward_points, closes_at: data.closes_at };
}

// 마감까지 남은 날 ("오늘 마감" · "n일 남음")
function daysLeft(closesAt: string | null): string | null {
  if (!closesAt) return null;
  const d = Math.ceil((new Date(closesAt).getTime() - Date.now()) / 86400000);
  return d <= 1 ? "오늘 마감" : `${d}일 남음`;
}

export default function FinalSurveyCard() {
  const [final, setFinal] = useState<Final | null>(null);

  // 홈에 돌아올 때마다 (답하면 사라지게)
  useFocusEffect(
    useCallback(() => {
      fetchFinalSurvey()
        .then(setFinal)
        .catch(() => setFinal(null));
    }, []),
  );

  if (!final) return null;
  const left = daysLeft(final.closes_at);
  const title = final.title.replace(FINAL_PREFIX, "").trim() || "옛썰, 써 보니 어땠어요?";

  return (
    <Pressable
      onPress={() => router.push({ pathname: "/survey/[id]", params: { id: String(final.id) } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityLabel={`최종 피드백 설문 ${title} 답하기`}
    >
      <View style={styles.head}>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>📝 최종 피드백 설문</Text>
        </View>
        {left && <Text style={styles.left}>{left}</Text>}
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.sub}>
        2주 동안 써 본 옛썰, 솔직하게 알려 주세요. 답하면 웰컴 미션 14일차도 완료돼요.
      </Text>
      <View style={styles.cta}>
        <Text style={styles.ctaText}>답하러 가기{final.reward > 0 ? ` · +${formatPoints(final.reward)}` : ""}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.primaryFaint,
  },
  pressed: {
    opacity: 0.85,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  badgeText: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  left: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.danger,
  },
  title: {
    fontSize: fontSize.subtitle,
    lineHeight: 25,
    fontWeight: "800",
    color: colors.text,
  },
  sub: {
    fontSize: fontSize.label,
    lineHeight: 20,
    color: colors.textStrong,
  },
  cta: {
    alignItems: "center",
    marginTop: spacing.xs,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  ctaText: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.onPrimary,
  },
});
