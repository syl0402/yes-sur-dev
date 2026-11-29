// 유형 테스트 하기 (2026-12-01 콘텐츠 확장 3단계). 질문을 한 장씩: 상황 문구 · 캐릭터 · 질문 · 보기 4개
// 고르면 잠깐 뒤 다음 질문 (마지막은 [결과 보기]) · 이전으로 돌아가 고칠 수 있다 · 결과는 서버가 계산
import { Image } from "expo-image";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInRight } from "react-native-reanimated";

import BottomBar from "@/components/ui/BottomBar";
import Button from "@/components/ui/Button";
import OptionRow from "@/components/ui/OptionRow";
import ProgressBar from "@/components/ui/ProgressBar";
import { Text } from "@/components/ui/Text";
import { colors, fontSize, radius, spacing } from "@/constants/theme";
import { type ContentDetail, characterImage } from "@/lib/contents";

// 고른 뒤 다음 질문으로 넘어가기까지 (고른 표시를 잠깐 보여 주려고)
const NEXT_MS = 280;

type Props = {
  content: ContentDetail;
  sending: boolean;
  onSubmit: (optionIds: number[]) => void;
};

export default function TestPlay({ content, sending, onSubmit }: Props) {
  const items = content.items;
  const [index, setIndex] = useState(0);
  // {질문 id: 보기 id}
  const [choices, setChoices] = useState<Record<number, number>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const item = items[index];
  const last = index === items.length - 1;
  const done = items.every((it) => choices[it.id] !== undefined);

  const choose = (optionId: number) => {
    setChoices((prev) => ({ ...prev, [item.id]: optionId }));
    if (last) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setIndex((i) => Math.min(i + 1, items.length - 1)), NEXT_MS);
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.top}>
          <Text style={styles.topTitle} numberOfLines={1}>
            {content.title}
          </Text>
          <Text style={styles.topCount}>
            <Text style={styles.topNow}>{index + 1}</Text> / {items.length}
          </Text>
        </View>
        <ProgressBar value={(index + 1) / items.length} />

        <Animated.View key={item.id} entering={FadeInRight.duration(250)} style={styles.area}>
          <View style={styles.scene}>
            <Image source={characterImage("question")} style={styles.char} contentFit="contain" accessible={false} />
            {!!item.scene && <Text style={styles.sceneText}>{item.scene}</Text>}
            <Text style={styles.question}>{item.text}</Text>
          </View>
          <View style={styles.options}>
            {item.options.map((o) => (
              <OptionRow key={o.id} label={o.text} selected={choices[item.id] === o.id} onPress={() => choose(o.id)} />
            ))}
          </View>
        </Animated.View>
      </ScrollView>

      <BottomBar>
        <Button
          title="이전"
          variant="outline"
          onPress={() => setIndex((i) => Math.max(0, i - 1))}
          disabled={index === 0 || sending}
          style={styles.prev}
        />
        {last ? (
          <Button
            title="결과 보기"
            onPress={() => onSubmit(items.map((it) => choices[it.id]))}
            disabled={!done || sending}
            loading={sending}
            style={styles.next}
          />
        ) : (
          <Button
            title="다음"
            onPress={() => setIndex((i) => i + 1)}
            disabled={choices[item.id] === undefined}
            style={styles.next}
          />
        )}
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    padding: spacing.md,
    gap: spacing.md,
  },
  top: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  topTitle: {
    flex: 1,
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.textMuted,
  },
  topCount: {
    fontSize: fontSize.small,
    color: colors.textMuted,
  },
  topNow: {
    fontSize: fontSize.body,
    fontWeight: "800",
    color: colors.primary,
  },
  area: {
    gap: spacing.md,
  },
  scene: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
  },
  char: {
    width: 88,
    height: 88,
  },
  sceneText: {
    fontSize: fontSize.small,
    fontWeight: "700",
    color: colors.onPrimaryMuted,
  },
  question: {
    fontSize: fontSize.subtitle,
    lineHeight: 26,
    fontWeight: "800",
    textAlign: "center",
    color: colors.onPrimary,
  },
  options: {
    gap: spacing.sm,
  },
  prev: {
    flex: 1,
  },
  next: {
    flex: 2,
  },
});
