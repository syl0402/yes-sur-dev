// 학기 결산 칭호 아이콘 13개 (2026-12-11 결산 디자인 WTitles.dc.html: 채운 모양 + 두세 가지 색, 이모지 대신)
// code = wrapped_titles.code. 모르는 code면 새내기 아이콘. size = 아이콘 크기, box = 바탕 상자(살짝 기울임) 크기 (없으면 아이콘만)
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { colors } from "@/constants/theme";

// 아이콘 색 묶음: full = 진한 바탕용(쨍한 라임) · pastel = 흰 바탕용(라임을 연하게) · muted = 아직 못 받은 배지(회색)
export type IconTone = "full" | "pastel" | "muted";
type Palette = Pick<typeof colors, "primary" | "primaryMuted" | "accent" | "accentDeep" | "accentInk" | "coral" | "onAccent" | "onPrimary">;
const PALETTES: Record<IconTone, Palette> = {
  full: colors,
  pastel: { ...colors, accent: colors.accentPastel, accentDeep: colors.accentPastelStrong },
  muted: {
    ...colors,
    primary: colors.textSubtle,
    primaryMuted: colors.borderStrong,
    accent: colors.borderStrong,
    accentDeep: colors.textSubtle,
    accentInk: colors.textSubtle,
    coral: colors.borderStrong,
    onAccent: colors.textSubtle,
    onPrimary: colors.surface,
  },
};

function Glyph({ code, C }: { code: string; C: Palette }) {
  switch (code) {
    case "minority":
      return (
        <>
          <Path d="M16 3l10 4v8c0 7-4.5 11.5-10 14-5.5-2.5-10-7-10-14V7z" fill={C.primary} />
          <Path d="M16 9.5l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill={C.accent} />
        </>
      );
    case "majority":
      return (
        <>
          <Circle cx="11" cy="10" r="5" fill={C.primary} />
          <Path d="M2.5 27c0-5.5 3.8-9.5 8.5-9.5s8.5 4 8.5 9.5z" fill={C.primary} />
          <Circle cx="22" cy="12" r="4.2" fill={C.accent} />
          <Path d="M14.5 27c.5-4.6 3.5-8 7.5-8s7.4 3.4 7.6 8z" fill={C.accent} />
        </>
      );
    case "relate":
      return (
        <>
          <Path d="M14 27S3 20.5 3 12.5A6 6 0 0 1 14 9a6 6 0 0 1 11 3.5C25 20.5 14 27 14 27z" fill={C.coral} />
          <Path d="M24 15s-5-3-5-6.6a2.8 2.8 0 0 1 5-1.7 2.8 2.8 0 0 1 5 1.7C29 12 24 15 24 15z" fill={C.accent} />
        </>
      );
    case "explorer":
      return (
        <>
          <Circle cx="13" cy="13" r="9" fill={C.primary} />
          <Circle cx="13" cy="13" r="5.5" fill={C.primaryMuted} />
          <Circle cx="11" cy="11" r="1.8" fill={C.onPrimary} />
          <Rect x="20" y="19" width="5" height="11" rx="2.5" transform="rotate(-45 22.5 24.5)" fill={C.onAccent} />
        </>
      );
    case "received":
      return (
        <>
          <Path d="M5 4h7v11a4 4 0 0 0 8 0V4h7v11a11 11 0 0 1-22 0z" fill={C.coral} />
          <Rect x="5" y="4" width="7" height="5" rx="1" fill={C.onPrimary} />
          <Rect x="20" y="4" width="7" height="5" rx="1" fill={C.onPrimary} />
        </>
      );
    case "surveys":
      return (
        <>
          <Path d="M4 6a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H13l-6 5v-5a3 3 0 0 1-3-3z" fill={C.primary} />
          <Path d="M13 10a3 3 0 1 1 4.3 2.7c-.8.4-1.3 1-1.3 1.8v.5" fill="none" stroke={C.onPrimary} strokeWidth={2.4} strokeLinecap="round" />
          <Circle cx="16" cy="18" r="1.4" fill={C.onPrimary} />
        </>
      );
    case "responses":
      return (
        <>
          <Ellipse cx="16" cy="5" rx="7" ry="2.4" fill="none" stroke={C.accent} strokeWidth={2.4} />
          <Circle cx="16" cy="16" r="8" fill={C.primary} />
          <Circle cx="13" cy="15.5" r="1.4" fill={C.onPrimary} />
          <Circle cx="19" cy="15.5" r="1.4" fill={C.onPrimary} />
          <Path d="M13 19c1.8 1.6 4.2 1.6 6 0" fill="none" stroke={C.onPrimary} strokeWidth={1.8} strokeLinecap="round" />
          <Path d="M5 17c-2 1-3 4-2 7 2-1 4-2 5-4zM27 17c2 1 3 4 2 7-2-1-4-2-5-4z" fill={C.primaryMuted} />
        </>
      );
    case "worldcups":
      return (
        <>
          <Path d="M4 10l6 5 6-9 6 9 6-5-2.5 15h-19z" fill={C.accent} />
          <Rect x="6.5" y="24" width="19" height="4" rx="2" fill={C.accentDeep} />
          <Circle cx="16" cy="18" r="2.2" fill={C.primary} />
          <Circle cx="4" cy="9" r="2" fill={C.accent} />
          <Circle cx="16" cy="5" r="2" fill={C.accent} />
          <Circle cx="28" cy="9" r="2" fill={C.accent} />
        </>
      );
    case "votes":
      return (
        <>
          <Rect x="14.5" y="5" width="3" height="20" rx="1.5" fill={C.onAccent} />
          <Rect x="8" y="25" width="16" height="4" rx="2" fill={C.onAccent} />
          <Rect x="4" y="7" width="24" height="3" rx="1.5" fill={C.onAccent} />
          <Path d="M2 17h10a5 5 0 0 1-10 0z" fill={C.primary} />
          <Path d="M20 17h10a5 5 0 0 1-10 0z" fill={C.accent} />
        </>
      );
    case "daily":
      return (
        <>
          <Rect x="3" y="5" width="26" height="24" rx="5" fill={C.primaryMuted} />
          <Path d="M3 10a5 5 0 0 1 5-5h16a5 5 0 0 1 5 5v2H3z" fill={C.primary} />
          <Rect x="9" y="2" width="3" height="6" rx="1.5" fill={C.onAccent} />
          <Rect x="20" y="2" width="3" height="6" rx="1.5" fill={C.onAccent} />
          <Path d="M10 20l4 4 8-8" fill="none" stroke={C.accent} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
    case "contents":
      return (
        <>
          <Rect x="3" y="3" width="12" height="12" rx="4" fill={C.primary} />
          <Rect x="17" y="3" width="12" height="12" rx="4" fill={C.accent} />
          <Rect x="3" y="17" width="12" height="12" rx="4" fill={C.coral} />
          <Rect x="17" y="17" width="12" height="12" rx="4" fill={C.primaryMuted} />
        </>
      );
    case "comments":
      return (
        <>
          <Path d="M3 8a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H12l-6 5v-5.2A4 4 0 0 1 3 19z" fill={C.accent} />
          <Circle cx="10.5" cy="13.5" r="2" fill={C.onAccent} />
          <Circle cx="16" cy="13.5" r="2" fill={C.onAccent} />
          <Circle cx="21.5" cy="13.5" r="2" fill={C.onAccent} />
        </>
      );
    default:
      return (
        <>
          <Path d="M16 22V12" stroke={C.accentInk} strokeWidth={2.6} strokeLinecap="round" />
          <Path d="M16 14c0-5-3.5-8-9-8 0 5 3.5 8 9 8z" fill={C.accent} />
          <Path d="M16 12c0-4.5 3-7.5 9-7.5 0 4.5-3.5 7.5-9 7.5z" fill={C.accentDeep} />
          <Path d="M8 21h16l-2 8H10z" fill={C.coral} />
        </>
      );
  }
}

// 칭호별 바탕 상자 색 (디자인 WTitles)
const BOX: Record<string, string> = {
  minority: colors.primarySoft,
  majority: colors.primarySoft,
  relate: colors.coralSoft,
  explorer: colors.primarySoft,
  received: colors.coralSoft,
  surveys: colors.primarySoft,
  responses: colors.accentSoft,
  worldcups: colors.accentSoft,
  votes: colors.accentSoft,
  daily: colors.primarySoft,
  contents: colors.surfaceSubtle,
  comments: colors.accentSoft,
};

export default function TitleIcon({
  code,
  size = 40,
  box,
  boxColor,
  tone = "full",
}: {
  code: string;
  size?: number;
  box?: number;
  boxColor?: string;
  tone?: IconTone;
}) {
  const svg = (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessible={false}>
      <Glyph code={code} C={PALETTES[tone]} />
    </Svg>
  );
  if (!box) return svg;
  return (
    <View
      style={[
        styles.box,
        { width: box, height: box, borderRadius: Math.round(box / 3), backgroundColor: boxColor ?? BOX[code] ?? colors.accentSoft },
      ]}
    >
      {svg}
    </View>
  );
}

// 반짝이 별 (결산 장식)
export function Sparkle({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d="M12 1c1.2 7.6 3.4 9.8 11 11-7.6 1.2-9.8 3.4-11 11-1.2-7.6-3.4-9.8-11-11 7.6-1.2 9.8-3.4 11-11z" fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-4deg" }],
  },
});

