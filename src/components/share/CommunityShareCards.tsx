// 커뮤니티 결과 공유 이미지 틀 3개 (2026-11-14 share-cards 시안)
// - ShareBalance (정사각): 밸런스 · 나만 그래? · 오늘의 질문 — 줄다리기 막대 + "나는 ○○파" + 우리 편 형세
// - SharePick (정사각): 골라 줘 — 보기 막대(순서 그대로) + 1위 · 내 선택 칩
// - ShareWorldcup (스토리 9:16): 월드컵 — 나의 우승 + 모두의 순위 1~3위
// 시안은 540px 기준. width를 주면 모든 크기를 같은 비율로 맞춘다 (화면 밖에 그려 1080px로 찍는다)
// 이름·학교·닉네임은 넣지 않는다 (질문 · 비율 · 참여 수 · 내가 고른 것만)
import { Image } from "expo-image";
import type { ComponentRef, ReactNode, Ref } from "react";
import { View } from "react-native";

import AppIcon from "@/components/AppIcon";
import { Text } from "@/components/ui/Text";
import TitleIcon from "@/components/wrapped/TitleIcon";
import { worldcupIcons } from "@/constants/icons";
import { colors } from "@/constants/theme";
import { characterImage } from "@/lib/contents";

const CHEER = require("../../../assets/images/characters/cheer.png");
// 캐릭터 그림 비율 (410 × 305)
const CHEER_RATIO = 305 / 410;
const BASE = 540;
// 파란 바탕 위 반투명 흰색
const WHITE_14 = "rgba(255, 255, 255, 0.14)";
const WHITE_18 = "rgba(255, 255, 255, 0.18)";

type ViewRef = Ref<ComponentRef<typeof View>>;

// 공통 바탕: 파랑 + 장식 원 + 맨 아래 "옛썰" 한 줄 문구 + 캐릭터
function Frame({
  ref,
  width,
  story,
  tagline,
  cheerSize,
  children,
}: {
  ref?: ViewRef;
  width: number;
  story?: boolean;
  tagline: string;
  cheerSize: number;
  children: ReactNode;
}) {
  const k = width / BASE;
  const height = story ? (width * 16) / 9 : width;
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width,
        height,
        backgroundColor: colors.primary,
        overflow: "hidden",
        paddingTop: (story ? 64 : 36) * k,
        paddingHorizontal: (story ? 40 : 36) * k,
        paddingBottom: (story ? 48 : 36) * k,
      }}
    >
      <View
        style={{
          position: "absolute",
          ...(story
            ? { left: -120 * k, top: 260 * k }
            : { right: -80 * k, top: -90 * k }),
          width: (story ? 380 : 260) * k,
          height: (story ? 380 : 260) * k,
          borderRadius: 999,
          backgroundColor: colors.primaryDeco,
          opacity: story ? 0.35 : 0.45,
        }}
      />
      {children}
      <View
        style={{
          marginTop: "auto",
          flexDirection: "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexShrink: 1 }}>
          <Text
            style={{
              fontSize: (story ? 30 : 26) * k,
              fontWeight: "800",
              color: colors.onPrimary,
            }}
          >
            옛썰
          </Text>
          <Text
            style={{
              marginTop: 2 * k,
              fontSize: (story ? 16 : 14) * k,
              color: colors.primarySoft,
            }}
          >
            {tagline}
          </Text>
        </View>
        <Image
          source={CHEER}
          style={{
            width: cheerSize * k,
            height: cheerSize * k * CHEER_RATIO,
            marginBottom: -8 * k,
          }}
          contentFit="contain"
        />
      </View>
    </View>
  );
}

// 맨 위 라임 배지 + "n명이 골랐어요"
function TopLine({
  k,
  label,
  count,
}: {
  k: number;
  label: string;
  count?: number;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 * k }}>
      <View
        style={{
          paddingVertical: 6 * k,
          paddingHorizontal: 12 * k,
          borderRadius: 999,
          backgroundColor: colors.accent,
        }}
      >
        <Text
          style={{
            fontSize: 15 * k,
            fontWeight: "800",
            color: colors.onAccent,
          }}
        >
          {label}
        </Text>
      </View>
      {count !== undefined && (
        <Text style={{ fontSize: 15 * k, color: colors.primarySoft }}>
          {count}명이 골랐어요
        </Text>
      )}
    </View>
  );
}

function Question({
  k,
  text,
  size,
}: {
  k: number;
  text: string;
  size: number;
}) {
  return (
    <Text
      style={{
        marginTop: 18 * k,
        fontSize: size * k,
        lineHeight: size * 1.3 * k,
        fontWeight: "800",
        color: colors.onPrimary,
      }}
      numberOfLines={3}
    >
      {text}
    </Text>
  );
}

// ---------- 밸런스 ----------
export type BalanceShare = {
  kindLabel: string;
  question: string;
  labels: [string, string];
  counts: [number, number];
  // 내가 고른 편 (안 골랐으면 null → 칩 없이)
  mine: number | null;
  // 편 이름에 "파"를 붙일지 (밸런스·오늘의 질문 O, 나만 그래? X)
  suffix: boolean;
};

export function ShareBalance({
  ref,
  width,
  data,
}: {
  ref?: ViewRef;
  width: number;
  data: BalanceShare;
}) {
  const k = width / BASE;
  const total = data.counts[0] + data.counts[1];
  const pa = total === 0 ? 50 : Math.round((data.counts[0] / total) * 100);
  const pcts = [pa, 100 - pa];
  // 경계는 30~70%로 제한해 양쪽 숫자가 보이게
  const edge = Math.min(70, Math.max(30, pa));
  const side = (i: number) =>
    data.suffix ? `${data.labels[i]}파` : data.labels[i];
  const lead = pcts[0] === pcts[1] ? null : pcts[0] > pcts[1] ? 0 : 1;
  const status =
    data.mine === null
      ? lead === null
        ? "팽팽해요!"
        : `${side(lead)}가 ${Math.abs(pcts[0] - pcts[1])}%p 앞서는 중`
      : lead === null
        ? "팽팽해요!"
        : lead === data.mine
          ? "우리 편이 이기는 중"
          : "우리 편이 밀리는 중";

  return (
    <Frame
      ref={ref}
      width={width}
      tagline={
        data.suffix
          ? "너는 어느 파? 옛썰에서 골라 봐"
          : "너는? 옛썰에서 골라 봐"
      }
      cheerSize={104}
    >
      <TopLine k={k} label={data.kindLabel} count={total} />
      <Question k={k} text={data.question} size={36} />
      <View
        style={{
          marginTop: 26 * k,
          flexDirection: "row",
          justifyContent: "space-between",
          gap: 12 * k,
        }}
      >
        <Text
          style={{
            flexShrink: 1,
            fontSize: 17 * k,
            fontWeight: "800",
            color: colors.onPrimary,
          }}
          numberOfLines={1}
        >
          {side(0)}
        </Text>
        <Text
          style={{
            flexShrink: 1,
            fontSize: 17 * k,
            fontWeight: "800",
            color: colors.accentLine,
          }}
          numberOfLines={1}
        >
          {side(1)}
        </Text>
      </View>
      <View style={{ marginTop: 10 * k, height: 96 * k }}>
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            borderRadius: 24 * k,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              width: `${edge}%`,
              backgroundColor: colors.onPrimary,
              justifyContent: "center",
              paddingHorizontal: 22 * k,
            }}
          >
            <Text
              style={{
                fontSize: (lead === 1 ? 34 : 42) * k,
                fontWeight: "800",
                color: colors.primary,
              }}
            >
              {pcts[0]}%
            </Text>
          </View>
          <View
            style={{
              flex: 1,
              backgroundColor: colors.accent,
              justifyContent: "center",
              alignItems: "flex-end",
              paddingHorizontal: 22 * k,
            }}
          >
            <Text
              style={{
                fontSize: (lead === 1 ? 42 : 34) * k,
                fontWeight: "800",
                color: colors.onAccent,
              }}
            >
              {pcts[1]}%
            </Text>
          </View>
        </View>
        <View
          style={{
            position: "absolute",
            left: `${edge}%`,
            top: 23 * k,
            marginLeft: -25 * k,
            width: 50 * k,
            height: 50 * k,
            borderRadius: 25 * k,
            borderWidth: 4 * k,
            borderColor: colors.primary,
            backgroundColor: colors.text,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text
            style={{
              fontSize: 15 * k,
              fontWeight: "800",
              color: colors.accent,
            }}
          >
            VS
          </Text>
        </View>
      </View>
      <View
        style={{
          marginTop: 14 * k,
          flexDirection: "row",
          alignItems: "center",
          gap: 8 * k,
        }}
      >
        {data.mine !== null && (
          <View
            style={{
              paddingVertical: 6 * k,
              paddingHorizontal: 12 * k,
              borderRadius: 999,
              backgroundColor: WHITE_18,
            }}
          >
            <Text
              style={{
                fontSize: 16 * k,
                fontWeight: "700",
                color: colors.onPrimary,
              }}
            >
              나는{" "}
              {data.suffix ? side(data.mine) : `‘${data.labels[data.mine]}’`}
            </Text>
          </View>
        )}
        <Text
          style={{ flexShrink: 1, fontSize: 16 * k, color: colors.primarySoft }}
          numberOfLines={1}
        >
          {status}
        </Text>
      </View>
    </Frame>
  );
}

// ---------- 골라 줘 ----------
export type PickShare = {
  question: string;
  options: string[];
  counts: number[];
  mine: number | null;
};

export function SharePick({
  ref,
  width,
  data,
}: {
  ref?: ViewRef;
  width: number;
  data: PickShare;
}) {
  const k = width / BASE;
  const total = data.counts.reduce((a, b) => a + b, 0);
  const top = Math.max(0, ...data.counts);
  const pct = (c: number) => (total === 0 ? 0 : Math.round((c / total) * 100));
  const mineTop =
    data.mine !== null && top > 0 && data.counts[data.mine] === top;
  const tagline =
    data.mine === null
      ? "너라면 뭘 고를래? 옛썰에서 골라 봐"
      : mineTop
        ? "나도 1위 골랐어! 너는?"
        : "나만 다른 거 골랐나? 너는?";

  return (
    <Frame ref={ref} width={width} tagline={tagline} cheerSize={92}>
      <TopLine k={k} label="골라 줘" count={total} />
      <Question k={k} text={data.question} size={32} />
      <View style={{ marginTop: 22 * k, gap: 8 * k }}>
        {data.options.slice(0, 5).map((label, i) => {
          const c = data.counts[i] ?? 0;
          const isTop = top > 0 && c === top;
          const isMine = data.mine === i;
          const fill = isTop
            ? colors.onPrimary
            : isMine
              ? colors.primaryLight
              : WHITE_18;
          const fg = isTop || isMine ? colors.text : colors.onPrimary;
          return (
            <View
              key={i}
              style={{
                height: 50 * k,
                borderRadius: 14 * k,
                overflow: "hidden",
                backgroundColor: WHITE_14,
              }}
            >
              <View
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: `${pct(c)}%`,
                  backgroundColor: fill,
                }}
              />
              <View
                style={{
                  flex: 1,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8 * k,
                  paddingHorizontal: 16 * k,
                }}
              >
                <Text
                  style={{
                    flex: 1,
                    fontSize: 18 * k,
                    fontWeight: isTop || isMine ? "800" : "500",
                    color: fg,
                  }}
                  numberOfLines={1}
                >
                  {label}
                </Text>
                {isMine && (
                  <Chip
                    k={k}
                    label="내 선택"
                    bg={colors.text}
                    fg={colors.accent}
                  />
                )}
                {isTop && (
                  <Chip
                    k={k}
                    label="1위"
                    bg={colors.accent}
                    fg={colors.onAccent}
                  />
                )}
                <Text
                  style={{
                    width: 52 * k,
                    textAlign: "right",
                    fontSize: 18 * k,
                    fontWeight: "800",
                    color: fg,
                  }}
                >
                  {pct(c)}%
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Frame>
  );
}

function Chip({
  k,
  label,
  bg,
  fg,
}: {
  k: number;
  label: string;
  bg: string;
  fg: string;
}) {
  return (
    <View
      style={{
        paddingVertical: 3 * k,
        paddingHorizontal: 8 * k,
        borderRadius: 999,
        backgroundColor: bg,
      }}
    >
      <Text style={{ fontSize: 12 * k, fontWeight: "800", color: fg }}>
        {label}
      </Text>
    </View>
  );
}

// ---------- 월드컵 ----------
export type WorldcupShare = {
  round: string;
  title: string;
  plays: number;
  mine: string;
  // "모두의 1위와 같아요!" · "모두의 순위로는 n위" · "나만 아는 1위"
  rankLine: string;
  top: { name: string; rate: number; mine: boolean }[];
};

export function ShareWorldcup({
  ref,
  width,
  data,
}: {
  ref?: ViewRef;
  width: number;
  data: WorldcupShare;
}) {
  const k = width / BASE;
  return (
    <Frame
      ref={ref}
      width={width}
      story
      tagline="너의 1위는? 옛썰에서 해 봐"
      cheerSize={140}
    >
      <TopLine k={k} label={`옛썰대전 ${data.round}`} />
      <Question k={k} text={data.title} size={40} />
      <View
        style={{
          marginTop: 40 * k,
          paddingVertical: 30 * k,
          paddingHorizontal: 28 * k,
          borderRadius: 32 * k,
          backgroundColor: colors.onPrimary,
          alignItems: "center",
        }}
      >
        <Text
          style={{
            fontSize: 18 * k,
            fontWeight: "700",
            color: colors.iconStrong,
          }}
        >
          나의 우승
        </Text>
        <View style={{ marginTop: 10 * k }}>
          <AppIcon
            name={worldcupIcons.trophy}
            size={44 * k}
            color={colors.accent}
          />
        </View>
        <Text
          style={{
            marginTop: 8 * k,
            fontSize: 44 * k,
            lineHeight: 54 * k,
            fontWeight: "800",
            color: colors.primary,
            textAlign: "center",
          }}
          numberOfLines={2}
        >
          {data.mine}
        </Text>
        <View
          style={{
            marginTop: 14 * k,
            paddingVertical: 8 * k,
            paddingHorizontal: 14 * k,
            borderRadius: 999,
            backgroundColor: colors.accentSoft,
          }}
        >
          <Text
            style={{
              fontSize: 17 * k,
              fontWeight: "700",
              color: colors.onAccentSoft,
            }}
          >
            {data.rankLine}
          </Text>
        </View>
      </View>
      <Text
        style={{
          marginTop: 30 * k,
          fontSize: 18 * k,
          fontWeight: "800",
          color: colors.onPrimary,
        }}
      >
        모두의 순위{" "}
        <Text
          style={{
            fontSize: 15 * k,
            fontWeight: "500",
            color: colors.primarySoft,
          }}
        >
          · {data.plays}명 참여
        </Text>
      </Text>
      <View style={{ marginTop: 14 * k, gap: 12 * k }}>
        {data.top.map((t, i) => (
          <View
            key={t.name}
            style={{ flexDirection: "row", alignItems: "center", gap: 12 * k }}
          >
            <View
              style={{
                width: 34 * k,
                height: 34 * k,
                borderRadius: 17 * k,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: i === 0 ? colors.accent : WHITE_18,
              }}
            >
              <Text
                style={{
                  fontSize: 16 * k,
                  fontWeight: "800",
                  color: i === 0 ? colors.onAccent : colors.onPrimary,
                }}
              >
                {i + 1}
              </Text>
            </View>
            <Text
              style={{
                width: 150 * k,
                fontSize: 19 * k,
                fontWeight: t.mine ? "800" : "500",
                color: colors.onPrimary,
              }}
              numberOfLines={1}
            >
              {t.name}
            </Text>
            <View
              style={{
                flex: 1,
                height: 12 * k,
                borderRadius: 999,
                overflow: "hidden",
                backgroundColor: WHITE_18,
              }}
            >
              <View
                style={{
                  width: `${t.rate}%`,
                  height: "100%",
                  borderRadius: 999,
                  backgroundColor: t.mine ? colors.accent : colors.onPrimary,
                }}
              />
            </View>
            <Text
              style={{
                width: 52 * k,
                textAlign: "right",
                fontSize: 17 * k,
                fontWeight: "700",
                color: colors.onPrimary,
              }}
            >
              {t.rate}%
            </Text>
          </View>
        ))}
      </View>
    </Frame>
  );
}

// 월드컵 "내 1위" 한 줄: 모두의 1위와 같은지 · 몇 위인지 · 아무도 우승으로 안 골랐는지
export function worldcupRankLine(rankIndex: number, wins: number): string {
  if (rankIndex < 0 || wins === 0) return "나만 아는 1위";
  if (rankIndex === 0) return "모두의 1위와 같아요!";
  return `모두의 순위로는 ${rankIndex + 1}위`;
}

// 이미지로 찍을 카드를 화면 밖에 그려 두는 자리 (보이지 않음, 찍을 때만 쓴다)
export const CAPTURE_WIDTH = 360;
export function ShareOffscreen({ children }: { children: ReactNode }) {
  return (
    <View
      style={{ position: "absolute", left: -10000, top: 0 }}
      pointerEvents="none"
    >
      {children}
    </View>
  );
}

// ---------- 현실 빙고 (2026-12-01 콘텐츠 확장) ----------
// 스토리 세로형: 등급(라임 알약) · 내 빙고판(칸 글자까지, 체크는 흰색 · 완성 줄은 연두) · 칸·줄 · 상위 % · 닉네임(선택)·학교
// 2026-12-01 사용자 피드백: 칸 안 글자도 보이게 → 판을 폭 가득 키우고 위 문구를 줄임
export type BingoShare = {
  label: string;
  tier: string;
  n: number;
  // 칸 문구 (순서대로)
  cells: string[];
  // 칸 순서 번호(0부터): 체크한 칸 · 완성된 줄에 든 칸
  checked: number[];
  lineCells: number[];
  score: number;
  lines: number;
  // 비교 숫자 (참여가 적으면 없음)
  topPct?: number;
  avg?: number;
  // "민지 · 중앙대" 또는 "중앙대"
  who: string;
};

export function ShareBingo({ ref, width, data }: { ref?: ViewRef; width: number; data: BingoShare }) {
  const k = width / BASE;
  const board = (BASE - 80) * k;
  const gap = 8 * k;
  const cell = (board - gap * (data.n - 1)) / data.n;
  const checked = new Set(data.checked);
  const lineCells = new Set(data.lineCells);
  const textSize = (data.n >= 5 ? 12 : 15) * k;
  return (
    <Frame ref={ref} width={width} story tagline="너는 몇 칸? 옛썰에서 해 봐" cheerSize={110}>
      <TopLine k={k} label={data.label} />
      <View style={{ marginTop: 18 * k, flexDirection: "row", alignItems: "center", gap: 12 * k }}>
        <Text style={{ fontSize: 22 * k, fontWeight: "800", color: colors.onPrimary }}>나의 등급</Text>
        <View style={{ paddingVertical: 8 * k, paddingHorizontal: 20 * k, borderRadius: 999, backgroundColor: colors.accent }}>
          <Text style={{ fontSize: 30 * k, fontWeight: "900", color: colors.onAccent }}>{data.tier}</Text>
        </View>
      </View>
      <View style={{ marginTop: 24 * k, width: board, flexDirection: "row", flexWrap: "wrap", gap }}>
        {Array.from({ length: data.n * data.n }, (_, i) => {
          const line = lineCells.has(i);
          const on = checked.has(i);
          return (
            <View
              key={i}
              style={{
                width: cell,
                height: cell,
                borderRadius: 14 * k,
                alignItems: "center",
                justifyContent: "center",
                padding: 6 * k,
                backgroundColor: line ? colors.accent : on ? colors.onPrimary : WHITE_14,
              }}
            >
              <Text
                style={{
                  fontSize: textSize,
                  lineHeight: textSize * 1.3,
                  fontWeight: line || on ? "800" : "500",
                  textAlign: "center",
                  color: line ? colors.onAccent : on ? colors.primary : colors.primarySoft,
                }}
                numberOfLines={3}
              >
                {data.cells[i] ?? ""}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={{ marginTop: 20 * k, flexDirection: "row", gap: 12 * k }}>
        <View style={{ flex: 1, padding: 16 * k, borderRadius: 22 * k, backgroundColor: WHITE_18 }}>
          <Text style={{ fontSize: 28 * k, fontWeight: "900", color: colors.onPrimary }}>
            {data.score}칸 · {data.lines}줄
          </Text>
          <Text style={{ marginTop: 4 * k, fontSize: 14 * k, color: colors.primarySoft }}>나의 빙고</Text>
        </View>
        {data.topPct !== undefined && (
          <View style={{ flex: 1, padding: 16 * k, borderRadius: 22 * k, backgroundColor: WHITE_18 }}>
            <Text style={{ fontSize: 28 * k, fontWeight: "900", color: colors.onPrimary }}>상위 {data.topPct}%</Text>
            <Text style={{ marginTop: 4 * k, fontSize: 14 * k, color: colors.primarySoft }}>옛썰러 평균 {data.avg}칸</Text>
          </View>
        )}
      </View>
      <Text style={{ marginTop: 14 * k, fontSize: 16 * k, fontWeight: "700", color: colors.primarySoft }}>{data.who}</Text>
    </Frame>
  );
}

// ---------- 유형 테스트 (2026-12-01 콘텐츠 확장) ----------
// 스토리 세로형: 테스트 이름 · "나의 유형" · 캐릭터 · 유형 이름(크게) · 한 줄 소개 · 특징 칩 · 옛썰러 중 n% · 닉네임(선택)·학교
export type TestShare = {
  label: string;
  name: string;
  tagline: string;
  traits: string[];
  character: string | null;
  // 참여가 적으면 없음
  samePct?: number;
  who: string;
};

export function ShareTest({ ref, width, data }: { ref?: ViewRef; width: number; data: TestShare }) {
  const k = width / BASE;
  return (
    <Frame ref={ref} width={width} story tagline="너는 무슨 유형? 옛썰에서 해 봐" cheerSize={110}>
      <TopLine k={k} label={data.label} />
      <View
        style={{
          marginTop: 40 * k,
          paddingVertical: 34 * k,
          paddingHorizontal: 28 * k,
          borderRadius: 32 * k,
          backgroundColor: colors.onPrimary,
          alignItems: "center",
        }}
      >
        <Text style={{ fontSize: 18 * k, fontWeight: "700", color: colors.iconStrong }}>나의 유형</Text>
        <Image source={characterImage(data.character)} style={{ marginTop: 12 * k, width: 150 * k, height: 150 * k }} contentFit="contain" />
        <Text
          style={{
            marginTop: 12 * k,
            fontSize: 38 * k,
            lineHeight: 48 * k,
            fontWeight: "900",
            color: colors.primary,
            textAlign: "center",
          }}
          numberOfLines={3}
        >
          {data.name}
        </Text>
        {!!data.tagline && (
          <Text style={{ marginTop: 10 * k, fontSize: 18 * k, lineHeight: 26 * k, color: colors.textStrong, textAlign: "center" }} numberOfLines={2}>
            {data.tagline}
          </Text>
        )}
        {data.traits.length > 0 && (
          <View style={{ marginTop: 16 * k, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 * k }}>
            {data.traits.map((tr) => (
              <View key={tr} style={{ paddingVertical: 6 * k, paddingHorizontal: 14 * k, borderRadius: 999, backgroundColor: colors.primarySoft }}>
                <Text style={{ fontSize: 16 * k, fontWeight: "700", color: colors.primaryStrong }}>{tr}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      {data.samePct !== undefined && (
        <View style={{ marginTop: 20 * k, alignSelf: "flex-start", paddingVertical: 10 * k, paddingHorizontal: 18 * k, borderRadius: 999, backgroundColor: colors.accent }}>
          <Text style={{ fontSize: 22 * k, fontWeight: "900", color: colors.onAccent }}>옛썰러 중 {data.samePct}%가 이 유형</Text>
        </View>
      )}
      <Text style={{ marginTop: 14 * k, fontSize: 16 * k, fontWeight: "700", color: colors.primarySoft }}>{data.who}</Text>
    </Frame>
  );
}

// ---------- 나의 옛썰 카드 (2026-12-03 콘텐츠 확장 5단계) ----------
// 스토리 세로형: "요즘의 ○○" · 9칸 (빈칸은 옅게) · 닉네임(선택)·학교. 칭호·소수 의견 %는 넣지 않는다 (학기 결산 전용)
export type MyCardShare = {
  title: string;
  tiles: ({ label: string; name: string; emoji: string | null; character: string | null; kind: string } | null)[];
  who: string;
};

export function ShareMyCard({ ref, width, data }: { ref?: ViewRef; width: number; data: MyCardShare }) {
  const k = width / BASE;
  const board = (BASE - 80) * k;
  const gap = 10 * k;
  const cell = (board - gap * 2) / 3;
  return (
    <Frame ref={ref} width={width} story tagline="너의 9칸은? 옛썰에서 만들어 봐" cheerSize={110}>
      <TopLine k={k} label="MY YES SUR" />
      <Question k={k} text={data.title} size={40} />
      <View style={{ marginTop: 28 * k, width: board, flexDirection: "row", flexWrap: "wrap", gap }}>
        {data.tiles.map((t, i) => (
          <View
            key={i}
            style={{
              width: cell,
              height: cell,
              borderRadius: 18 * k,
              alignItems: "center",
              justifyContent: "center",
              padding: 8 * k,
              gap: 4 * k,
              backgroundColor: !t ? WHITE_14 : t.kind === "content" ? colors.primarySoft : t.kind === "badge" ? colors.accentSoft : colors.onPrimary,
            }}
          >
            {t && (
              <>
                <Text style={{ fontSize: 12 * k, fontWeight: "700", color: colors.textMuted }} numberOfLines={1}>
                  {t.label}
                </Text>
                {t.kind === "content" ? (
                  <Image source={characterImage(t.character)} style={{ width: 56 * k, height: 56 * k }} contentFit="contain" />
                ) : (
                  <Text style={{ fontSize: 38 * k, lineHeight: 48 * k }}>{t.emoji ?? "⭐"}</Text>
                )}
                <Text
                  style={{ fontSize: 15 * k, lineHeight: 19 * k, fontWeight: "900", color: colors.text, textAlign: "center" }}
                  numberOfLines={2}
                >
                  {t.name}
                </Text>
              </>
            )}
          </View>
        ))}
      </View>
      <Text style={{ marginTop: 18 * k, fontSize: 16 * k, fontWeight: "700", color: colors.primarySoft }}>{data.who}</Text>
    </Frame>
  );
}

// ---------- 학기 결산 (2026-12-11 결산 디자인 WShare.dc.html, 360 × 640 기준) ----------
// 파랑 바탕 · 위 "YES SUR WRAPPED · 학기" + "{닉네임}의 이번 학기는" · 흰 칭호 카드(아이콘 · 이름 · 설명, 테이프, 캐릭터가 걸터앉음)
// · 기록 3칸(가장 많이 한 활동은 연두) · "특히 ○○는 옛썰러 상위 n%였어요" · 아래 닉네임·학교 + 옛썰
export type WrappedShare = {
  semester: string;
  // 닉네임 또는 "나"
  heading: string;
  // 칭호 code (아이콘)
  code: string;
  title: string;
  description: string;
  stats: { value: string; label: string; top: boolean }[];
  topLine: string | null;
  who: string;
};

const WRAP_BASE = 360;

export function ShareWrapped({ ref, width, data }: { ref?: ViewRef; width: number; data: WrappedShare }) {
  const k = width / WRAP_BASE;
  return (
    <View
      ref={ref}
      collapsable={false}
      style={{
        width,
        height: (width * 16) / 9,
        overflow: "hidden",
        backgroundColor: colors.primary,
        paddingTop: 34 * k,
        paddingHorizontal: 24 * k,
        paddingBottom: 28 * k,
      }}
    >
      {/* 장식 원 두 개 */}
      <View style={{ position: "absolute", right: -110 * k, top: -70 * k, width: 280 * k, height: 280 * k, borderRadius: 999, backgroundColor: colors.primaryStrong }} />
      <View style={{ position: "absolute", left: -80 * k, bottom: 60 * k, width: 200 * k, height: 200 * k, borderRadius: 999, backgroundColor: colors.primaryStrong }} />

      <View style={{ alignSelf: "flex-start", paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 999, backgroundColor: WHITE_14 }}>
        <Text style={{ fontSize: 11 * k, fontWeight: "800", color: colors.accent }}>YES SUR WRAPPED · {data.semester}</Text>
      </View>
      <Text style={{ marginTop: 12 * k, fontSize: 22 * k, lineHeight: 30 * k, fontWeight: "800", color: colors.onPrimary }}>
        {data.heading}의{"\n"}이번 학기는
      </Text>

      {/* 칭호 카드 */}
      <View style={{ marginTop: 86 * k, padding: 20 * k, paddingTop: 22 * k, borderRadius: 28 * k, backgroundColor: colors.surface }}>
        <View
          style={{
            position: "absolute",
            left: 24 * k,
            top: -12 * k,
            width: 84 * k,
            height: 24 * k,
            borderRadius: 3 * k,
            backgroundColor: colors.accent,
            opacity: 0.65,
            transform: [{ rotate: "-4deg" }],
          }}
        />
        <Image
          source={characterImage("cheer")}
          style={{ position: "absolute", right: 4 * k, top: -86 * k, width: 104 * k, height: 80 * k }}
          contentFit="contain"
        />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 * k }}>
          <TitleIcon code={data.code} size={40 * k} box={56 * k} boxColor={colors.primaryFaint} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 11 * k, fontWeight: "800", color: colors.primary }}>이번 학기 칭호</Text>
            <Text style={{ marginTop: 2 * k, fontSize: 22 * k, lineHeight: 28 * k, fontWeight: "800", color: colors.onAccent }} numberOfLines={2}>
              {data.title}
            </Text>
          </View>
        </View>
        <Text style={{ marginTop: 12 * k, fontSize: 13 * k, lineHeight: 20 * k, color: colors.iconStrong }} numberOfLines={2}>
          {data.description}
        </Text>
      </View>

      {/* 기록 3칸 */}
      <View style={{ marginTop: 12 * k, flexDirection: "row", gap: 8 * k }}>
        {data.stats.map((s) => (
          <View
            key={s.label}
            style={{ flex: 1, paddingVertical: 12 * k, paddingHorizontal: 10 * k, borderRadius: 18 * k, backgroundColor: s.top ? colors.accentSoft : colors.surface }}
          >
            <Text style={{ fontSize: 19 * k, fontWeight: "800", color: colors.onAccent }}>{s.value}</Text>
            <Text style={{ marginTop: 1 * k, fontSize: 11 * k, color: colors.iconStrong }} numberOfLines={1}>
              {s.label}
            </Text>
          </View>
        ))}
      </View>
      {data.topLine && <Text style={{ marginTop: 12 * k, fontSize: 12 * k, color: colors.onPrimaryMuted }}>{data.topLine}</Text>}

      {/* 아래: 닉네임·학교 + 옛썰 */}
      <View style={{ marginTop: "auto", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 8 * k }}>
        <View style={{ flexShrink: 1 }}>
          {!!data.who && <Text style={{ fontSize: 11 * k, fontWeight: "800", color: colors.onPrimary }}>{data.who}</Text>}
          <Text style={{ marginTop: 3 * k, fontSize: 11 * k, color: colors.onPrimaryMuted }}>너는 어떤 옛썰러였어? 옛썰에서 결산 받아 봐</Text>
        </View>
        <Text style={{ fontSize: 20 * k, fontWeight: "800", color: colors.onPrimary }}>옛썰</Text>
      </View>
    </View>
  );
}
