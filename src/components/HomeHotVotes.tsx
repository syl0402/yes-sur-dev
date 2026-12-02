// 홈 "HOT 커뮤니티" (2026-12-10 홈 E안, HANDOFF.md 7번. 이전: 2026-11-10 "취향 밸런스 인기 투표" 6줄)
// 커뮤니티 HOT(get_weekly_best)에서 투표형 상위 3개: 순위 · 종류 칩 · 질문 · 결과 막대 · "n명 참여 · 댓글 n"
// 결과는 커뮤니티 카드와 같은 규칙: 내가 투표했을 때(또는 내 글)만. 안 했으면 "투표하고 결과 보기"
// 보기가 3개 이상(골라 줘)이면 막대 대신 1위 한 줄. 월드컵은 해 봤으면 지금 1위 후보
// TODO(출시 후): 급상승 ▲ 표시 — 지난 순위 기록이 없어 지금은 안 보임 (HANDOFF "HOT 급상승")
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import BalanceBar, { duelPcts } from "@/components/community/BalanceBar";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import SectionHeader from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { uiIcons } from "@/constants/icons";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { listCardStyles } from "@/components/listCardStyles";
import { fetchHot, type HotItem, hotHref, KIND_LABELS } from "@/lib/community";
import { supabase } from "@/lib/supabase";

const COUNT = 3;

// 설문 홍보·일반 글은 "투표"가 아니라서 뺀다
function isVote(h: HotItem): boolean {
  return h.kind !== "promo" && h.kind !== "free";
}

function kindChip(h: HotItem): { label: string; tone: BadgeTone } {
  if (h.kind === "worldcup") return { label: "옛썰대전", tone: "cream" };
  if (h.kind === "pick") return { label: KIND_LABELS.pick, tone: "muted" };
  return { label: KIND_LABELS[h.kind], tone: "blue" };
}

// 결과 한 칸: 막대 / 1위 한 줄 / 투표 안내
function Result({ h }: { h: HotItem }) {
  const options = h.options ?? [];
  const counts = h.counts;
  if (!counts || options.length < 2) {
    return <Text style={styles.hint}>{h.kind === "worldcup" ? "해 보고 결과 보기 ›" : "투표하고 결과 보기 ›"}</Text>;
  }
  if (h.kind === "worldcup") {
    return (
      <Text style={styles.lead} numberOfLines={1}>
        지금 1위 · {options[0]}
      </Text>
    );
  }
  if (options.length === 2) {
    return (
      <BalanceBar
        labels={[options[0], options[1]]}
        pcts={duelPcts(counts[0] ?? 0, counts[1] ?? 0)}
        myChoice={h.my_choice ?? null}
        animate={false}
      />
    );
  }
  const total = counts.reduce((a, b) => a + b, 0);
  const top = counts.indexOf(Math.max(...counts));
  return (
    <Text style={styles.lead} numberOfLines={1}>
      1위 · {options[top]} {total > 0 ? Math.round((counts[top] / total) * 100) : 0}%
    </Text>
  );
}

export default function HomeHotVotes() {
  const [items, setItems] = useState<HotItem[]>([]);

  // 홈에 돌아올 때마다 새로 (투표 수가 바뀌니까). 실패하면 칸을 숨긴다
  useFocusEffect(
    useCallback(() => {
      // 홈 전용 목록(get_home_hot, 최소 기준 없이 3개). SQL 실행 전이면 예전처럼 커뮤니티 HOT에서 골라 쓴다
      supabase.rpc("get_home_hot").then(({ data, error }) => {
        if (!error) {
          setItems(((data as HotItem[] | null) ?? []).slice(0, COUNT));
          return;
        }
        fetchHot()
          .then((list) => setItems(list.filter(isVote).slice(0, COUNT)))
          .catch(() => setItems([]));
      });
    }, []),
  );

  if (items.length === 0) return null;

  return (
    <View>
      <SectionHeader
        title="HOT 커뮤니티"
        icon={uiIcons.streak}
        iconColor={colors.hot}
        subtitle="지금 가장 많이 참여하는 투표"
        actionLabel="전체 보기"
        onAction={() => router.navigate("/community")}
      />
      <View style={styles.list}>
        {items.map((h, i) => {
          const chip = kindChip(h);
          return (
            <Pressable
              key={`${h.type}-${h.id}`}
              onPress={() => router.push(hotHref(h))}
              style={({ pressed }) => [styles.row, i > 0 && styles.rowLine, pressed && styles.pressed]}
            >
              <Text style={styles.rank}>{i + 1}</Text>
              <View style={styles.main}>
                <View style={styles.head}>
                  <Badge label={chip.label} tone={chip.tone} size="sm" />
                  <Text style={styles.question} numberOfLines={1}>
                    {h.question}
                  </Text>
                </View>
                <Result h={h} />
                <Text style={listCardStyles.sub}>
                  {h.votes.toLocaleString()}명 참여 · 댓글 {h.comment_count}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 오늘의 질문 카드와 같은 테두리 상자 (2026-12-03)
  list: {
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
    gap: spacing.md,
    paddingVertical: spacing.sm + 4,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  pressed: {
    opacity: 0.6,
  },
  // 순위 숫자: 모두 남색 (HANDOFF)
  rank: {
    width: 16,
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
  },
  main: {
    flex: 1,
    gap: spacing.sm,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  question: {
    flex: 1,
    fontSize: fontSize.body,
    fontWeight: "700",
    color: colors.text,
  },
  hint: {
    fontSize: fontSize.small,
    fontWeight: "600",
    color: colors.primary,
  },
  lead: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.primary,
  },
});
