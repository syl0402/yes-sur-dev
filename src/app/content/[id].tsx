// ys-151 빙고·테스트 하기 · F-701·F-702 (2026-11-30 빙고: 해 본 적 있으면 칸 체크 → 결과 보기 · 2026-12-01 유형 테스트: TestPlay)
// 완성된 줄은 연두색 (화면 표시용 계산, 실제 결과·포인트는 서버). 전에 했으면 내 체크를 불러와 고칠 수 있다
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";

import TestPlay from "@/components/content/TestPlay";
import BottomBar from "@/components/ui/BottomBar";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import {
  type ContentDetail,
  ENABLED_KINDS,
  bingoLines,
  fetchContent,
  fetchContentResult,
  submitContent,
} from "@/lib/contents";
import { errorMessage } from "@/lib/errors";
import { isShareCode } from "@/lib/sync";
import { showNotice } from "@/lib/notice";

const GAP = 6;
const MAX_WIDTH = 430;

export default function ContentPlay() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const contentId = Number(id);
  const { width } = useWindowDimensions();
  // undefined = 불러오는 중, null = 없음
  const [content, setContent] = useState<ContentDetail | null | undefined>(undefined);
  // 체크한 칸 (칸 순서 번호, 0부터)
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchContent(contentId)
      .then(async (c) => {
        if (!alive) return;
        setContent(c);
        // 전에 했으면 내 체크를 그대로 보여 준다 (빙고만. 테스트는 처음부터 다시)
        if (c.played && c.kind === "bingo") {
          const r = await fetchContentResult(contentId).catch(() => null);
          if (!alive || !r) return;
          const ids = new Set(r.checked);
          setChecked(new Set(c.items.map((it, i) => (ids.has(it.id) ? i : -1)).filter((i) => i >= 0)));
        }
      })
      .catch(() => alive && setContent(null));
    return () => {
      alive = false;
    };
  }, [contentId]);

  const n = content?.grid_size ?? 4;
  const { cells: lineCells, lines } = useMemo(() => bingoLines(checked, n), [checked, n]);

  if (content === undefined) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "빙고" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (content === null || !ENABLED_KINDS.includes(content.kind)) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "콘텐츠" }} />
        <EmptyState title="지금은 할 수 없는 콘텐츠예요" message="곧 열려요. 커뮤니티에서 다른 콘텐츠를 해 보세요." emoji="📋" />
      </View>
    );
  }

  const finish = async (answers: { checked: number[] } | { choices: number[] }) => {
    setSending(true);
    try {
      const r = await submitContent(contentId, answers);
      router.replace({
        pathname: "/content/result",
        params: { id: String(contentId), awarded: String(r.awarded ?? 0), ...(isShareCode(from) ? { from } : {}) },
      });
    } catch (e) {
      showNotice("결과를 보지 못했어요", errorMessage(e as Error));
      setSending(false);
    }
  };

  if (content.kind === "test") {
    return (
      <>
        <Stack.Screen options={{ title: content.title }} />
        <TestPlay content={content} sending={sending} onSubmit={(choices) => finish({ choices })} />
      </>
    );
  }

  const boardWidth = Math.min(width, MAX_WIDTH) - spacing.md * 2;
  const cellSize = (boardWidth - GAP * (n - 1)) / n;

  const toggle = (i: number) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  const submit = () => finish({ checked: content.items.filter((_, i) => checked.has(i)).map((it) => it.id) });

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: content.title }} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.head}>
          {content.season && <Text style={styles.season}>{content.season}</Text>}
          <Text style={styles.title}>
            {content.emoji ? `${content.emoji} ` : ""}
            {content.title}
          </Text>
          <Text style={styles.desc}>해 본 적 있으면 칸을 눌러 체크해 주세요</Text>
        </View>

        <View style={styles.countRow}>
          <Text style={styles.count}>
            <Text style={styles.countStrong}>{checked.size}칸</Text> / {content.items.length}칸
          </Text>
          <View style={[styles.lines, lines > 0 && styles.linesOn]}>
            <Text style={[styles.linesText, lines > 0 && styles.linesTextOn]}>빙고 {lines}줄</Text>
          </View>
        </View>

        <View style={[styles.board, { width: boardWidth }]}>
          {content.items.map((it, i) => {
            const on = checked.has(i);
            const line = lineCells.has(i);
            return (
              <Pressable
                key={it.id}
                onPress={() => toggle(i)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={it.text}
                style={({ pressed }) => [
                  styles.cell,
                  { width: cellSize, height: cellSize },
                  on && styles.cellOn,
                  line && styles.cellLine,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={[styles.cellText, on && styles.cellTextOn, line && styles.cellTextLine]}>{it.text}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.hint}>연두색은 완성한 빙고 줄이에요 (가로·세로·대각선)</Text>
      </ScrollView>

      <BottomBar note={content.played ? "다시 하면 결과가 바뀌어요 · 포인트는 처음 한 번만" : undefined}>
        <Button title="결과 보기" onPress={submit} loading={sending} disabled={sending} style={styles.button} />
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
    alignItems: "center",
  },
  head: {
    alignSelf: "stretch",
    gap: spacing.xs,
  },
  season: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.primary,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: "800",
    color: colors.text,
  },
  desc: {
    fontSize: fontSize.label,
    color: colors.textMuted,
  },
  countRow: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  count: {
    fontSize: fontSize.label,
    color: colors.textMuted,
  },
  countStrong: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.primary,
  },
  lines: {
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
  },
  linesOn: {
    backgroundColor: colors.accent,
  },
  linesText: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.textMuted,
  },
  linesTextOn: {
    color: colors.onAccent,
  },
  board: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  cell: {
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cellOn: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  cellLine: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
  cellText: {
    textAlign: "center",
    fontSize: fontSize.small,
    lineHeight: 18,
    fontWeight: "600",
    color: colors.text,
  },
  cellTextOn: {
    color: colors.onPrimary,
    fontWeight: "700",
  },
  cellTextLine: {
    color: colors.onAccent,
    fontWeight: "800",
  },
  hint: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  button: {
    flex: 1,
  },
});
