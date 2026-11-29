// 칸 바꾸기 창 (2026-12-03 콘텐츠 확장 5단계): 라이브러리(내가 한 것)에서 골라 이 칸에 넣기 · 자동 추천으로 되돌리기
import { ScrollView, StyleSheet, View } from "react-native";

import CardTile from "@/components/myCard/CardTile";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, spacing } from "@/constants/theme";
import { KIND_TITLES, type LibraryItem, type LibraryKind } from "@/lib/myCard";

const ORDER: LibraryKind[] = ["content", "badge", "worldcup", "vote"];
const TILE = 92;

type Props = {
  slot: number;
  library: LibraryItem[];
  // 지금 카드에 들어 있는 카드 (다른 칸에 있으면 표시)
  inCard: Set<string>;
  currentKey: string | null;
  picked: boolean;
  onPick: (key: string | null) => void;
  onClose: () => void;
};

export default function CardPicker({ slot, library, inCard, currentKey, picked, onPick, onClose }: Props) {
  return (
    <BottomSheet onClose={onClose}>
      <Text style={styles.title}>{slot + 1}번 칸에 넣을 카드</Text>
      <Text style={styles.sub}>
        라이브러리 {library.length}장 · 다른 칸에 있는 카드를 고르면 그 칸은 자동 추천으로 채워져요
      </Text>
      {library.length === 0 ? (
        <Text style={styles.sub}>아직 카드가 없어요. 빙고·테스트를 하거나 투표·월드컵에 참여하면 모여요.</Text>
      ) : (
        <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
          {ORDER.map((kind) => {
            const items = library.filter((it) => it.kind === kind);
            if (items.length === 0) return null;
            return (
              <View key={kind} style={styles.group}>
                <Text style={styles.groupTitle}>{KIND_TITLES[kind]}</Text>
                <View style={styles.grid}>
                  {items.map((it) => (
                    <View key={it.key} style={styles.cell}>
                      <CardTile item={it} size={TILE} active={it.key === currentKey} onPress={() => onPick(it.key)} />
                      {inCard.has(it.key) && it.key !== currentKey && <Text style={styles.inCard}>카드에 있음</Text>}
                    </View>
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
      )}
      {picked && <Button title="자동 추천으로 되돌리기" variant="outline" onPress={() => onPick(null)} style={styles.reset} />}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: spacing.md,
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
  },
  sub: {
    marginTop: 4,
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  list: {
    maxHeight: 420,
    marginTop: spacing.sm,
  },
  listContent: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  group: {
    gap: spacing.sm,
  },
  groupTitle: {
    fontSize: fontSize.label,
    fontWeight: "800",
    color: colors.textStrong,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  cell: {
    alignItems: "center",
    gap: 2,
    borderRadius: 14,
    backgroundColor: colors.primaryDeep,
    padding: 3,
  },
  inCard: {
    fontSize: fontSize.caption - 2,
    color: colors.onPrimaryMuted,
  },
  reset: {
    marginTop: spacing.sm,
  },
});
