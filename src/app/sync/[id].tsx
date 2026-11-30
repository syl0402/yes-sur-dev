// ys-154 친구 싱크로율 · F-705 (2026-12-04 콘텐츠 확장 6단계, 시안 ⑩)
// 둘 다 답한 빙고·테스트·투표·오늘의 질문 중 같은 선택 비율. 상대가 무엇을 골랐는지는 보여 주지 않고 같은지·다른지만
// 같이 답한 게 적으면(sync_min_common 미만) %를 숨긴다. 연결 끊기는 어느 쪽이든
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";

import BottomBar from "@/components/ui/BottomBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { showConfirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { showNotice } from "@/lib/notice";
import { fetchSync, removeSync, type Sync } from "@/lib/sync";

export default function SyncScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const syncId = Number(id);
  // undefined = 불러오는 중, null = 볼 수 없음
  const [sync, setSync] = useState<Sync | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    fetchSync(syncId)
      .then((s) => alive && setSync(s))
      .catch(() => alive && setSync(null));
    return () => {
      alive = false;
    };
  }, [syncId]);

  if (sync === undefined) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "싱크로율" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (sync === null) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "싱크로율" }} />
        <EmptyState title="볼 수 없는 싱크로율이에요" message="연결이 끊겼을 수 있어요." emoji="💙" />
      </View>
    );
  }

  const disconnect = () =>
    showConfirm({
      title: `${sync.nickname}님과 연결을 끊을까요?`,
      message: "둘 다 서로의 싱크로율을 볼 수 없게 돼요. 다시 링크를 주고받으면 연결할 수 있어요.",
      okLabel: "끊기",
      cancelLabel: "취소",
      destructive: true,
      onOk: async () => {
        try {
          await removeSync(sync.id);
          router.back();
        } catch (e) {
          showNotice("끊지 못했어요", errorMessage(e as Error));
        }
      },
    });

  const enough = sync.pct !== null;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "우리 취향 싱크로율" }} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.duo}>
          <Text style={styles.who}>나</Text>
          <Text style={styles.heart}>💙</Text>
          <Text style={styles.who}>{sync.nickname}</Text>
        </View>

        <View style={styles.score}>
          {enough ? (
            <>
              <Text style={styles.scoreSmall}>빙고·테스트·커뮤니티 투표·오늘의 질문 중</Text>
              <Text style={styles.scoreSmall}>같이 답한 {sync.common}개 중</Text>
              <Text style={styles.scoreBig}>{sync.same}개 같아요</Text>
              <Text style={styles.scorePct}>싱크로율 {sync.pct}%</Text>
            </>
          ) : (
            <>
              <Text style={styles.scoreSmall}>같이 답한 게 {sync.common}개예요</Text>
              <Text style={styles.scoreBig}>조금만 더!</Text>
              <Text style={styles.scoreNote}>
                {sync.min_common}개가 넘으면 싱크로율을 알려 드려요. 같은 빙고·테스트·투표·오늘의 질문에 답해 보세요.
              </Text>
            </>
          )}
        </View>

        {enough && (sync.same_items?.length ?? 0) > 0 && (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>✓ 같은 선택</Text>
            {sync.same_items?.map((t) => (
              <Text key={t} style={styles.item} numberOfLines={2}>
                {t}
              </Text>
            ))}
          </Card>
        )}
        {enough && (sync.diff_items?.length ?? 0) > 0 && (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>✕ 갈린 선택</Text>
            {sync.diff_items?.map((t) => (
              <Text key={t} style={styles.item} numberOfLines={2}>
                {t}
              </Text>
            ))}
          </Card>
        )}
        <Text style={styles.fine}>갈린 선택에서 상대가 무엇을 골랐는지는 보여 주지 않아요. 같은 선택은 나와 같은 답을 골랐다는 뜻이에요.</Text>
      </ScrollView>

      <BottomBar>
        <Button title="연결 끊기" variant="outline" onPress={disconnect} style={styles.button} />
        <Button title="빙고·테스트 더 하기" onPress={() => router.navigate("/community")} style={styles.button} />
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  duo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  who: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
  },
  heart: {
    fontSize: 24,
  },
  score: {
    alignItems: "center",
    gap: 4,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.accentSoft,
  },
  scoreSmall: {
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.onAccentSoft,
  },
  scoreBig: {
    fontSize: fontSize.hero,
    fontWeight: "900",
    color: colors.text,
  },
  scorePct: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.primary,
  },
  scoreNote: {
    fontSize: fontSize.small,
    lineHeight: 19,
    color: colors.textStrong,
    textAlign: "center",
  },
  card: {
    gap: spacing.sm,
  },
  cardTitle: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.text,
  },
  item: {
    fontSize: fontSize.label,
    color: colors.textStrong,
  },
  fine: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
  button: {
    flex: 1,
  },
});
