// 카드 바꾸기 시트 (2026-12-14 나의 옛썰 디자인 MQ)
// 제목 "n번 자리에 넣을 카드" · 동그란 닫기 · 종류 칩(전체·테스트·빙고·옛썰대전·투표·배지)
// 연파랑 바탕에 종류별 묶음 + 3열 카드. 고른 카드는 파란 테두리, 이미 앨범에 있는 카드는 파란 체크
// 아래 고정 줄: 고른 카드 + "n번 자리 · {원래 카드} 대신" + [바꾸기] (바꾸는 방식은 서버 그대로: 다른 자리 카드를 고르면 그 자리는 자동 추천)
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";

import AppIcon from "@/components/AppIcon";
import CardTile, { CardIcon } from "@/components/myCard/CardTile";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Chip from "@/components/ui/Chip";
import { Text } from "@/components/ui/Text";
import { myYessurIcons } from "@/constants/icons";
import { colors, fontSize, spacing } from "@/constants/theme";
import type { LibraryItem } from "@/lib/myCard";
import { CARD_GROUP_TITLE, CARD_KIND_LABEL, type CardKind, cardKind } from "@/lib/myYessur";

const ORDER: CardKind[] = ["test", "bingo", "worldcup", "vote", "badge"];
const GAP = spacing.sm;
const MAX_WIDTH = 430;

type Props = {
  slot: number;
  library: LibraryItem[];
  // 지금 앨범에 들어 있는 카드 (파란 체크)
  inCard: Set<string>;
  currentKey: string | null;
  // 원래 자리 카드 이름 ("○○ 대신")
  currentName: string | null;
  picked: boolean;
  onPick: (key: string | null) => void;
  onClose: () => void;
};

export default function CardPicker({ slot, library, inCard, currentKey, currentName, picked, onPick, onClose }: Props) {
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<CardKind | "all">("all");
  const [chosen, setChosen] = useState<LibraryItem | null>(null);
  // 시트 안쪽 폭 (BottomSheet 좌우 여백 16 · 연파랑 칸 좌우 여백 16)
  const inner = Math.min(width, MAX_WIDTH) - spacing.md * 4;
  const tileW = (inner - GAP * 2) / 3;
  const kinds = ORDER.filter((k) => library.some((it) => cardKind(it) === k));

  return (
    <BottomSheet onClose={onClose}>
      <View style={styles.head}>
        <View style={styles.flex}>
          <Text style={styles.title}>{slot + 1}번 자리에 넣을 카드</Text>
          <Text style={styles.sub}>
            모은 카드 {library.length}장 · <Text style={[styles.sub, styles.blue]}>파란 체크</Text>는 이미 앨범에 있어요
          </Text>
        </View>
        <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="닫기" style={styles.close}>
          <AppIcon name={myYessurIcons.close} size={20} color={colors.iconStrong} />
        </Pressable>
      </View>

      {library.length === 0 ? (
        <Text style={styles.sub}>아직 카드가 없어요. 빙고·테스트를 하거나 투표·옛썰대전에 참여하면 모여요.</Text>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
            <Chip label="전체" selected={filter === "all"} onPress={() => setFilter("all")} />
            {kinds.map((k) => (
              <Chip key={k} label={CARD_KIND_LABEL[k]} selected={filter === k} onPress={() => setFilter(k)} />
            ))}
          </ScrollView>
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {kinds
              .filter((k) => filter === "all" || filter === k)
              .map((k) => {
                const items = library.filter((it) => cardKind(it) === k);
                return (
                  <View key={k} style={styles.group}>
                    <Text style={styles.groupTitle}>
                      {CARD_GROUP_TITLE[k]} <Text style={styles.groupCount}>{items.length}</Text>
                    </Text>
                    <View style={styles.grid}>
                      {items.map((it) => (
                        <CardTile
                          key={it.key}
                          item={it}
                          width={tileW}
                          height={tileW * 1.12}
                          selected={chosen?.key === it.key}
                          checked={inCard.has(it.key)}
                          onPress={() => setChosen(it)}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
          </ScrollView>
        </>
      )}

      {/* 아래 고정 줄: 고른 카드 + 바꾸기 */}
      {chosen ? (
        <View style={styles.foot}>
          <CardIcon item={chosen} size={44} />
          <View style={styles.flex}>
            <Text style={styles.footName} numberOfLines={1}>
              {chosen.name}
            </Text>
            <Text style={styles.footSub} numberOfLines={1}>
              {slot + 1}번 자리{currentName ? ` · ${currentName} 대신` : ""}
            </Text>
          </View>
          <Button
            title="바꾸기"
            small
            disabled={chosen.key === currentKey}
            onPress={() => onPick(chosen.key)}
          />
        </View>
      ) : (
        picked && (
          <Pressable onPress={() => onPick(null)} hitSlop={8} style={styles.reset}>
            <Text style={styles.resetText}>자동 추천으로 되돌리기</Text>
          </Pressable>
        )
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: "800",
    color: colors.onAccent,
  },
  sub: {
    marginTop: 4,
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  blue: {
    fontWeight: "800",
    color: colors.primary,
  },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceMuted,
  },
  chipRow: {
    flexGrow: 0,
    marginTop: spacing.md,
  },
  chips: {
    gap: spacing.sm,
  },
  list: {
    maxHeight: 400,
    marginTop: spacing.md,
    marginHorizontal: -spacing.md,
    backgroundColor: colors.primaryFaint,
  },
  listContent: {
    gap: spacing.lg,
    padding: spacing.md,
  },
  group: {
    gap: spacing.sm + 2,
  },
  groupTitle: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.primary,
  },
  groupCount: {
    fontWeight: "700",
    color: colors.textSubtle,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GAP,
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
    marginHorizontal: -spacing.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footName: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.onAccent,
  },
  footSub: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  reset: {
    alignSelf: "center",
    marginTop: spacing.md,
  },
  resetText: {
    fontSize: fontSize.small,
    fontWeight: "600",
    color: colors.textMuted,
    textDecorationLine: "underline",
  },
});

