// ys-153 나의 옛썰 · F-703·F-704·F-705 (2026-12-02 배지 · 2026-12-03 9칸 카드 · 2026-12-04 싱크로율)
// 2026-12-14 나의 옛썰 디자인 (docs/design/yessur-my-yessur-handoff MD): 헤더 공유 · 결산 카드(결산 기간) · 내가 고른 9장(연파랑 앨범)
//   · 배지 스티커(가까운 배지 한 줄 + 진행 고리) · 싱크로율 친구(제일 잘 통하는 친구 크게 + 목록 + 초대 버튼)
// 카드 = "내가 보여 주고 싶은 나". 학기 칭호·소수 의견 %는 보여 주지 않는다 (학기 결산에서 공개)
import { Stack, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import AppIcon from "@/components/AppIcon";
import CardPicker from "@/components/myCard/CardPicker";
import CardTile from "@/components/myCard/CardTile";
import { type MyCardShare, ShareMyCard } from "@/components/share/CommunityShareCards";
import SharePreviewSheet from "@/components/share/SharePreviewSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import TitleIcon from "@/components/wrapped/TitleIcon";
import { myYessurIcons } from "@/constants/icons";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { fetchMyBadges, type MyBadge } from "@/lib/badges";
import { errorMessage } from "@/lib/errors";
import { irang } from "@/lib/josa";
import { buildCard, fetchMyCard, type LibraryItem, setCardSlot } from "@/lib/myCard";
import { badgeGlyph, syncNickname } from "@/lib/myYessur";
import { showNotice } from "@/lib/notice";
import { supabase } from "@/lib/supabase";
import { fetchMySyncs, getMyShareCode, type Sync, syncInviteMessage } from "@/lib/sync";
import { fetchMyWrapped } from "@/lib/wrapped";

// 카드 이미지 공유(화면 찍기)는 폰 앱에서만
const CAN_SHARE_IMAGE = Platform.OS !== "web";
const GAP = spacing.sm;
const MAX_WIDTH = 430;
// 빈칸에 보여 줄 "다음에 할 것"
const EMPTY_HINTS = ["빙고 하기", "테스트 하기", "옛썰대전 하기", "투표하기"];
// 배지 진행 고리
const RING = 60;
const RING_R = 27;
const RING_C = 2 * Math.PI * RING_R;

export default function MyYessur() {
  const { width } = useWindowDimensions();
  // undefined = 불러오는 중
  const [badges, setBadges] = useState<MyBadge[] | undefined>(undefined);
  const [library, setLibrary] = useState<LibraryItem[] | undefined>(undefined);
  const [picks, setPicks] = useState<{ slot: number; key: string }[]>([]);
  // 칸 바꾸기 창을 연 칸 번호
  const [editing, setEditing] = useState<number | null>(null);
  // [편집]을 누르면 자리 번호와 안내가 보인다
  const [editMode, setEditMode] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [withName, setWithName] = useState(true);
  const [me, setMe] = useState<{ nickname: string | null; school: string | null }>({ nickname: null, school: null });
  const [syncs, setSyncs] = useState<Sync[] | undefined>(undefined);
  // 학기 결산이 열렸으면 그 학기 이름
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
  // 앨범 안쪽 폭: 화면 여백 16 + 앨범 여백 16 (양쪽)
  const boardWidth = Math.min(width, MAX_WIDTH) - spacing.md * 4;
  const tile = (boardWidth - GAP * 2) / 3;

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

  // 배지: 진행률 높은 순 (받은 것 먼저) · 가장 가까운 못 받은 배지 하나
  const ratio = (b: MyBadge) => (b.earned_at ? 1 : b.target > 0 ? b.count / b.target : 0);
  const sortedBadges = badges ? [...badges].sort((a, b) => ratio(b) - ratio(a)) : [];
  const earned = sortedBadges.filter((b) => b.earned_at).length;
  const nearest = sortedBadges.find((b) => !b.earned_at);

  // 싱크로율: 제일 잘 통하는 친구 1명 + 나머지
  const ranked = syncs ? [...syncs].sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1)) : [];
  const best = ranked[0]?.pct != null ? ranked[0] : null;
  const rest = best ? ranked.slice(1) : ranked;
  const myInitial = (me.nickname ?? "나").slice(0, 1);
  const openSync = (s: Sync) => router.push({ pathname: "/sync/[id]", params: { id: String(s.id) } });

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: "나의 옛썰",
          headerRight: CAN_SHARE_IMAGE
            ? () => (
                <Pressable onPress={() => setSharing(true)} hitSlop={10} accessibilityLabel="내 카드 공유" disabled={!library}>
                  <AppIcon name={myYessurIcons.share} size={22} color={colors.text} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 결산 카드 (결산 기간에만) */}
        {wrapped && (
          <Pressable onPress={() => router.push("/wrapped")} style={({ pressed }) => [styles.wrapped, pressed && styles.pressed]}>
            <View style={styles.giftBox}>
              <Gift />
            </View>
            <View style={styles.flex}>
              <Text style={styles.wrappedKicker}>{wrapped} 결산</Text>
              <Text style={styles.wrappedTitle}>이번 학기 나의 칭호는?</Text>
            </View>
            <Text style={styles.wrappedGo}>열어 보기 ›</Text>
          </Pressable>
        )}

        {/* 내가 고른 9장 (연파랑 앨범) */}
        <View style={styles.album}>
          <View style={styles.albumHead}>
            <View style={styles.flex}>
              <Text style={styles.h2}>내가 고른 9장</Text>
              <Text style={styles.sub}>
                {editMode ? "바꿀 자리를 눌러요" : `모은 카드 ${library?.length ?? 0}장 중에서 골랐어요`}
              </Text>
            </View>
            <Pressable onPress={() => setEditMode((v) => !v)} style={[styles.pill, styles.pillWhite]} accessibilityRole="button">
              <AppIcon name={myYessurIcons.edit} size={12} color={colors.primary} />
              <Text style={[styles.pillText, styles.blue]}>{editMode ? "완료" : "편집"}</Text>
            </Pressable>
            {CAN_SHARE_IMAGE && (
              <Pressable onPress={() => setSharing(true)} style={[styles.pill, styles.pillBlue]} accessibilityRole="button" disabled={!library}>
                <Text style={[styles.pillText, styles.white]}>공유</Text>
              </Pressable>
            )}
          </View>
          {library === undefined ? (
            <ActivityIndicator color={colors.primary} style={styles.loading} />
          ) : (
            <View style={[styles.grid, { width: boardWidth }]}>
              {slots.map((s, i) => (
                <View key={i}>
                  <CardTile
                    item={s.item}
                    width={tile}
                    height={tile * 1.15}
                    emptyLabel={EMPTY_HINTS[i % EMPTY_HINTS.length]}
                    onPress={() => setEditing(i)}
                  />
                  {editMode && (
                    <View style={styles.slotNo} pointerEvents="none">
                      <Text style={styles.slotNoText}>{i + 1}</Text>
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
          {CAN_SHARE_IMAGE && (
            <View style={styles.nameRow}>
              <Text style={styles.nameLabel}>공유 이미지에 닉네임 넣기</Text>
              <Switch
                value={withName}
                onValueChange={setWithName}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor={colors.surface}
              />
            </View>
          )}
        </View>

        {/* 배지 스티커 */}
        <Card style={styles.section}>
          <View>
            <Text style={styles.h2}>배지 스티커</Text>
            {badges && (
              <Text style={styles.sub}>
                {badges.length}개 중 {earned}개 모았어요
              </Text>
            )}
          </View>
          {badges === undefined ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <>
              {nearest && (
                <View style={styles.nearest}>
                  <View style={styles.nearestIcon}>
                    <TitleIcon code={badgeGlyph(nearest.code)} size={22} tone="pastel" />
                  </View>
                  <Text style={styles.nearestText} numberOfLines={1}>
                    {nearest.name}까지 <Text style={[styles.nearestText, styles.blue]}>{Math.max(0, nearest.target - nearest.count)}번</Text>{" "}
                    남았어요
                  </Text>
                  <Text style={styles.nearestCount}>
                    {nearest.count} / {nearest.target}
                  </Text>
                </View>
              )}
              <View style={styles.badgeGrid}>
                {sortedBadges.map((b) => {
                  const got = !!b.earned_at;
                  return (
                    <View key={b.code} style={styles.badge}>
                      <View style={[styles.medal, got && styles.medalOn]}>
                        {!got && (
                          <Svg width={RING} height={RING} style={styles.ring}>
                            <Circle cx={RING / 2} cy={RING / 2} r={RING_R} fill="none" stroke={colors.border} strokeWidth={3} />
                            <Circle
                              cx={RING / 2}
                              cy={RING / 2}
                              r={RING_R}
                              fill="none"
                              stroke={colors.primaryMuted}
                              strokeWidth={3}
                              strokeLinecap="round"
                              strokeDasharray={`${RING_C * ratio(b)} ${RING_C}`}
                            />
                          </Svg>
                        )}
                        <TitleIcon code={badgeGlyph(b.code)} size={28} tone={got ? "pastel" : "muted"} />
                        {got && (
                          <View style={styles.medalCheck}>
                            <AppIcon name={myYessurIcons.check} size={11} color={colors.onPrimary} />
                          </View>
                        )}
                      </View>
                      <Text style={styles.badgeName} numberOfLines={2}>
                        {b.name}
                      </Text>
                      <Text style={[styles.badgeState, got && styles.blue]}>{got ? "받았어요" : `${b.count} / ${b.target}`}</Text>
                    </View>
                  );
                })}
              </View>
            </>
          )}
        </Card>

        {/* 싱크로율 친구 */}
        <Card style={styles.section}>
          <View style={styles.rowBetween}>
            <View style={styles.flex}>
              <Text style={styles.h2}>싱크로율 친구</Text>
              <Text style={styles.sub}>같이 답한 것들로 얼마나 통하는지 봐요</Text>
            </View>
            {syncs && syncs.length > 0 && <Text style={styles.count}>친구 {syncs.length}명</Text>}
          </View>
          {syncs === undefined ? (
            <ActivityIndicator color={colors.primary} />
          ) : syncs.length === 0 ? (
            <Text style={styles.sub}>
              아래 버튼으로 친구에게 링크를 보내 보세요. 친구가 링크로 들어와 연결하면 둘의 싱크로율을 볼 수 있어요.
            </Text>
          ) : (
            <>
              {best && best.pct != null && (
                <Pressable onPress={() => openSync(best)} style={({ pressed }) => [styles.best, pressed && styles.pressed]}>
                  <Text style={styles.bestKicker}>제일 잘 통하는 친구</Text>
                  <View style={styles.duo}>
                    <View style={[styles.avatarBig, styles.avatarMe]}>
                      <Text style={[styles.avatarBigText, styles.white]}>{myInitial}</Text>
                    </View>
                    <AppIcon name={myYessurIcons.heart} size={20} color={colors.primary} />
                    <View style={[styles.avatarBig, styles.avatarFriend]}>
                      <Text style={styles.avatarBigText}>{best.nickname.slice(0, 1)}</Text>
                    </View>
                  </View>
                  <Text style={styles.bestPct}>{best.pct}%</Text>
                  <Text style={styles.bestNick}>
                    {irang(best.nickname)}은 {syncNickname(best.pct)}
                  </Text>
                  {!!best.same_top?.length && (
                    <Text style={styles.sub} numberOfLines={1}>
                      {best.same_top.map((t) => `둘 다 ${t.answer}`).join(" · ")}
                    </Text>
                  )}
                </Pressable>
              )}
              {rest.map((s, i) => (
                <Pressable
                  key={s.id}
                  onPress={() => openSync(s)}
                  style={({ pressed }) => [styles.friend, (i > 0 || !best) && styles.friendLine, pressed && styles.pressed]}
                >
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{s.nickname.slice(0, 1)}</Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.friendName} numberOfLines={1}>
                      {s.nickname}
                      {s.pct != null && <Text style={styles.friendNick}> · {syncNickname(s.pct)}</Text>}
                    </Text>
                    {s.pct != null && <Hearts pct={s.pct} />}
                    <Text style={styles.friendSub} numberOfLines={1}>
                      {s.pct == null ? "같이 더 답하면 알려 드려요" : s.same_top?.[0] ? `둘 다 ${s.same_top[0].answer}` : `같이 답한 ${s.common}개 중 ${s.same}개 같아요`}
                    </Text>
                  </View>
                  <Text style={styles.friendPct}>{s.pct != null ? `${s.pct}%` : "—"}</Text>
                </Pressable>
              ))}
            </>
          )}
          <Button title="친구 불러서 싱크로율 보기" onPress={inviteSync} />
          <Text style={styles.sub}>연결하면 테스트·투표·오늘의 질문에서 같은 답을 골랐을 때 그 답이 서로 보여요.</Text>
        </Card>
      </ScrollView>

      {editing !== null && library && (
        <CardPicker
          slot={editing}
          library={library}
          inCard={inCard}
          currentKey={slots[editing]?.item?.key ?? null}
          currentName={slots[editing]?.item?.name ?? null}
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

// 하트 5칸 (20%마다 1칸)
function Hearts({ pct }: { pct: number }) {
  const on = Math.round(pct / 20);
  return (
    <View style={styles.hearts} accessibilityLabel={`싱크로율 하트 5개 중 ${on}개`}>
      {Array.from({ length: 5 }, (_, i) => (
        <AppIcon key={i} name={myYessurIcons.heart} size={11} color={i < on ? colors.primary : colors.primarySoft} />
      ))}
    </View>
  );
}

// 결산 선물 상자 (디자인 MD: 라임 상자 · 흰 뚜껑 · 파란 리본)
function Gift() {
  return (
    <Svg width={26} height={26} viewBox="0 0 32 32" accessible={false}>
      <Rect x="4" y="12" width="24" height="17" rx="4" fill={colors.accent} />
      <Rect x="2.5" y="8" width="27" height="7" rx="3" fill={colors.onPrimary} />
      <Rect x="14" y="8" width="4" height="21" fill={colors.primary} />
      <Path d="M16 8c-2-4-7-5-7-2s4 2 7 2zM16 8c2-4 7-5 7-2s-4 2-7 2z" fill={colors.onPrimary} />
    </Svg>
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
  flex: {
    flex: 1,
  },
  pressed: {
    opacity: 0.7,
  },
  blue: {
    color: colors.primary,
  },
  white: {
    color: colors.onPrimary,
  },
  h2: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.onAccent,
  },
  sub: {
    marginTop: 2,
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  count: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.textStrong,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
  },
  // 결산 카드 (남색)
  wrapped: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.onAccent,
  },
  giftBox: {
    width: 48,
    height: 48,
    borderRadius: radius.lg,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.onPrimarySoft,
  },
  wrappedKicker: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.accent,
  },
  wrappedTitle: {
    marginTop: 2,
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  wrappedGo: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.accent,
  },
  // 앨범 (연파랑)
  album: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sheet,
    backgroundColor: colors.primaryFaint,
  },
  albumHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: radius.pill,
  },
  pillWhite: {
    backgroundColor: colors.surface,
  },
  pillBlue: {
    backgroundColor: colors.primary,
  },
  pillText: {
    fontSize: fontSize.small,
    fontWeight: "800",
  },
  loading: {
    marginVertical: spacing.xl,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  slotNo: {
    position: "absolute",
    top: 6,
    left: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  slotNoText: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  nameLabel: {
    fontSize: fontSize.small,
    color: colors.textStrong,
  },
  section: {
    gap: spacing.md,
  },
  // 배지
  nearest: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 2,
    padding: spacing.sm + 4,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryFaint,
  },
  nearestIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
  },
  nearestText: {
    flex: 1,
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.onAccent,
  },
  nearestCount: {
    fontSize: fontSize.small,
    fontWeight: "800",
    color: colors.primary,
  },
  badgeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: spacing.md,
  },
  badge: {
    width: "25%",
    alignItems: "center",
    gap: 4,
  },
  medal: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceSubtle,
  },
  medalOn: {
    borderWidth: 2,
    borderColor: colors.primarySoft,
    backgroundColor: colors.surface,
  },
  ring: {
    position: "absolute",
    transform: [{ rotate: "-90deg" }],
  },
  medalCheck: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  badgeName: {
    fontSize: fontSize.caption,
    lineHeight: 16,
    fontWeight: "700",
    color: colors.onAccent,
    textAlign: "center",
  },
  badgeState: {
    fontSize: fontSize.caption - 1,
    fontWeight: "600",
    color: colors.textSubtle,
  },
  // 싱크로율
  best: {
    alignItems: "center",
    gap: 4,
    padding: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primaryFaint,
  },
  bestKicker: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.primary,
  },
  duo: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginVertical: spacing.xs,
  },
  avatarBig: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarMe: {
    backgroundColor: colors.primary,
  },
  avatarFriend: {
    backgroundColor: colors.accentSoft,
  },
  avatarBigText: {
    fontSize: fontSize.title,
    fontWeight: "800",
    color: colors.onAccent,
  },
  bestPct: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "800",
    color: colors.primary,
  },
  bestNick: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.onAccent,
  },
  friend: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
  },
  friendLine: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primarySoft,
  },
  avatarText: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.primaryStrong,
  },
  friendName: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.onAccent,
  },
  friendNick: {
    fontSize: fontSize.small,
    fontWeight: "600",
    color: colors.textMuted,
  },
  hearts: {
    flexDirection: "row",
    gap: 2,
    marginVertical: 2,
  },
  friendSub: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
  },
  friendPct: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.primary,
  },
});
