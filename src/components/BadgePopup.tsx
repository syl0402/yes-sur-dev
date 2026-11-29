// 배지 획득 팝업 (2026-12-02 콘텐츠 확장 4단계, 시안 ⑨). 여러 개를 한꺼번에 받으면 하나로 묶어 보여 준다
import { router } from "expo-router";
import { Modal, Pressable, StyleSheet, View } from "react-native";

import Button from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import type { NewBadge } from "@/lib/badges";

export default function BadgePopup({ badges, onClose }: { badges: NewBadge[]; onClose: () => void }) {
  const one = badges.length === 1 ? badges[0] : null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="닫기">
        <Pressable style={styles.card} onPress={() => undefined}>
          <View style={styles.medals}>
            {badges.slice(0, 4).map((b) => (
              <View key={b.code} style={styles.medal}>
                <Text style={styles.medalEmoji}>{b.emoji}</Text>
              </View>
            ))}
          </View>
          <Text style={styles.title}>{one ? `배지 획득! ${one.name}` : `배지 ${badges.length}개를 받았어요!`}</Text>
          <Text style={styles.desc}>
            {one ? one.description : badges.map((b) => b.name).join(" · ")}
            {"\n"}나의 옛썰에 모아 뒀어요.
          </Text>
          <Button
            title="나의 옛썰 보기"
            onPress={() => {
              onClose();
              router.push("/my-yessur");
            }}
            style={styles.button}
          />
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.later}>닫기</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    backgroundColor: colors.overlay,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  medals: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  medal: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  medalEmoji: {
    fontSize: 30,
  },
  title: {
    marginTop: spacing.xs,
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  desc: {
    fontSize: fontSize.label,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: "center",
  },
  button: {
    alignSelf: "stretch",
    marginTop: spacing.sm,
  },
  later: {
    paddingVertical: spacing.xs,
    fontSize: fontSize.label,
    color: colors.textMuted,
  },
});
