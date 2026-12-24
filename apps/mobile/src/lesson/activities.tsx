import { CAST, PaperCharacter, type CharacterController } from "@kids-lang/characters";
import type { CharacterId, ConceptId } from "@kids-lang/content-schema";
import type {
  ExerciseState,
  HideAndSeekView,
  MeetView,
  PairCard,
  PaperPairsView,
  WhatsMissingView,
  WhoSaidItView,
  WordView,
} from "@kids-lang/engine";
import { BigButton, PaperCard, SpeakerIcon, NextIcon, Wiggle, colors, space } from "@kids-lang/ui";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptArt, ConceptPicture, UnfoldingArt, conceptOf, meaningOf } from "../content/art";
import { Word } from "./Word";
import { WordToken, useDropTargets, type ActivityProps } from "./exercises";

/** How long two turned cards stay up before they pair or turn back. */
const TURN_BACK_MS = 900;

/** A new word, big and on its own, before it is asked about. */
export function Meet({
  state,
  onNext,
  disabled,
  lang,
}: ActivityProps & { state: ExerciseState & { view: MeetView }; onNext: () => void }) {
  const { t } = useTranslation();
  const { prompt, direction } = state.view;
  return (
    <View style={styles.column}>
      <PaperCard style={styles.meet}>
        <View style={styles.center}>
          <UnfoldingArt art={conceptOf(prompt.conceptId).art} size={150} />
        </View>
      </PaperCard>
      <Word word={prompt} direction={direction} lang={lang} size={44} meaning />
      <BigButton
        onPress={onNext}
        disabled={disabled}
        label={t("lesson.next")}
        size={80}
        color={colors.teal}
        testID="next"
      >
        <NextIcon color={colors.card} />
      </BigButton>
    </View>
  );
}

/** Everyone peeks out from behind the folded hills; tap the one who was named. */
export function HideAndSeek({
  state,
  onTap,
  disabled,
}: ActivityProps & {
  state: ExerciseState & { view: HideAndSeekView };
  onTap: (id: ConceptId) => void;
}) {
  return (
    <PaperCard color={colors.sky} style={styles.scene}>
      <View style={styles.hills}>
        {state.view.choices.map((id, i) => {
          const found = state.highlight === id;
          return (
            <Pressable
              key={id}
              onPress={() => onTap(id)}
              disabled={disabled}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={meaningOf(id)}
              testID={`hiding-${id}`}
              style={[styles.hidingPlace, { marginTop: i % 2 ? 0 : 36 }]}
            >
              <Wiggle active={found}>
                <View style={{ transform: [{ translateY: found ? -8 : 18 }] }}>
                  <ConceptArt conceptId={id} size={84} />
                </View>
              </Wiggle>
              <View style={styles.hill} pointerEvents="none">
                <Svg width="100%" height="100%" viewBox="0 0 100 60" preserveAspectRatio="none">
                  <Polygon
                    points="0,60 0,22 30,4 52,18 52,60"
                    fill={i % 2 ? "#83C35F" : "#A8D98A"}
                  />
                  <Polygon points="52,60 52,18 76,0 100,20 100,60" fill="#6BAE4A" />
                  <Polygon points="0,60 30,4 52,60" fill="#8FCB6B" />
                </Svg>
              </View>
            </Pressable>
          );
        })}
      </View>
    </PaperCard>
  );
}

/** Two characters each say a word; tap the one who named the picture. */
export function WhoSaidIt({
  state,
  cast,
  onPick,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: WhoSaidItView };
  /** Filled with each speaker's controller, so the lesson can make them talk. */
  cast: Map<CharacterId, CharacterController>;
  onPick: (character: CharacterId) => void;
}) {
  const { picture, sayings, answer, direction } = state.view;
  return (
    <View style={styles.column}>
      <ConceptPicture conceptId={picture} size={130} />
      <View style={styles.row}>
        {sayings.map(({ character, word }, i) => (
          <Wiggle key={character} active={Boolean(state.highlight) && character === answer}>
            <BigButton
              onPress={() => onPick(character)}
              disabled={disabled}
              label={CAST[character].name}
              size={140}
              testID={`speaker-${character}`}
            >
              <PaperCharacter
                ref={(c) => {
                  if (c) cast.set(character, c);
                  else cast.delete(character);
                }}
                character={character}
                interactive={false}
                size={110}
                appearDelaySec={i * 0.3}
              />
              <Word word={word} direction={direction} lang={lang} size={22} />
            </BigButton>
          </Wiggle>
        ))}
      </View>
    </View>
  );
}

/** One picture folds away; drag (or tap) the right spoken word into the gap. */
export function WhatsMissing({
  state,
  foldedAway,
  playWord,
  onDrop,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: WhatsMissingView };
  foldedAway: boolean;
  playWord: (w: WordView) => void;
  onDrop: (word: ConceptId, gap: ConceptId) => void;
}) {
  const [selected, setSelected] = useState<ConceptId>();
  const { register, dropAt } = useDropTargets();
  const { pictures, words, answer, direction } = state.view;
  return (
    <View style={styles.apart}>
      <View style={styles.row}>
        {pictures.map((id) =>
          foldedAway && id === answer ? (
            <Pressable
              key="gap"
              ref={register(id)}
              onPress={() => {
                if (!selected) return;
                onDrop(selected, answer);
                setSelected(undefined);
              }}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel="gap"
              testID="gap"
              style={[styles.gap, selected && { backgroundColor: colors.gold }]}
            />
          ) : (
            <ConceptPicture key={id} conceptId={id} size={96} />
          ),
        )}
      </View>
      <View style={[styles.row, styles.words]}>
        {foldedAway &&
          words.map((w) => (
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
                dropAt(x, y, (hit) => {
                  if (hit) onDrop(w.conceptId, answer);
                  done(Boolean(hit));
                })
              }
            />
          ))}
      </View>
    </View>
  );
}

/** Turn two cards at a time to pair each spoken word with its picture. */
export function PaperPairs({
  state,
  playWord,
  onPair,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: PaperPairsView };
  playWord: (w: WordView) => void;
  onPair: (keys: [string, string]) => void;
}) {
  const [turned, setTurned] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const turn = (card: PairCard) => {
    if (turned.length === 2 || turned.includes(card.key)) return;
    if (card.kind === "sound") playWord(card.word);
    const [first] = turned;
    setTurned([...turned, card.key]);
    if (!first) return;
    timer.current = setTimeout(() => {
      setTurned([]);
      onPair([first, card.key]);
    }, TURN_BACK_MS);
  };

  return (
    <View style={[styles.row, styles.pairs]}>
      {state.view.cards.map((card) => {
        const paired = state.matched.includes(card.word.conceptId);
        const up = paired || turned.includes(card.key);
        return (
          <Pressable
            key={card.key}
            onPress={() => turn(card)}
            disabled={disabled || paired}
            accessibilityRole="button"
            accessibilityLabel={up ? `${card.kind} ${meaningOf(card.word.conceptId)}` : "card"}
            testID={`card-${card.key}`}
          >
            <Animated.View key={up ? "up" : "down"} entering={ZoomIn.duration(160)}>
              {!up ? (
                <PaperCard color={colors.teal} style={styles.card}>
                  <Svg width="100%" height="100%" viewBox="0 0 100 100">
                    <Polygon points="50,14 86,50 50,86 14,50" fill={colors.tealDark} />
                    <Polygon points="50,14 86,50 50,50" fill="#4FBDB4" />
                  </Svg>
                </PaperCard>
              ) : card.kind === "picture" ? (
                <ConceptPicture
                  conceptId={card.word.conceptId}
                  size={CARD}
                  color={paired ? colors.gold : colors.card}
                />
              ) : (
                <PaperCard color={paired ? colors.gold : colors.card} style={styles.card}>
                  <View style={styles.center}>
                    <SpeakerIcon size={card.word.text ? 40 : 64} color={colors.ink} />
                    <Word word={card.word} direction={state.view.direction} lang={lang} size={24} />
                  </View>
                </PaperCard>
              )}
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}

const CARD = 128;

const styles = StyleSheet.create({
  column: { alignItems: "center", gap: space.lg },
  row: { flexDirection: "row", justifyContent: "center", gap: space.md, flexWrap: "wrap" },
  apart: { gap: space.xxl },
  words: { minHeight: 92 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scene: { height: 250 },
  meet: { width: 200, height: 200 },
  hills: { flex: 1, flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  hidingPlace: { width: 104, height: 140, alignItems: "center", overflow: "hidden" },
  hill: { position: "absolute", left: 0, right: 0, bottom: 0, height: 78 },
  gap: {
    width: 96,
    height: 96,
    borderRadius: 14,
    borderWidth: 3,
    borderStyle: "dashed",
    borderColor: colors.inkSoft,
  },
  pairs: { maxWidth: CARD * 2 + space.md, alignSelf: "center" },
  card: { width: CARD, height: CARD },
});
