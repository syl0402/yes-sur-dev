// ys-100 홈 · F-201, F-702
// 2026-12-10 홈 E안 (docs/design/yessur-home-wrapped-handoff/HANDOFF.md, 사용자 결정 12/01):
//   포인트 카드(기존 + 안쪽 아래 웰컴 미션 줄) → 최종 피드백 카드 → 오늘의 질문 카드 → 새 소식 배너 → 추천 설문 → 마감 임박 → HOT 커뮤니티 + 설문 올리기 버튼
//   바로가기 4칸 · 빠른 탐색 · 오늘의 질문 팝업은 뺐다 (탭과 홈 카드가 같은 일을 함)
import { Image } from "expo-image";
import { type Href, router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from "react-native";

import AppIcon from "@/components/AppIcon";
import DailyCard from "@/components/DailyCard";
import HomeClosing, { pickClosing } from "@/components/HomeClosing";
import HomeHotVotes from "@/components/HomeHotVotes";
import MissionComplete, { type Claimed } from "@/components/missions/MissionComplete";
import BadgePopup from "@/components/BadgePopup";
import FinalSurveyCard from "@/components/FinalSurveyCard";
import HomeCarousel from "@/components/HomeCarousel";
import SurveyListCard from "@/components/SurveyListCard";
import Fab from "@/components/ui/Fab";
import ProgressBar from "@/components/ui/ProgressBar";
import SectionHeader from "@/components/ui/SectionHeader";
import { Text } from "@/components/ui/Text";
import { homeIcons } from "@/constants/icons";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { formatPoints } from "@/lib/format";
import {
  type MyMissions,
  MISSION_DAYS,
  bannerMission,
  claimReadyMissions,
  doneCount,
  fetchMyMissions,
  setPendingStamp,
  isMissionActive,
  isMissionOver,
  isMissionOffToday,
} from "@/lib/missions";
import { claimNewBadges, type NewBadge } from "@/lib/badges";
import { hasSeenOnboarding, markOnboardingSeen } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { type SurveyCard, fetchOpenSurveys, sortSurveys } from "@/lib/surveys";

type HomeData = {
  isOrg: boolean;
  balance: number;
  // 이번 주(월요일부터, 한국 시간) 모은 포인트
  weekEarned: number;
  // 마감 임박 3개 (마감일 있는 설문, 가까운 순)
  closing: SurveyCard[];
  // 추천 설문 (설문 탭 "추천순" 위에서부터)
  recommended: SurveyCard[];
  // 관심사를 골랐는지 (웰컴 미션 "나에 대해", 2026-11-12) → 추천 설문 문구
  byInterest: boolean;
  // 웰컴 미션 (학생 · 미션 기간일 때만, 아니면 null)
  missions: MyMissions | null;
};

// 포인트 내역 (points-history.tsx). 개발 서버가 경로 목록을 늦게 갱신해 타입 오류가 나는 일이 있어 Href로 고정
const POINTS_HISTORY_HREF = "/points-history" as Href;

// 이번에 앱을 켠 뒤 미션 화면을 자동으로 띄웠는지 (앱을 완전히 껐다 켜면 처음부터)
let missionShownThisLaunch = false;

// 포인트 카드 마스코트 (2026-11-10 피그마 홈 시안 145:3866 원본 그림)
const MASCOT = require("../../../assets/images/mascot-cheer.png");

// 추천 설문 가로 줄 개수
const HOME_SURVEY_COUNT = 5;
// 포인트 카드 안 웰컴 미션 줄 높이 (이만큼 카드가 길어지고 마스코트가 위로)
// 미션 줄이 있으면: 이번 주 줄은 빼고 카드는 이 높이, 마스코트는 MASCOT_LIFT만큼 위로 (2026-12-01 피드백: 카드가 너무 커 보임)
const HERO_WITH_MISSION = 210;
const MASCOT_LIFT = 48;
// 미션 줄이 있으면 마스코트를 이만큼 줄인다 (2026-12-01 피드백: 캐릭터가 "포인트 내역" 위로 튀어나옴)
const MASCOT_SMALL = 0.78;
// 포인트 카드 기본 높이 (피그마 116:302)
const HERO_HEIGHT = 217;

// 관심 카테고리 설문을 앞으로 (각 묶음 안의 순서는 그대로). 관심 설문이 적으면 나머지로 채워진다
function interestFirst(list: SurveyCard[], interests: string[]): SurveyCard[] {
  if (interests.length === 0) return list;
  const mine = list.filter((s) => interests.includes(s.category_key));
  return [...mine, ...list.filter((s) => !interests.includes(s.category_key))];
}

// 이번 주 월요일 0시 (한국 시간)
function weekStartKst(): string {
  const KST = 9 * 60 * 60 * 1000;
  const now = new Date(Date.now() + KST);
  const sinceMonday = (now.getUTCDay() + 6) % 7;
  const monday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - sinceMonday);
  return new Date(monday - KST).toISOString();
}

// 내 계정 종류·잔액·이번 주 적립, 그리고 내가 참여할 수 있는 마감 임박 설문 (모두 본인·대상 것만 읽힌다)
async function fetchHome(): Promise<HomeData> {
  const [{ data: profile }, { data: balance }, { data: earned }, surveys, missions, { data: extras }] = await Promise.all([
    supabase.from("profiles").select("account_type").maybeSingle(),
    supabase.rpc("get_my_balance"),
    supabase
      .from("point_ledger")
      .select("amount")
      .eq("status", "confirmed")
      .gt("amount", 0)
      .gte("created_at", weekStartKst()),
    fetchOpenSurveys(),
    fetchMyMissions(),
    // 내 관심 카테고리 (본인 것만 읽힘)
    supabase.from("profile_extras").select("interests").maybeSingle(),
  ]);
  const interests: string[] = extras?.interests ?? [];
  const isStudent = profile?.account_type === "student";

  return {
    isOrg: profile?.account_type === "org",
    balance: typeof balance === "number" ? balance : 0,
    weekEarned: (earned ?? []).reduce((sum, r) => sum + r.amount, 0),
    // 홈은 "지금 참여할 설문"이라 내 설문은 뺀다
    closing: pickClosing(surveys.filter((s) => !s.mine)),
    // 추천: 관심 카테고리 설문 먼저 → 그 안에서는 추천순(우리 학교 → 마감 가까운 순). 관심사가 없으면 추천순 그대로 (2026-11-12)
    recommended: interestFirst(sortSurveys(surveys.filter((s) => !s.mine), "recommended"), interests).slice(0, HOME_SURVEY_COUNT),
    byInterest: interests.length > 0,
    missions: isStudent && isMissionActive(missions) ? missions : null,
  };
}

// 미션 기간이면 앱을 켤 때 한 번 미션 화면을 전체로 띄운다 (첫 사용 안내 다음, "오늘 하루 보지 않기"면 안 띄움)
// 이때 오늘의 질문 팝업은 띄우지 않는다 (2026-11-12 결정: 미션 기간엔 미션 화면만)
// 띄웠으면 true (그러면 자동 지급은 미션 화면이 한다)
async function maybeOpenMissions(d: HomeData): Promise<boolean> {
  if (!d.missions || missionShownThisLaunch) return false;
  // 14일이 지난 뒤에는 받을 보상이 있을 때만 띄운다 (매번 전체 화면으로 뜨지 않게, 2026-11-29)
  if (isMissionOver(d.missions) && !d.missions.missions.some((m) => m.status === "ready")) return false;
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid || !hasSeenOnboarding(uid) || isMissionOffToday(uid)) return false;
  missionShownThisLaunch = true;
  router.push("/missions");
  return true;
}

export default function Home() {
  const [data, setData] = useState<HomeData | null>(null);
  // 미션을 하고 홈에 돌아왔을 때 자동으로 받은 미션 (완료 팝업, 2026-11-12)
  const [claimed, setClaimed] = useState<{ items: Claimed[]; missions: MyMissions } | null>(null);
  // 홈에 올 때 새로 받은 배지 (2026-12-02 콘텐츠 확장 4단계)
  const [newBadges, setNewBadges] = useState<NewBadge[]>([]);

  useFocusEffect(
    useCallback(() => {
      claimNewBadges().then((list) => {
        if (list.length > 0) setNewBadges(list);
      });
    }, []),
  );

  // 탭에 돌아올 때마다 새로 불러온다 (응답 후 포인트·목록이 바로 바뀌게)
  useFocusEffect(
    useCallback(() => {
      fetchHome().then(async (d) => {
        setData(d);
        if (await maybeOpenMissions(d)) return;
        // 조건을 채운 미션은 홈에서도 자동으로 받기 → 완료 팝업 (서버가 확인·지급)
        if (!d.missions?.missions.some((m) => m.status === "ready")) return;
        const items = await claimReadyMissions(d.missions);
        if (items.length === 0) return;
        const fresh = await fetchMyMissions();
        if (fresh) setClaimed({ items, missions: fresh });
        // 다음에 미션 화면을 열 때 그 칸에 도장
        setPendingStamp(items[items.length - 1].mission.code);
        setData(await fetchHome());
      });
      // 학생이 이 폰에서 처음 들어왔으면 첫 사용 안내 (업데이트 후 기존 회원 포함, 한 번만)
      supabase.auth.getUser().then(({ data: auth }) => {
        const uid = auth.user?.id;
        if (!uid || hasSeenOnboarding(uid)) return;
        supabase
          .from("profiles")
          .select("account_type")
          .maybeSingle()
          .then(({ data: p }) => {
            if (p?.account_type === "student") router.push("/onboarding");
            else markOnboardingSeen(uid);
          });
      });
    }, []),
  );

  if (data === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const mission = data.missions ? bannerMission(data.missions) : null;
  const lift = mission ? MASCOT_LIFT : 0;

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.screen}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.container}
      >
        {/* 내 포인트 (단체는 응답·적립이 없어서 안내로 대신). 누르면 포인트 내역 */}
        <Pressable
          style={[styles.hero, { height: mission ? HERO_WITH_MISSION : HERO_HEIGHT }]}
          onPress={() => router.push(POINTS_HISTORY_HREF)}
          disabled={data.isOrg}
        >
          {/* 오른쪽: 행성(큰 원) 위에 선 마스코트. 미션 줄이 있으면 그만큼 위로 */}
          <View style={[styles.heroPlanet, { bottom: -86 + lift }]} />
          <View style={[styles.heroShadow, { bottom: 18 + lift }]} />
          <Image
            source={MASCOT}
            style={[styles.heroMascot, mission && styles.heroMascotSmall, { bottom: 36 + lift }]}
            contentFit="contain"
            accessible={false}
          />
          {data.isOrg ? (
            <>
              <Text style={styles.heroLabel}>단체 계정</Text>
              <Text style={styles.heroOrg}>설문 등록·결과 확인용이에요.</Text>
            </>
          ) : (
            <>
              <Text style={styles.heroLink}>포인트 내역 ›</Text>
              <View style={styles.heroAmount}>
                <Text style={styles.heroLabel}>내 포인트</Text>
                <Text style={styles.heroValue}>{formatPoints(data.balance)}</Text>
                {/* 어디에 쓰는지 바로 보이게 (2026-12-03 최종 피드백: 사용처를 잘 모름). 누르면 포인트 안내 */}
                <Pressable onPress={() => router.push("/points")} hitSlop={8} style={styles.heroUse} accessibilityRole="link">
                  <Text style={styles.heroUseText}>설문 등록·결과 열람에 써요 ›</Text>
                </Pressable>
              </View>
              {!mission && (
              <View style={styles.heroWeek}>
                <AppIcon name={homeIcons.star} size={12} color={colors.accent} />
                <Text style={styles.heroWeekText}>
                  {data.weekEarned > 0
                    ? `이번 주 ${formatPoints(data.weekEarned)}를 모았어요`
                    : "설문에 답하고 포인트를 모아 보세요"}
                </Text>
              </View>
              )}
            </>
          )}
          {/* 웰컴 미션 줄 (2026-12-10 홈 E안: 배너에서 포인트 카드 안으로). 누르면 미션 화면 */}
          {mission && data.missions && (
            <Pressable
              onPress={() => router.push("/missions")}
              accessibilityLabel={`웰컴 미션 DAY ${mission.day} ${mission.title}`}
              style={({ pressed }) => [styles.mission, pressed && styles.missionPressed]}
            >
              <View style={styles.missionTop}>
                <View style={styles.missionBadge}>
                  <Text style={styles.missionBadgeText}>미션 DAY {mission.day}</Text>
                </View>
                <Text style={styles.missionTitle} numberOfLines={1}>
                  {mission.status === "done" && mission.day < MISSION_DAYS
                    ? `내일 DAY ${mission.day + 1}이 열려요`
                    : `${mission.title}${mission.status === "done" ? "" : ` +${formatPoints(mission.reward)}`}`}
                </Text>
                <Text style={styles.missionCount}>
                  {doneCount(data.missions)} / {MISSION_DAYS}
                </Text>
              </View>
              <ProgressBar value={doneCount(data.missions) / MISSION_DAYS} height={5} />
            </Pressable>
          )}
        </Pressable>

        {/* 최종 피드백 설문: 열려 있고 안 답했을 때만, 잘 보이게 따로 (2026-11-30, 우리가 지울 때까지) */}
        <FinalSurveyCard />

        {/* 오늘의 질문: 홈 카드에서 바로 답하기 (2026-12-10: 팝업 대신). 답하면 포인트가 바뀌니 홈을 다시 불러온다 */}
        <DailyCard
          home
          onAnswered={() => fetchHome().then(setData)}
          onOpen={() => router.push("/community/daily")}
        />

        {/* 새 소식: 결산 · 빙고·테스트 · 친구 초대 · 월드컵 */}
        <HomeCarousel isOrg={data.isOrg} />

        {/* 추천 설문: 설문 탭과 같은 카드를 옆으로 넘겨 보기 (2026-12-03) */}
        {data.recommended.length > 0 && (
          <View>
            <SectionHeader
              title="추천 설문"
              subtitle={data.byInterest ? "관심사에 맞춰 골랐어요" : "지금 참여하기 좋은 설문"}
              actionLabel="전체 보기"
              onAction={() => router.navigate("/surveys")}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.carousel}
              contentContainerStyle={styles.carouselContent}
            >
              {data.recommended.map((s) => (
                <SurveyListCard key={s.id} survey={s} style={styles.surveyCard} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* 마감 임박 3줄 (마감일 있는 설문이 없으면 숨김) */}
        <HomeClosing surveys={data.closing} />

        {/* HOT 커뮤니티 상위 3개 */}
        <HomeHotVotes />
      </ScrollView>

      {/* 설문 올리기 (설문 탭과 같은 버튼) */}
      <Fab onPress={() => router.push("/create")} accessibilityLabel="설문 올리기" />

      {claimed && <MissionComplete items={claimed.items} missions={claimed.missions} onDone={() => setClaimed(null)} />}
      {/* 미션 완료 팝업이 없을 때만 배지 팝업 */}
      {!claimed && newBadges.length > 0 && <BadgePopup badges={newBadges} onClose={() => setNewBadges([])} />}
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  // 포인트 카드 (2026-11-10 피그마 116:302 값): 358 × 217 · 모서리 20 · 오른쪽 위 "포인트 내역" · 왼쪽 금액 · 아래 이번 주
  // 높이는 HERO_HEIGHT (웰컴 미션 줄이 있으면 HERO_WITH_MISSION)
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    overflow: "hidden",
  },
  // 오른쪽 아래 큰 원 (흰색 38%)
  heroPlanet: {
    position: "absolute",
    right: -49,
    bottom: -86,
    width: 178,
    height: 161,
    borderRadius: 89,
    backgroundColor: colors.onPrimaryPlanet,
  },
  // 마스코트 발밑 그림자 (흰색 37% 타원 64 × 18, 살짝 기울임)
  // 납작한 상자에 둥글기를 주면 알약 모양이 되므로, 동그라미를 위아래로 눌러 진짜 타원으로 만든다 (2026-11-11)
  heroShadow: {
    position: "absolute",
    right: 21,
    bottom: 18,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.onPrimaryPlanet,
    transform: [{ rotate: "-13deg" }, { scaleY: 18 / 64 }],
  },
  // 마스코트 (피그마 151 × 110, -9.4도 기울임. 원본 그림 비율 1264 × 848)
  heroMascot: {
    position: "absolute",
    right: -14,
    bottom: 36,
    width: 164,
    height: 110,
    transform: [{ rotate: "-9.4deg" }],
  },
  heroUse: {
    alignSelf: "flex-start",
  },
  heroUseText: {
    fontSize: fontSize.caption,
    fontWeight: "600",
    color: colors.onPrimary,
    textDecorationLine: "underline",
  },
  heroMascotSmall: {
    right: -6,
    width: 164 * MASCOT_SMALL,
    height: 110 * MASCOT_SMALL,
  },
  heroLink: {
    alignSelf: "flex-end",
    fontSize: fontSize.small,
    fontWeight: "500",
    color: colors.onPrimary,
  },
  heroAmount: {
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  heroLabel: {
    fontSize: fontSize.body,
    fontWeight: "500",
    color: colors.onPrimary,
  },
  heroValue: {
    fontSize: fontSize.hero,
    fontWeight: "800",
    color: colors.onPrimary,
  },
  heroWeek: {
    marginTop: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroWeekText: {
    fontSize: fontSize.small,
    fontWeight: "500",
    color: colors.onPrimary,
  },
  heroOrg: {
    fontSize: fontSize.subtitle,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  // 화면 양 끝까지 넘어가게 (바깥 여백만큼 당기고 안쪽에서 다시 띄움). 그림자가 잘리지 않게 위아래 여유
  carousel: {
    marginHorizontal: -spacing.md,
    marginTop: spacing.xs,
  },
  carouselContent: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  // 다음 카드가 살짝 보이는 폭. 제목 길이가 달라도 아래 줄(시간·포인트)이 맞게
  surveyCard: {
    width: 280,
    justifyContent: "space-between",
  },
  // 웰컴 미션 줄: 카드 안 아래, 살짝 어두운 칸 (2026-12-10 홈 E안)
  mission: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.md,
    gap: 6,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryStrong,
  },
  missionPressed: {
    opacity: 0.85,
  },
  missionTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  missionBadge: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  missionBadgeText: {
    fontSize: fontSize.caption,
    fontWeight: "800",
    color: colors.onAccent,
  },
  missionTitle: {
    flex: 1,
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  missionCount: {
    fontSize: fontSize.caption,
    fontWeight: "700",
    color: colors.onPrimaryMuted,
  },
});
