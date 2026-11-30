// ys-152 콘텐츠 결과 · F-701·F-702 (2026-11-30 빙고: 등급 · 칸·줄 · 상위 % · 우리 학교 평균 · TOP 10
// · 2026-12-01 유형 테스트: 유형 · 특징 · 같은 유형 % · 우리 학교 순위 · 유형 비율)
// 참여가 적으면(result_min_count 미만) 서버가 비교 숫자를 보내지 않는다 → 내가 체크한 칸만 보여 준다
// 학기 칭호·소수 의견 %는 여기서 보여 주지 않는다 (학기 결산 전용, docs/content/콘텐츠-확장-기획.md)
import { Image } from "expo-image";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Platform, ScrollView, Share, StyleSheet, Switch, View } from "react-native";

import { type BingoShare, ShareBingo, ShareTest, type TestShare } from "@/components/share/CommunityShareCards";
import SharePreviewSheet from "@/components/share/SharePreviewSheet";
import BottomBar from "@/components/ui/BottomBar";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import {
  type ContentResult,
  bingoLines,
  characterImage,
  contentShareMessage,
  fetchContent,
  fetchContentResult,
} from "@/lib/contents";
import { formatPoints } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import { showNotice } from "@/lib/notice";
import { connectSync, fetchShareOwner, getMyShareCode, isShareCode, type ShareOwner } from "@/lib/sync";
import { supabase } from "@/lib/supabase";

// 결과 이미지 공유(화면 찍기)는 폰 앱에서만 된다. 웹은 링크 보내기만 (2026-12-01, 데이터 허브와 같게)
const CAN_SHARE_IMAGE = Platform.OS !== "web";

export default function ContentResultScreen() {
  const { id, awarded, from } = useLocalSearchParams<{ id: string; awarded?: string; from?: string }>();
  const contentId = Number(id);
  const gotPoints = Number(awarded ?? 0);
  // undefined = 불러오는 중, null = 볼 수 없음
  const [result, setResult] = useState<ContentResult | null | undefined>(undefined);
  // 칸 번호 → 문구 (비교 숫자가 숨겨졌을 때 내 칸 목록용)
  const [texts, setTexts] = useState<Record<number, string>>({});
  // 칸 번호 순서 (공유 이미지의 빙고판 그리기용)
  const [order, setOrder] = useState<number[]>([]);
  // 공유 이미지: 닉네임 넣기(기본 켬, 2026-11-29 결정) · 학교는 늘 표시
  const [me, setMe] = useState<{ nickname: string | null; school: string | null }>({ nickname: null, school: null });
  const [withName, setWithName] = useState(true);
  const [sharing, setSharing] = useState(false);
  // 친구가 보낸 링크로 왔으면 그 친구 (싱크로율 연결 버튼, 2026-12-04)
  const [owner, setOwner] = useState<ShareOwner | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    if (!isShareCode(from)) return;
    let alive = true;
    fetchShareOwner(from).then((o) => alive && setOwner(o));
    return () => {
      alive = false;
    };
  }, [from]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetchContentResult(contentId),
      fetchContent(contentId).catch(() => null),
      supabase.from("profiles").select("nickname, universities(name)").maybeSingle(),
    ])
      .then(([r, c, { data: p }]) => {
        if (!alive) return;
        setResult(r);
        if (c) {
          setTexts(Object.fromEntries(c.items.map((it) => [it.id, it.text])));
          setOrder(c.items.map((it) => it.id));
        }
        const uni = p?.universities as { name: string } | { name: string }[] | null | undefined;
        setMe({ nickname: p?.nickname ?? null, school: (Array.isArray(uni) ? uni[0]?.name : uni?.name) ?? null });
      })
      .catch(() => alive && setResult(null));
    return () => {
      alive = false;
    };
  }, [contentId]);

  if (result === undefined) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "결과" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (result === null) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "결과" }} />
        <EmptyState title="결과를 볼 수 없어요" message="먼저 참여해 주세요." emoji="📋" />
      </View>
    );
  }

  const n = result.grid_size ?? 4;
  const total = n * n;
  const school = result.school;

  // 공유 이미지 데이터 (칸 id → 칸 순서 번호)
  const checkedIdx = order.map((cid, i) => (result.checked.includes(cid) ? i : -1)).filter((i) => i >= 0);
  const isTest = result.kind === "test";
  const who = [withName ? me.nickname : null, me.school].filter(Boolean).join(" · ");
  const testShare: TestShare = {
    label: result.title,
    name: result.result?.name ?? "",
    tagline: result.result?.tagline ?? "",
    traits: result.result?.traits ?? [],
    character: result.result?.character ?? null,
    samePct: result.hidden ? undefined : result.same_pct,
    who,
  };
  const share: BingoShare = {
    label: `${result.season ? `${result.season} ` : ""}현실 빙고`,
    tier: result.result?.name ?? "",
    n,
    cells: order.map((cid) => texts[cid] ?? ""),
    checked: checkedIdx,
    lineCells: [...bingoLines(new Set(checkedIdx), n).cells],
    score: result.score ?? 0,
    lines: result.lines ?? 0,
    topPct: result.hidden ? undefined : result.top_pct,
    avg: result.avg,
    who,
  };

  // 카톡 등 OS 공유 창으로 문구 + 링크. 웰컴 미션 "결과 카드 공유"로도 센다 (log_share, 1분에 1번)
  const shareLink = async () => {
    const message = contentShareMessage(contentId, result, await getMyShareCode());
    try {
      await Share.share({ message });
      supabase.rpc("log_share", { p_kind: "content" }).then(() => undefined);
    } catch {
      showNotice("링크를 보내지 못했어요", message);
    }
  };

  // 친구와 싱크로율: 이미 연결됐으면 바로, 아니면 연결하고 (링크를 보낸 친구·누른 나 둘 다 고른 것)
  const openSync = async () => {
    if (!owner || !isShareCode(from)) return;
    setConnecting(true);
    try {
      const syncId = owner.sync_id ?? (await connectSync(from));
      router.push({ pathname: "/sync/[id]", params: { id: String(syncId) } });
    } catch (e) {
      showNotice("싱크로율을 열지 못했어요", errorMessage(e as Error));
    } finally {
      setConnecting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: result.title }} />
      <ScrollView contentContainerStyle={styles.container}>
        {/* 결과 카드 */}
        <View style={styles.hero}>
          <Text style={styles.kicker}>
            {result.season ? `${result.season} · ` : ""}
            {result.title}
          </Text>
          <View style={styles.charCircle}>
            <Image source={characterImage(result.result?.character)} style={styles.char} contentFit="contain" />
          </View>
          <Text style={styles.name}>{result.result?.name ?? "결과"}</Text>
          {!!result.result?.tagline && <Text style={styles.tagline}>{result.result.tagline}</Text>}
          {isTest && (result.result?.traits.length ?? 0) > 0 && (
            <View style={styles.traits}>
              {result.result?.traits.map((t) => (
                <View key={t} style={styles.trait}>
                  <Text style={styles.traitText}>{t}</Text>
                </View>
              ))}
            </View>
          )}
          {isTest ? (
            <View style={styles.stats}>
              <View style={[styles.stat, styles.statLime]}>
                <Text style={styles.statBig}>{!result.hidden && result.same_pct !== undefined ? `${result.same_pct}%` : "-"}</Text>
                <Text style={styles.statSmall}>옛썰러 중 이 유형</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statBig}>
                  {!school.hidden && school.rank ? `${school.rank}위` : `${result.plays}명`}
                </Text>
                <Text style={styles.statSmall}>{!school.hidden && school.rank ? "우리 학교 인기 순위" : "참여 중"}</Text>
              </View>
            </View>
          ) : (
          <View style={styles.stats}>
            <View style={[styles.stat, styles.statLime]}>
              <Text style={styles.statBig}>
                {result.score}칸 · {result.lines}줄
              </Text>
              <Text style={styles.statSmall}>나의 빙고 ({total}칸 중)</Text>
            </View>
            {!result.hidden && result.top_pct !== undefined ? (
              <View style={styles.stat}>
                <Text style={styles.statBig}>상위 {result.top_pct}%</Text>
                <Text style={styles.statSmall}>옛썰러 평균 {result.avg}칸</Text>
              </View>
            ) : (
              <View style={styles.stat}>
                <Text style={styles.statBig}>{result.plays}명</Text>
                <Text style={styles.statSmall}>참여 중</Text>
              </View>
            )}
          </View>
          )}
          {!isTest && !school.hidden && school.avg != null && (
            <Text style={styles.schoolLine}>우리 학교 평균 {school.avg}칸 · 참여 {school.plays}명</Text>
          )}
        </View>

        {owner && !owner.is_me && (
          <View style={styles.friend}>
            <Text style={styles.friendText}>💙 {owner.nickname}님이 보낸 링크예요</Text>
            <Button
              title={`${owner.nickname}님과 싱크로율 보기`}
              onPress={openSync}
              loading={connecting}
              disabled={connecting}
            />
          </View>
        )}

        {gotPoints > 0 && (
          <View style={styles.points}>
            <Text style={styles.pointsText}>🎉 첫 참여 {formatPoints(gotPoints)} 받았어요</Text>
          </View>
        )}

        {/* 테스트: 유형 비율 · 빙고: TOP 10 (숨겨졌으면 내 칸만) */}
        {isTest ? (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>옛썰러들은 어떤 유형일까?</Text>
            {!result.hidden && result.types ? (
              <>
                <Text style={styles.cardSub}>
                  참여 {result.plays}명{!school.hidden && school.top_name ? ` · 우리 학교 1위: ${school.top_name}` : ""}
                </Text>
                {result.types.map((t) => (
                  <View key={t.key} style={styles.topRow}>
                    <View style={styles.topMain}>
                      <View style={styles.topLabelRow}>
                        <Text style={styles.topLabel} numberOfLines={1}>
                          {t.name}
                        </Text>
                        {t.key === result.result?.key && (
                          <View style={styles.me}>
                            <Text style={styles.meText}>나</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.track}>
                        <View style={[styles.fill, { width: `${t.pct}%` }]} />
                      </View>
                    </View>
                    <Text style={styles.topPct}>{t.pct}%</Text>
                  </View>
                ))}
              </>
            ) : (
              <Text style={styles.cardSub}>참여한 사람이 {result.min_count}명이 넘으면 유형 비율을 보여 드려요</Text>
            )}
          </Card>
        ) : !result.hidden && result.top ? (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>옛썰러가 가장 많이 겪은 TOP 10</Text>
            <Text style={styles.cardSub}>참여 {result.plays}명 · 내가 체크한 칸에는 “나도”</Text>
            {result.top.map((t, i) => (
              <View key={t.id} style={styles.topRow}>
                <Text style={styles.topNum}>{i + 1}</Text>
                <View style={styles.topMain}>
                  <View style={styles.topLabelRow}>
                    <Text style={styles.topLabel} numberOfLines={1}>
                      {t.text}
                    </Text>
                    {t.mine && (
                      <View style={styles.me}>
                        <Text style={styles.meText}>나도</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${t.pct}%` }]} />
                  </View>
                </View>
                <Text style={styles.topPct}>{t.pct}%</Text>
              </View>
            ))}
          </Card>
        ) : (
          <Card style={styles.card}>
            <Text style={styles.cardTitle}>내가 체크한 칸</Text>
            <Text style={styles.cardSub}>
              참여한 사람이 {result.min_count}명이 넘으면 다른 사람들과 비교해 드려요
            </Text>
            {result.checked.length === 0 ? (
              <Text style={styles.cardSub}>체크한 칸이 없어요</Text>
            ) : (
              <View style={styles.chips}>
                {result.checked.map((cid) => (
                  <View key={cid} style={styles.chip}>
                    <Text style={styles.chipText}>{texts[cid] ?? ""}</Text>
                  </View>
                ))}
              </View>
            )}
          </Card>
        )}

        {/* 공유 이미지에 닉네임 넣기 (학교는 늘 표시). 이미지 공유는 앱에서만 돼서 웹은 숨김 (2026-12-01) */}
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
        {/* 친구에게 링크: 받은 친구는 로그인·가입 뒤 이 콘텐츠로 바로 (2026-12-01). 웹은 아래 고정 버튼이 링크 */}
        {CAN_SHARE_IMAGE && <Button title="친구에게 링크 보내기" variant="soft" onPress={shareLink} />}
      </ScrollView>

      <BottomBar>
        <Button
          title="다시 하기"
          variant="outline"
          onPress={() => router.replace({ pathname: "/content/[id]", params: { id: String(contentId) } })}
          style={styles.button}
        />
        {CAN_SHARE_IMAGE ? (
          <Button title="결과 공유" onPress={() => setSharing(true)} style={styles.button} />
        ) : (
          <Button title="친구에게 링크 보내기" onPress={shareLink} style={styles.button} />
        )}
      </BottomBar>

      {sharing && (
        <SharePreviewSheet
          shape="story"
          kind="content"
          renderCard={(w, ref) =>
            isTest ? <ShareTest ref={ref} width={w} data={testShare} /> : <ShareBingo ref={ref} width={w} data={share} />
          }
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
  hero: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
  },
  kicker: {
    fontSize: fontSize.small,
    color: colors.onPrimaryMuted,
  },
  charCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.onPrimarySoft,
  },
  char: {
    width: 100,
    height: 100,
  },
  name: {
    fontSize: fontSize.title,
    fontWeight: "900",
    color: colors.accent,
    textAlign: "center",
  },
  tagline: {
    fontSize: fontSize.label,
    color: colors.onPrimaryText,
    textAlign: "center",
  },
  stats: {
    alignSelf: "stretch",
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  stat: {
    flex: 1,
    alignItems: "center",
    gap: 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  statLime: {
    backgroundColor: colors.accent,
  },
  statBig: {
    fontSize: fontSize.subtitle,
    fontWeight: "900",
    color: colors.text,
  },
  statSmall: {
    fontSize: fontSize.caption,
    color: colors.textStrong,
  },
  schoolLine: {
    fontSize: fontSize.small,
    color: colors.onPrimaryMuted,
  },
  points: {
    alignItems: "center",
    padding: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
  },
  pointsText: {
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.onAccentSoft,
  },
  card: {
    gap: spacing.sm,
  },
  cardTitle: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.text,
  },
  cardSub: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  topNum: {
    width: 20,
    fontSize: fontSize.label,
    fontWeight: "900",
    color: colors.primary,
  },
  topMain: {
    flex: 1,
    gap: 4,
  },
  topLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  topLabel: {
    flexShrink: 1,
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.text,
  },
  me: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  meText: {
    fontSize: fontSize.caption - 1,
    fontWeight: "700",
    color: colors.onAccentSoft,
  },
  track: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  topPct: {
    width: 40,
    textAlign: "right",
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.text,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  chip: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  chipText: {
    fontSize: fontSize.small,
    fontWeight: "600",
    color: colors.primaryStrong,
  },
  button: {
    flex: 1,
  },
  traits: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: spacing.xs,
  },
  trait: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.onPrimarySoft,
  },
  traitText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimaryText,
  },
  friend: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
  },
  friendText: {
    fontSize: fontSize.label,
    fontWeight: "700",
    color: colors.primaryStrong,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  nameLabel: {
    fontSize: fontSize.label,
    color: colors.textStrong,
  },
});
