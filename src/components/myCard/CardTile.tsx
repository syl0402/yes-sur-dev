// 나의 옛썰 카드 한 장 (2026-12-14 나의 옛썰 디자인 MD·MQ: 흰 카드 · 동그란 아이콘 · 결과 이름 굵게 2줄 · 종류 작은 회색 글씨)
// 테스트 = 결과 캐릭터 · 옛썰대전 = 후보 사진(없으면 왕관) · 빙고·투표·배지 = 두 가지 색 아이콘 (흰 바탕이라 연한 라임)
// selected = 시트에서 고른 카드(파란 테두리) · checked = 이미 앨범에 있는 카드(오른쪽 위 파란 체크) · 빈칸 = 점선 "+ 할 것"
import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";

import AppIcon from "@/components/AppIcon";
import { Text } from "@/components/ui/Text";
import TitleIcon from "@/components/wrapped/TitleIcon";
import { myYessurIcons } from "@/constants/icons";
import { colors, fontSize, radius, shadow, spacing } from "@/constants/theme";
import { contentImageUrl } from "@/lib/contentImage";
import { characterImage } from "@/lib/contents";
import type { LibraryItem } from "@/lib/myCard";
import { CARD_KIND_LABEL, cardCircle, cardGlyph, cardKind } from "@/lib/myYessur";

type Props = {
  item: LibraryItem | null;
  width: number;
  height: number;
  selected?: boolean;
  checked?: boolean;
  emptyLabel?: string;
  onPress?: () => void;
};

// 카드 아이콘 (동그라미 안). 카드 바꾸기 시트 아래 줄에서도 쓴다
export function CardIcon({ item, size }: { item: LibraryItem; size: number }) {
  const kind = cardKind(item);
  const photo = kind === "worldcup" ? contentImageUrl(item.image) : null;
  const inner = Math.round(size * 0.66);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: cardCircle(kind) }]}>
      {kind === "test" ? (
        <Image source={characterImage(item.character)} style={{ width: inner, height: inner }} contentFit="contain" />
      ) : photo ? (
        <Image source={{ uri: photo }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />
      ) : (
        <TitleIcon code={cardGlyph(item)} size={inner} tone="pastel" />
      )}
    </View>
  );
}

export default function CardTile({ item, width, height, selected, checked, emptyLabel = "채우기", onPress }: Props) {
  const icon = Math.round(Math.min(width, height) * 0.42);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={item ? `${CARD_KIND_LABEL[cardKind(item)]} ${item.name}` : emptyLabel}
      accessibilityState={{ selected: !!selected }}
      style={({ pressed }) => [
        styles.tile,
        { width, height },
        item ? styles.filled : styles.empty,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {!item ? (
        <>
          <Text style={styles.plus}>+</Text>
          <Text style={styles.emptyText} numberOfLines={2}>
            {emptyLabel}
          </Text>
        </>
      ) : (
        <>
          <CardIcon item={item} size={icon} />
          <Text style={styles.name} numberOfLines={2}>
            {item.name}
          </Text>
          <Text style={styles.kind} numberOfLines={1}>
            {CARD_KIND_LABEL[cardKind(item)]}
          </Text>
        </>
      )}
      {checked && (
        <View style={styles.check}>
          <AppIcon name={myYessurIcons.check} size={12} color={colors.onPrimary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.xl,
  },
  filled: {
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  empty: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.primaryMuted,
  },
  selected: {
    borderColor: colors.primary,
  },
  pressed: {
    opacity: 0.75,
  },
  circle: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  name: {
    fontSize: fontSize.small,
    lineHeight: 17,
    fontWeight: "800",
    color: colors.onAccent,
    textAlign: "center",
  },
  kind: {
    fontSize: fontSize.caption - 1,
    color: colors.textSubtle,
  },
  check: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primary,
  },
  plus: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.primaryMuted,
  },
  emptyText: {
    fontSize: fontSize.caption,
    color: colors.primaryStrong,
    textAlign: "center",
  },
});
