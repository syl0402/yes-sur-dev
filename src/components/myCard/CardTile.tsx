// 나의 옛썰 카드 한 칸 (2026-12-03 콘텐츠 확장 5단계). 종류마다 바탕색이 다르다
// 빙고·테스트 = 연파랑 + 캐릭터 · 배지 = 연연두 · 월드컵 = 후보 사진(없으면 🏆) · 투표 = 흰색 · 빈칸 = 점선 "＋"
import { Image } from "expo-image";
import { Pressable, StyleSheet } from "react-native";

import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius } from "@/constants/theme";
import { contentImageUrl } from "@/lib/contentImage";
import { characterImage } from "@/lib/contents";
import type { LibraryItem } from "@/lib/myCard";

type Props = {
  item: LibraryItem | null;
  size: number;
  // 고르는 중인 칸 (라임 테두리)
  active?: boolean;
  emptyLabel?: string;
  onPress?: () => void;
};

export default function CardTile({ item, size, active, emptyLabel = "채우기", onPress }: Props) {
  const tone = !item ? styles.empty : item.kind === "content" ? styles.content : item.kind === "badge" ? styles.badge : styles.plain;
  const photo = item?.kind === "worldcup" ? contentImageUrl(item.image) : null;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={item ? `${item.label} ${item.name}` : emptyLabel}
      style={({ pressed }) => [styles.tile, { width: size, height: size }, tone, active && styles.active, pressed && styles.pressed]}
    >
      {!item ? (
        <>
          <Text style={styles.plus}>＋</Text>
          <Text style={styles.emptyText} numberOfLines={2}>
            {emptyLabel}
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.label} numberOfLines={1}>
            {item.label}
          </Text>
          {item.kind === "content" ? (
            <Image source={characterImage(item.character)} style={styles.char} contentFit="contain" />
          ) : photo ? (
            <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" />
          ) : (
            <Text style={styles.emoji}>{item.emoji ?? "⭐"}</Text>
          )}
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    padding: 4,
    borderRadius: radius.md,
  },
  content: {
    backgroundColor: colors.primarySoft,
  },
  badge: {
    backgroundColor: colors.accentSoft,
  },
  plain: {
    backgroundColor: colors.surface,
  },
  empty: {
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.onPrimaryMuted,
    backgroundColor: colors.onPrimarySoft,
  },
  active: {
    borderWidth: 3,
    borderStyle: "solid",
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    fontSize: fontSize.caption - 2,
    fontWeight: "700",
    color: colors.textMuted,
  },
  char: {
    width: 34,
    height: 34,
  },
  photo: {
    width: 34,
    height: 34,
    borderRadius: 8,
  },
  emoji: {
    fontSize: 24,
    lineHeight: 30,
  },
  name: {
    fontSize: fontSize.caption - 1,
    lineHeight: 14,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  plus: {
    fontSize: 20,
    color: colors.onPrimaryMuted,
  },
  emptyText: {
    fontSize: fontSize.caption - 2,
    color: colors.onPrimaryMuted,
    textAlign: "center",
  },
});
