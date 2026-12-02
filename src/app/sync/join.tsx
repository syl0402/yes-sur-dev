// ys-155 싱크로율 초대 받기 · F-705 (2026-12-01): 친구가 보낸 "싱크로율 링크"(/sync/join?from=코드)로 들어오는 곳
// 로그인 안 됐으면 로그인·가입 뒤 이 화면으로 돌아온다 (src/lib/returnTo.ts). [연결하기]를 눌러야 연결 (둘 다 고른 것 = 비교 동의)
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { errorMessage } from "@/lib/errors";
import { showNotice } from "@/lib/notice";
import { connectSync, fetchShareOwner, isShareCode, type ShareOwner } from "@/lib/sync";

export default function SyncJoin() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  // undefined = 불러오는 중, null = 없는 링크
  const [owner, setOwner] = useState<ShareOwner | null | undefined>(undefined);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!isShareCode(from)) return;
    fetchShareOwner(from).then((o) => alive && setOwner(o));
    return () => {
      alive = false;
    };
  }, [from]);

  // 링크 모양이 틀렸으면 서버에 묻지 않고 바로 안내
  if (owner === undefined && isShareCode(from)) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "싱크로율" }} />
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!owner || !isShareCode(from)) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "싱크로율" }} />
        <EmptyState title="올바르지 않은 링크예요" message="친구에게 링크를 다시 받아 주세요." emoji="💙" />
      </View>
    );
  }
  if (owner.is_me) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: "싱크로율" }} />
        <EmptyState title="내가 보낸 링크예요" message="이 링크를 친구에게 보내 주세요." emoji="💙" />
      </View>
    );
  }

  const go = async () => {
    setConnecting(true);
    try {
      const id = owner.sync_id ?? (await connectSync(from));
      router.replace({ pathname: "/sync/[id]", params: { id: String(id) } });
    } catch (e) {
      showNotice("연결하지 못했어요", errorMessage(e as Error));
      setConnecting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: "싱크로율" }} />
      <View style={styles.card}>
        <Text style={styles.heart}>💙</Text>
        <Text style={styles.title}>{owner.nickname}님이 싱크로율을 보자고 해요</Text>
        <Text style={styles.desc}>
          둘 다 답한 빙고·테스트, 커뮤니티 투표, 오늘의 질문 중 같은 선택이 몇 개인지 보여 줘요. 테스트·투표·오늘의 질문에서 둘이 같은 답을 골랐으면 그 답도 서로 보여요. 다르게 고른 답과 빙고 칸의 내용은 보내지 않지만, 보기가 둘뿐이면 짐작할 수 있어요.
        </Text>
        <Button
          title={owner.sync_id ? "싱크로율 보기" : `${owner.nickname}님과 연결하기`}
          onPress={go}
          loading={connecting}
          disabled={connecting}
          style={styles.button}
        />
        <Text style={styles.fine}>연결은 나의 옛썰 → 싱크로율 친구에서 언제든 끊을 수 있어요.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: "center",
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  card: {
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.xl,
    backgroundColor: colors.primarySoft,
  },
  heart: {
    fontSize: 40,
  },
  title: {
    fontSize: fontSize.subtitle,
    fontWeight: "800",
    color: colors.text,
    textAlign: "center",
  },
  desc: {
    fontSize: fontSize.label,
    lineHeight: 21,
    color: colors.textStrong,
    textAlign: "center",
  },
  button: {
    alignSelf: "stretch",
    marginTop: spacing.sm,
  },
  fine: {
    fontSize: fontSize.caption,
    color: colors.textMuted,
    textAlign: "center",
  },
});
