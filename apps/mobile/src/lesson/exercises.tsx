import type { ConceptId } from "@kids-lang/content-schema";
import type {
  DragMatchView,
  ExerciseState,
  ListenTapView,
  SayItView,
  ShadowMatchView,
  WordView,
} from "@kids-lang/engine";
import {
  BigButton,
  MicIcon,
  SpeakerIcon,
  TickIcon,
  Wiggle,
  colors,
  fonts,
  radius,
  space,
} from "@kids-lang/ui";
import { useRef, useState, type ComponentRef } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ConceptPicture, meaningOf } from "../content/art";
import { CARD_GAP, useCardSize } from "../lib/useCardSize";
import { Word } from "./Word";

/** Generous hit area around drop targets: little fingers are imprecise (CLAUDE.md §9). */
const DROP_SLOP = 40;

export interface ActivityProps {
  disabled: boolean;
  /** Answered: show it finished while the child moves on. */
  solved?: boolean;
  lang: string;
}

export function ListenTap({
  state,
  solved,
  onTap,
  disabled,
}: ActivityProps & {
  state: ExerciseState & { view: ListenTapView | ShadowMatchView };
  onTap: (id: ConceptId) => void;
}) {
  const card = useCardSize();
  return (
    <View style={styles.choices}>
      {state.view.choices.map((id) => (
        <Wiggle key={id} active={state.highlight === id}>
          <Pressable
            onPress={() => onTap(id)}
            disabled={disabled}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={meaningOf(id)}
            testID={`choice-${id}`}
          >
            <ConceptPicture
              conceptId={id}
              size={card}
              shadow={
                state.view.template === "shadowMatch" && !(solved && id === state.view.answer)
              }
              color={
                state.highlight === id || (solved && id === state.view.answer)
                  ? colors.gold
                  : colors.card
              }
            />
          </Pressable>
        </Wiggle>
      ))}
    </View>
  );
}

/** What the speaking activity is doing. "Aloud" is without a microphone: the child taps a tick. */
export type Speaking = "aloud" | "ready" | "listening" | "playing";

/** The child says the word. With a microphone, paper strips dance to their voice. */
export function SayIt({
  state,
  solved,
  onSay,
  disabled,
  speaking,
  level,
  lang,
  onAskGrownUp,
}: ActivityProps & {
  state: ExerciseState & { view: SayItView };
  onSay: () => void;
  speaking: Speaking;
  /** How loud the child is, 0 to 1. */
  level: SharedValue<number>;
  /** Off to the grown-ups' area, to turn on the microphone. */
  onAskGrownUp: () => void;
}) {
  const { t } = useTranslation();
  const { prompt, direction } = state.view;
  return (
    <View style={styles.sayIt}>
      <ConceptPicture conceptId={prompt.conceptId} size={124} />
      <Word word={prompt} direction={direction} lang={lang} size={30} meaning />
      <View style={styles.voice}>
        <Strips level={level} on={speaking === "listening"} />
        <BigButton
          onPress={onSay}
          // With a microphone the child can have as many goes as they like.
          disabled={
            speaking === "aloud" ? disabled : speaking !== "listening" && disabled && !solved
          }
          label={speaking === "aloud" ? "I said it" : "Say it"}
          size={92}
          color={speaking === "ready" && !solved ? colors.coral : colors.gold}
          testID="say-it"
        >
          {speaking === "aloud" ? (
            <TickIcon size={54} color={colors.ink} />
          ) : speaking === "playing" ? (
            <SpeakerIcon size={54} color={colors.ink} />
          ) : (
            <MicIcon size={54} color={colors.ink} />
          )}
        </BigButton>
        <Strips level={level} on={speaking === "listening"} mirrored />
      </View>
      {speaking === "aloud" && !solved && (
        <Pressable
          onPress={onAskGrownUp}
          hitSlop={12}
          accessibilityRole="button"
          style={styles.grownUp}
          testID="mic-help"
        >
          <MicIcon size={26} color={colors.teal} />
          <Text style={styles.grownUpText}>{t("lesson.micIsOff")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const STRIPS = [
  { color: colors.coral, share: 0.45 },
  { color: colors.gold, share: 0.75 },
  { color: colors.teal, share: 1 },
];
const STRIP = 60;

/** Paper strips that grow with the child's voice, so they can see they're being heard. */
export function Strips({
  level,
  on,
  mirrored,
}: {
  level: SharedValue<number>;
  on: boolean;
  mirrored?: boolean;
}) {
  return (
    <View
      style={[styles.strips, mirrored && styles.mirrored, !on && styles.off]}
      testID={on && !mirrored ? "listening" : undefined}
    >
      {STRIPS.map((strip) => (
        <Strip key={strip.color} {...strip} level={level} />
      ))}
    </View>
  );
}

function Strip({
  color,
  share,
  level,
}: {
  color: string;
  share: number;
  level: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleY: withTiming(0.18 + 0.82 * share * level.value, { duration: 90 }) }],
  }));
  return <Animated.View style={[styles.strip, { backgroundColor: color }, style]} />;
}

/** Finds which registered view a drag was let go over, forgiving near misses. */
export function useDropTargets() {
  const targets = useRef(new Map<string, ComponentRef<typeof View>>());

  const register = (id: string) => (node: ComponentRef<typeof View> | null) => {
    if (node) targets.current.set(id, node);
    else targets.current.delete(id);
  };

  const dropAt = (x: number, y: number, done: (id: string | undefined) => void) => {
    let pending = targets.current.size;
    let hit: string | undefined;
    if (!pending) return done(undefined);
    targets.current.forEach((node, id) =>
      node.measureInWindow((left, top, w, h) => {
        const inX = x >= left - DROP_SLOP && x <= left + w + DROP_SLOP;
        const inY = y >= top - DROP_SLOP && y <= top + h + DROP_SLOP;
        if (inX && inY) hit ??= id;
        if (--pending === 0) done(hit);
      }),
    );
  };

  return { register, dropAt };
}

/**
 * Drag each spoken word onto its picture. Tapping a word then a picture works too, for
 * children who find dragging hard.
 */
export function DragMatch({
  state,
  onDrop,
  playWord,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: DragMatchView };
  onDrop: (word: ConceptId, picture: ConceptId) => void;
  playWord: (w: WordView) => void;
}) {
  const card = useCardSize();
  const [selected, setSelected] = useState<ConceptId | undefined>();
  const { register, dropAt } = useDropTargets();
  const { words, direction } = state.view;

  return (
    <View style={styles.drag}>
      <View style={styles.choices}>
        {words
          .filter((w) => !state.matched.includes(w.conceptId))
          .map((w) => (
            <WordToken
              key={w.conceptId}
              word={w}
              disabled={disabled}
              selected={selected === w.conceptId}
              hint={state.highlight === w.conceptId}
              label={<Word word={w} direction={direction} lang={lang} size={19} onColor />}
              onPick={() => {
                setSelected(w.conceptId);
                playWord(w);
              }}
              onRelease={(x, y, done) =>
                dropAt(x, y, (id) => {
                  if (id) onDrop(w.conceptId, id);
                  done(Boolean(id));
                })
              }
            />
          ))}
      </View>
      <View style={styles.choices}>
        {state.view.pictures.map((id) => {
          const matched = state.matched.includes(id);
          return (
            <Wiggle key={id} active={state.highlight === id}>
              <Pressable
                ref={register(id)}
                onPress={() => {
                  if (!selected || matched) return;
                  onDrop(selected, id);
                  setSelected(undefined);
                }}
                disabled={disabled || matched}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(id)}
                testID={`picture-${id}`}
              >
                <ConceptPicture
                  conceptId={id}
                  size={card}
                  color={matched ? colors.gold : state.highlight === id ? colors.leaf : colors.card}
                />
              </Pressable>
            </Wiggle>
          );
        })}
      </View>
    </View>
  );
}

/** A spoken word: tap to hear and pick it, or drag it somewhere. */
export function WordToken({
  word,
  disabled,
  selected,
  hint,
  label,
  onPick,
  onRelease,
}: {
  word: WordView;
  disabled: boolean;
  selected: boolean;
  hint: boolean;
  label?: React.ReactNode;
  onPick: () => void;
  onRelease: (absX: number, absY: number, done: (hit: boolean) => void) => void;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const home = () => {
    tx.value = withSpring(0);
    ty.value = withSpring(0);
  };
  const pan = usePanGesture({
    enabled: !disabled,
    runOnJS: true,
    minDistance: 6,
    onActivate: () => onPick(),
    onUpdate: (e) => {
      tx.value = e.translationX;
      ty.value = e.translationY;
    },
    onDeactivate: (e) => onRelease(e.absoluteX, e.absoluteY, (hit) => !hit && home()),
    onFinalize: () => {
      if (tx.value !== 0 || ty.value !== 0) setTimeout(home, 50);
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }],
    zIndex: tx.value !== 0 || ty.value !== 0 ? 10 : 0,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={style}>
        <Wiggle active={hint}>
          <BigButton
            onPress={onPick}
            disabled={disabled}
            label={`Word ${word.conceptId}`}
            size={84}
            color={selected ? colors.gold : colors.teal}
            testID={`word-${word.conceptId}`}
          >
            <SpeakerIcon size={label ? 26 : 40} color={selected ? colors.ink : colors.card} />
            {label}
          </BigButton>
        </Wiggle>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: "row", justifyContent: "center", gap: CARD_GAP, flexWrap: "wrap" },
  drag: { gap: space.xl },
  sayIt: { alignItems: "center", gap: space.md },
  voice: { flexDirection: "row", alignItems: "center", gap: space.md },
  grownUp: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 64,
    paddingHorizontal: space.md,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: radius.card,
    backgroundColor: colors.card,
  },
  grownUpText: { fontFamily: fonts.latinRegular, fontSize: 18, color: colors.ink },
  strips: { flexDirection: "row", alignItems: "center", gap: 6 },
  mirrored: { transform: [{ scaleX: -1 }] },
  off: { opacity: 0 },
  strip: { width: 12, height: STRIP, borderWidth: 2, borderColor: colors.ink },
});
