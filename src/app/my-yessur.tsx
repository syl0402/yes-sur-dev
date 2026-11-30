// ys-153 나의 옛썰 · F-703·F-704 (2026-12-02 배지 모음 · 2026-12-03 9칸 카드: 자동 추천 + 칸 바꾸기 + 공유)
// 카드 = "내가 보여 주고 싶은 나". 학기 칭호·소수 의견 %는 보여 주지 않는다 (학기 결산에서 공개)
import { Stack, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, useWindowDimensions, View } from "react-native";

import CardPicker from "@/components/myCard/CardPicker";
import CardTile from "@/components/myCard/CardTile";
import { type MyCardShare, ShareMyCard } from "@/components/share/CommunityShareCards";
import SharePreviewSheet from "@/components/share/SharePreviewSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { fetchMyBadges, type MyBadge } from "@/lib/badges";
import { errorMessage } from "@/lib/errors";
import { buildCard, fetchMyCard, type LibraryItem, setCardSlot } from "@/lib/myCard";
import { showNotice } from "@/lib/notice";
import { supabase } from "@/lib/supabase";
import { fetchMySyncs, getMyShareCode, type Sync, syncInviteMessage } from "@/lib/sync";
import { fetchMyWrapped } from "@/lib/wrapped";

const GAP = 8;
const MAX_WIDTH = 430;
// 빈칸에 보여 줄 "다음에 할 것"
const EMPTY_HINTS = ["빙고 하기", "테스트 하기", "월드컵 하기", "투표하기"];

export default function MyYessur() {
  const { width } = useWindowDimensions();
  // undefined = 불러오는 중
  const [badges, setBadges] = useState<MyBadge[] | undefined>(undefined);
  const [library, setLibrary] = useState<LibraryItem[] | undefined>(undefined);
  const [picks, setPicks] = useState<{ slot: number; key: string }[]>([]);
  // 칸 바꾸기 창을 연 칸 번호
  const [editing, setEditing] = useState<number | null>(null);
  const [sharing, setSharing] = useState(false);
  const [withName, setWithName] = useState(true);
  const [me, setMe] = useState<{ nickname: string | null; school: string | null }>({ nickname: null, school: null });
  // 싱크로율 친구 (2026-12-04)
  const [syncs, setSyncs] = useState<Sync[] | undefined>(undefined);
  // 학기 결산이 열렸으면 그 학기 이름 (2026-12-05)
  const [wrapped, setWrapped] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [b, card, { data: p }, s] = await Promise.all([
      fetchMyBadges().catch(() => []),
      fetchMyCard().catch(() => ({ library: [], picks: [] })),
      supabase.from("profiles").select("nickname, universities(name)").maybeSingle(),
      fetchMySyncs().catch(() => []),
    ]);
    setSyncs(s);
    fetchMyWrapped().then((w) => setWrapped(w?.available ? (w.semester ?? "이번 학기") : null));
    setBadges(b);
    setLibrary(card.library);
    setPicks(card.picks);
    const uni = p?.universities as { name: string } | { name: string }[] | null | undefined;
    setMe({ nickname: p?.nickname ?? null, school: (Array.isArray(uni) ? uni[0]?.name : uni?.name) ?? null });
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const slots = library ? buildCard(library, picks) : [];
  const inCard = new Set(slots.map((s) => s.item?.key).filter((k): k is string => !!k));
  const boardWidth = Math.min(width, MAX_WIDTH) - spacing.md * 4;
  const tile = (boardWidth - GAP * 2) / 3;
  const earned = badges?.filter((b) => b.earned_at).length ?? 0;

  const pick = async (key: string | null) => {
    if (editing === null) return;
    const slot = editing;
    setEditing(null);
    try {
      await setCardSlot(slot, key);
      await load();
    } catch (e) {
      showNotice("칸을 바꾸지 못했어요", errorMessage(e as Error));
    }
  };

  // 싱크로율만 보자는 링크 (2026-12-01). 웰컴 미션 공유로도 센다
  const inviteSync = async () => {
    const code = await getMyShareCode();
    if (!code) {
      showNotice("링크를 만들지 못했어요", "잠시 후 다시 시도해 주세요.");
      return;
    }
    const message = syncInviteMessage(code);
    try {
      await Share.share({ message });
      supabase.rpc("log_share", { p_kind: "content" }).then(() => undefined);
    } catch {
      showNotice("링크를 보내지 못했어요", message);
    }
  };

  const share: MyCardShare = {
    title: `요즘의 ${withName && me.nickname ? me.nickname : "나"}`,
    tiles: slots.map((s) =>
      s.item ? { label: s.item.label, name: s.item.name, emoji: s.item.emoji, character: s.item.character, kind: s.item.kind } : null,
    ),
    who: [withName ? me.nickname : null, me.school].filter(Boolean).join(" · "),
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "나의 옛썰" }} />
      <ScrollView contentContainerStyle={styles.container}>
        {wrapped && (
          <Button title={`🎁 ${wrapped} 결산 보기`} onPress={() => router.push("/wrapped")} />
        )}

        {/* 9칸 카드 */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>MY YES SUR</Text>
            <Text style={styles.cardSub}>{picks.length > 0 ? "칸을 눌러 바꿀 수 있어요" : "자동 추천으로 채웠어요 · 칸을 눌러 바꾸기"}</Text>
          </View>
          {library === undefined ? (
            <ActivityIndicator color={colors.onPrimary} style={styles.loading} />
          ) : (
            <View style={[styles.grid, { width: boardWidth }]}>
              {slots.map((s, i) => (
                <CardTile
                  key={i}
                  item={s.item}
                  size={tile}
                  emptyLabel={EMPTY_HINTS[i % EMPTY_HINTS.length]}
                  onPress={() => setEditing(i)}
                />
              ))}
            </View>
          )}
          <Text style={styles.secret}>🔒 이번 학기 칭호는 학기말 결산에서 공개해요</Text>
        </View>

        {/* 카드 이미지 공유는 폰 앱에서만 (웹은 안내만, 2026-12-01) */}
        {Platform.OS !== "web" ? (
          <>
            <View style={styles.nameRow}>
              <Text style={styles.nameLabel}>공유 이미지에 닉네임 넣기</Text>
              <Switch
                value={withName}
                onValueChange={setWithName}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor={colors.surface}
              />
            </View>
            <Button title="카드 공유" onPress={() => setSharing(true)} disabled={!library} />
          </>
        ) : (
          <Text style={styles.desc}>카드 이미지 공유는 옛썰 앱에서 할 수 있어요.</Text>
        )}

        {/* 싱크로율 친구 */}
        <Card style={styles.badgeCard}>
          <Text style={styles.badgeTitle}>싱크로율 친구</Text>
          <Text style={styles.desc}>둘 다 답한 빙고·테스트, 커뮤니티 투표, 오늘의 질문으로 비교해요.</Text>
          {syncs === undefined ? (
            <ActivityIndicator color={colors.primary} />
          ) : syncs.length === 0 ? (
            <Text style={styles.desc}>
              아래 버튼으로 친구에게 링크를 보내 보세요. 친구가 링크로 들어와 연결하면 둘의 싱크로율을 볼 수 있어요.
            </Text>
          ) : (
            syncs.map((s) => (
              <Pressable
                key={s.id}
                onPress={() => router.push({ pathname: "/sync/[id]", params: { id: String(s.id) } })}
                style={({ pressed }) => [styles.syncRow, pressed && styles.pressed]}
              >
                <Text style={styles.syncName}>💙 {s.nickname}</Text>
                <Text style={styles.syncPct}>{s.pct !== null ? `${s.pct}%` : "같이 더 답해 보세요"}</Text>
              </Pressable>
            ))
          )}
          <Button title="친구에게 싱크로율 링크 보내기" variant="soft" onPress={inviteSync} />
        </Card>

        {/* 배지 */}
        <Card style={styles.badgeCard}>
          <View style={styles.badgeHead}>
            <Text style={styles.badgeTitle}>배지</Text>
            {badges && (
              <Text style={styles.count}>
                <Text style={styles.countStrong}>{earned}</Text> / {badges.length}
              </Text>
            )}
          </View>
          {badges === undefined ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.badgeGrid}>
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

      {editing !== null && library && (
        <CardPicker
          slot={editing}
          library={library}
          inCard={inCard}
          currentKey={slots[editing]?.item?.key ?? null}
          picked={slots[editing]?.picked ?? false}
          onPick={pick}
          onClose={() => setEditing(null)}
        />
      )}
      {sharing && (
        <SharePreviewSheet
          shape="story"
          kind="content"
          renderCard={(w, ref) => <ShareMyCard ref={ref} width={w} data={share} />}
          onClose={() => setSharing(false)}
        />
      )}
    </View>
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
  card: {
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryDeep,
  },
  cardHead: {
    alignSelf: "stretch",
    gap: 2,
  },
  cardTitle: {
    fontSize: fontSize.body,
    fontWeight: "900",
    color: colors.onPrimary,
  },
  cardSub: {
    fontSize: fontSize.small,
    color: colors.onPrimaryMuted,
  },
  loading: {
    marginVertical: spacing.xl,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  secret: {
    alignSelf: "stretch",
    fontSize: fontSize.caption,
    color: colors.onPrimaryMuted,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.xs,
  },
  nameLabel: {
    fontSize: fontSize.label,
    color: colors.textStrong,
  },
  syncRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
  },
  syncName: {
    fontSize: fontSize.body,
    fontWeight: "700",
    color: colors.text,
  },
  syncPct: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.primary,
  },
  pressed: {
    opacity: 0.6,
  },
  badgeCard: {
    gap: spacing.md,
  },
  badgeHead: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  badgeTitle: {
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
  badgeGrid: {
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
