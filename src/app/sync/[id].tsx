// ys-154 친구 싱크로율 · F-705 (2026-12-04 콘텐츠 확장 6단계)
// 2026-12-14 나의 옛썰 디자인 (docs/design/yessur-my-yessur-handoff MS): 파란 카드(나 ♥ 친구 · 큰 % · "우리 {별명}" · 같아요/갈렸어요 막대)
//   · 같은 선택: "둘 다 {답}" (4개 + 더 보기) · 갈린 선택: "나: {내 답}" + "○○은 다른 쪽" (상대 답은 서버가 보내지 않음, 3개 + 더 보기)
//   · 빙고 칸은 민감할 수 있어 개수에만 넣고 목록에선 뺀다 (사용자 결정 12/01) · 맨 아래 "연결 끊기" 글씨 · 고정 [결과 보내기] [같이 빙고·테스트 더 하기]
// 같이 답한 게 적으면(sync_min_common 미만) %와 목록을 숨긴다
import { Stack, router, useLocalSearchParams } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, View } from "react-native";

import AppIcon from "@/components/AppIcon";
import BottomBar from "@/components/ui/BottomBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import TitleIcon from "@/components/wrapped/TitleIcon";
import { myYessurIcons } from "@/constants/icons";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { showConfirm } from "@/lib/confirm";
import { errorMessage } from "@/lib/errors";
import { eunNeun, gwaWa } from "@/lib/josa";
import { syncGlyph, syncNickname } from "@/lib/myYessur";
import { showNotice } from "@/lib/notice";
import { supabase } from "@/lib/supabase";
import { fetchSync, getMyShareCode, removeSync, type Sync, syncInviteMessage } from "@/lib/sync";

// 처음에 보여 줄 개수 (나머지는 "더 보기")
const SAME_FIRST = 4;
const DIFF_FIRST = 3;

export default function SyncScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const syncId = Number(id);
  // undefined = 불러오는 중, null = 볼 수 없음
  const [sync, setSync] = useState<Sync | null | undefined>(undefined);
  const [myName, setMyName] = useState<string>("나");
  const [moreSame, setMoreSame] = useState(false);
  const [moreDiff, setMoreDiff] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchSync(syncId)
      .then((s) => alive && setSync(s))
      .catch(() => alive && setSync(null));
    supabase
      .from("profiles")
      .select("nickname")
      .maybeSingle()
      .then(({ data }) => alive && data?.nickname && setMyName(data.nickname));
    return () => {
      alive = false;
    };
  }, [syncId]);

  if (sync === undefined) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "우리 취향 싱크로율" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (sync === null) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "우리 취향 싱크로율" }} />
        <EmptyState title="볼 수 없는 싱크로율이에요" message="연결이 끊겼을 수 있어요." emoji="💙" />
      </View>
    );
  }

  const friend = sync.nickname;
  const enough = sync.pct !== null;
  const same = sync.same_items ?? [];
  const diff = sync.diff_items ?? [];
  const differ = sync.common - sync.same;

  const disconnect = () =>
    showConfirm({
      title: `${gwaWa(friend)} 연결을 끊을까요?`,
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

  // 결과 보내기: 우리 %(있으면) + 나랑도 해 보자는 초대 링크
  const sendResult = async () => {
    const code = await getMyShareCode();
    if (!code) {
      showNotice("링크를 만들지 못했어요", "잠시 후 다시 시도해 주세요.");
      return;
    }
    const head = enough ? `나랑 ${friend} 옛썰 취향 싱크로율 ${sync.pct}% 나왔어! ` : "";
    const message = head + syncInviteMessage(code);
    try {
      await Share.share({ message });
      supabase.rpc("log_share", { p_kind: "content" }).then(() => undefined);
    } catch {
      showNotice("보내지 못했어요", message);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "우리 취향 싱크로율",
          headerRight: () => (
            <Pressable onPress={sendResult} hitSlop={10} accessibilityLabel="결과 보내기">
              <AppIcon name={myYessurIcons.share} size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 파란 카드 */}
        <View style={styles.hero}>
          <View style={[styles.deco, styles.decoTop]} />
          <View style={[styles.deco, styles.decoBottom]} />
          <View style={styles.duo}>
            <View style={styles.person}>
              <View style={[styles.avatar, styles.avatarMe]}>
                <Text style={[styles.avatarText, styles.blue]}>{myName.slice(0, 1)}</Text>
              </View>
              <Text style={styles.who}>나</Text>
            </View>
            <AppIcon name={myYessurIcons.heart} size={26} color={colors.accent} />
            <View style={styles.person}>
              <View style={[styles.avatar, styles.avatarFriend]}>
                <Text style={[styles.avatarText, styles.blue]}>{friend.slice(0, 1)}</Text>
              </View>
              <Text style={styles.who} numberOfLines={1}>
                {friend}
              </Text>
            </View>
          </View>
          {enough ? (
            <>
              <Text style={styles.pct}>
                {sync.pct}
                <Text style={styles.pctUnit}>%</Text>
              </Text>
              <View style={styles.nickChip}>
                <Text style={styles.nickChipText}>우리 {syncNickname(sync.pct ?? 0)}</Text>
              </View>
              <View style={styles.barHead}>
                <Text style={styles.barLabel}>같이 답한 {sync.common}개</Text>
                <Text style={styles.barLabel}>
                  같아요 {sync.same} · 갈렸어요 {differ}
                </Text>
              </View>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${sync.common > 0 ? (sync.same / sync.common) * 100 : 0}%` }]} />
              </View>
            </>
          ) : (
            <>
              <Text style={styles.soon}>조금만 더!</Text>
              <Text style={styles.soonText}>
                같이 답한 게 {sync.common}개예요. {sync.min_common}개가 넘으면 싱크로율을 알려 드려요.
              </Text>
            </>
          )}
          <Text style={styles.heroFine}>빙고 · 테스트 · 커뮤니티 투표 · 오늘의 질문에서 비교했어요</Text>
        </View>

        {enough && same.length > 0 && (
          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>
                같은 선택 <Text style={[styles.cardTitle, styles.blue]}>{same.length}</Text>
              </Text>
              <Text style={styles.cardNote}>우리 둘 다 골랐어요</Text>
            </View>
            {(moreSame ? same : same.slice(0, SAME_FIRST)).map((t, i) => (
              <Row key={`s${i}`} src={t.src} question={t.question} first={i === 0}>
                <View style={[styles.answer, styles.answerSame]}>
                  <AppIcon name={myYessurIcons.heart} size={11} color={colors.primary} />
                  <Text style={[styles.answerText, styles.blue]} numberOfLines={1}>
                    둘 다 {t.answer}
                  </Text>
                </View>
              </Row>
            ))}
            {!moreSame && same.length > SAME_FIRST && (
              <Pressable onPress={() => setMoreSame(true)} hitSlop={8} style={styles.more}>
                <Text style={[styles.moreText, styles.blue]}>{same.length - SAME_FIRST}개 더 보기 ›</Text>
              </Pressable>
            )}
          </Card>
        )}

        {enough && diff.length > 0 && (
          <Card style={styles.card}>
            <View style={styles.cardHead}>
              <Text style={styles.cardTitle}>
                갈린 선택 <Text style={[styles.cardTitle, styles.muted]}>{diff.length}</Text>
              </Text>
              <Text style={styles.cardNote}>{friend}의 답은 비밀이에요</Text>
            </View>
            {(moreDiff ? diff : diff.slice(0, DIFF_FIRST)).map((t, i) => (
              <Row key={`d${i}`} src={t.src} question={t.question} first={i === 0}>
                <View style={styles.diffLine}>
                  <View style={[styles.answer, styles.answerMine]}>
                    <Text style={styles.answerText} numberOfLines={1}>
                      나: {t.mine}
                    </Text>
                  </View>
                  <Text style={styles.cardNote}>{eunNeun(friend)} 다른 쪽</Text>
                </View>
              </Row>
            ))}
            {!moreDiff && diff.length > DIFF_FIRST && (
              <Pressable onPress={() => setMoreDiff(true)} hitSlop={8} style={styles.more}>
                <Text style={styles.moreText}>{diff.length - DIFF_FIRST}개 더 보기 ›</Text>
              </Pressable>
            )}
          </Card>
        )}

        {enough && sync.answers_ok === false && (
          <Text style={styles.cardNote}>
            예전에 연결한 사이라 %와 개수만 보여요. 연결을 끊고 새 링크로 다시 연결하면 같은 선택도 볼 수 있어요.
          </Text>
        )}

        <Pressable onPress={disconnect} hitSlop={8} style={styles.disconnect}>
          <Text style={styles.disconnectText}>{gwaWa(friend)} 연결 끊기</Text>
        </Pressable>
      </ScrollView>

      <BottomBar>
        <Button title="결과 보내기" variant="soft" onPress={sendResult} style={styles.buttonSmall} />
        <Button title="같이 빙고·테스트 더 하기" onPress={() => router.navigate("/community")} style={styles.button} />
      </BottomBar>
    </View>
  );
}

// 비교 한 줄: 종류 아이콘 + 질문 + (아래) 답 칩
function Row({ src, question, first, children }: { src: string; question: string; first: boolean; children: ReactNode }) {
  const g = syncGlyph(src);
  return (
    <View style={[styles.row, !first && styles.rowLine]}>
      <View style={[styles.rowIcon, { backgroundColor: g.circle }]}>
        <TitleIcon code={g.glyph} size={22} tone="pastel" />
      </View>
      <View style={styles.rowMain}>
        <Text style={styles.question}>{question}</Text>
        {children}
      </View>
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
    paddingBottom: spacing.xl,
  },
  blue: {
    color: colors.primary,
  },
  muted: {
    color: colors.textSubtle,
  },
  // 파란 카드
  hero: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.sheet,
    backgroundColor: colors.primary,
    overflow: "hidden",
  },
  deco: {
    position: "absolute",
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.primaryStrong,
  },
  decoTop: {
    left: -60,
    top: -60,
  },
  decoBottom: {
    right: -50,
    bottom: -70,
  },
  duo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  person: {
    alignItems: "center",
    gap: 6,
    maxWidth: 90,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: {
    backgroundColor: colors.surface,
  },
  avatarFriend: {
    backgroundColor: colors.primarySoft,
  },
  avatarText: {
    fontSize: 26,
    fontWeight: "800",
  },
  who: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimaryMuted,
  },
  pct: {
    fontSize: 56,
    lineHeight: 64,
    fontWeight: "800",
    letterSpacing: -2,
    color: colors.onPrimary,
  },
  pctUnit: {
    fontSize: 28,
    letterSpacing: 0,
    color: colors.onPrimary,
  },
  nickChip: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  nickChipText: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.onAccent,
  },
  barHead: {
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: spacing.sm,
  },
  barLabel: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  barTrack: {
    alignSelf: "stretch",
    height: 12,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  soon: {
    fontSize: fontSize.title,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  soonText: {
    fontSize: fontSize.small,
    lineHeight: 19,
    color: colors.onPrimaryMuted,
    textAlign: "center",
  },
  heroFine: {
    alignSelf: "stretch",
    fontSize: fontSize.caption,
    color: colors.onPrimaryMuted,
  },
  // 같은·갈린 선택
  card: {
    gap: 0,
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  cardTitle: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.onAccent,
  },
  cardNote: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
  },
  rowLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  rowIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  rowMain: {
    flex: 1,
    gap: spacing.sm,
  },
  question: {
    fontSize: fontSize.body,
    lineHeight: 22,
    fontWeight: "700",
    color: colors.onAccent,
  },
  answer: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    maxWidth: "100%",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
  },
  answerSame: {
    backgroundColor: colors.primarySoft,
  },
  answerMine: {
    backgroundColor: colors.surfaceMuted,
  },
  answerText: {
    flexShrink: 1,
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.onAccent,
  },
  diffLine: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  more: {
    alignSelf: "center",
    paddingTop: spacing.sm + 4,
  },
  moreText: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.textStrong,
  },
  disconnect: {
    alignSelf: "center",
    paddingVertical: spacing.sm,
  },
  disconnectText: {
    fontSize: fontSize.small,
    color: colors.textMuted,
    textDecorationLine: "underline",
  },
  buttonSmall: {
    flex: 2,
  },
  button: {
    flex: 3,
  },
});
