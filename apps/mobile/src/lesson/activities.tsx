import { Chatterbox, type ChatterboxController } from "@kids-lang/characters";
import type { ConceptId } from "@kids-lang/content-schema";
import type {
  ExerciseState,
  HideAndSeekView,
  MeetView,
  PairCard,
  PaperPairsView,
  Side,
  WhatsMissingView,
  WhoSaidItView,
  WordView,
} from "@kids-lang/engine";
import {
  BigButton,
  PaperCard,
  SpeakerIcon,
  TickIcon,
  Wiggle,
  colors,
  fonts,
  paperShadow,
  space,
} from "@kids-lang/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptArt, ConceptPicture, UnfoldingArt, conceptOf, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { LivingArt } from "../content/LivingArt";
import { CARD_GAP, useCardSize } from "../lib/useCardSize";
import { FoldingCard } from "./FoldingCard";
import { Word } from "./Word";
import { WordToken, useDropTargets, type ActivityProps } from "./exercises";

/** How long two turned cards stay up before they pair or turn back. */
const TURN_BACK_MS = 900;
const UNFOLD_MS = 1100;
/** The new word's card. */
const MEET = 210;

/** A new word, big and on its own, before it is asked about. */
export function Meet({
  state,
  lang,
}: ActivityProps & { state: ExerciseState & { view: MeetView } }) {
  const { prompt, direction } = state.view;
  return (
    <View style={styles.column}>
      <PaperCard style={styles.meet}>
        <View style={styles.center}>
          <NewPicture conceptId={prompt.conceptId} size={MEET * 0.9} />
        </View>
      </PaperCard>
      <View style={styles.pair}>
        {/* In the order they're spoken: the word the child knows, then the new one. */}
        {prompt.text && <Text style={styles.known}>{meaningOf(prompt.conceptId)}</Text>}
        <Word word={prompt} direction={direction} lang={lang} size={40} />
      </View>
    </View>
  );
}

/** Unfolds, then comes to life. */
function NewPicture({ conceptId, size }: { conceptId: ConceptId; size: number }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), UNFOLD_MS + 150);
    return () => clearTimeout(timer);
  }, []);
  return open ? (
    <LivingArt conceptId={conceptId} size={size} />
  ) : (
    <UnfoldingArt art={conceptOf(conceptId).art} size={size} durationMs={UNFOLD_MS} />
  );
}

/** Everyone peeks out from behind the folded hills; tap the one who was named. */
export function HideAndSeek({
  state,
  solved,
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
          const found = state.highlight === id || (solved && id === state.view.answer);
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
              <Wiggle active={state.highlight === id}>
                <View style={{ transform: [{ translateY: found ? -14 : 18 }] }}>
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

/**
 * Two chatterboxes each say a word. Tapping one only ever plays its word again, as often as the
 * child likes; the tick underneath is the answer.
 */
export function WhoSaidIt({
  state,
  boxes,
  solved,
  onHear,
  onPick,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: WhoSaidItView };
  /** Filled with each chatterbox's controller, so the lesson can make them talk. */
  boxes: Map<Side, ChatterboxController>;
  onHear: (box: Side, word: WordView) => void;
  onPick: (box: Side) => void;
}) {
  const { picture, sayings, answer, direction } = state.view;
  return (
    <View style={styles.column}>
      <ConceptPicture conceptId={picture} size={104} />
      <View style={styles.row}>
        {sayings.map(({ box, word }) => (
          <Wiggle key={box} active={Boolean(state.highlight) && box === answer}>
            <BigButton
              onPress={() => onHear(box, word)}
              label={`Hear the ${box} one`}
              color={solved && box === answer ? colors.gold : colors.card}
              size={104}
              style={styles.box}
              testID={`box-${box}`}
            >
              <Chatterbox
                ref={(c) => {
                  if (c) boxes.set(box, c);
                  else boxes.delete(box);
                }}
                tint={box === "left" ? "bright" : "gold"}
                size={60}
              />
              <View style={styles.hear}>
                <SpeakerIcon size={24} color={colors.teal} />
                <Word word={word} direction={direction} lang={lang} size={21} />
              </View>
            </BigButton>
            <BigButton
              onPress={() => onPick(box)}
              disabled={disabled}
              label={`Choose the ${box} one`}
              color={solved && box === answer ? colors.gold : colors.card}
              size={72}
              style={styles.pick}
              testID={`pick-${box}`}
            >
              <TickIcon size={36} color={colors.teal} />
            </BigButton>
          </Wiggle>
        ))}
      </View>
    </View>
  );
}

/** Every picture showing, one folding up, or one gone and a gap in its place. */
export type Folding = "flat" | "folding" | "gone";

/** One picture folds away; drag (or tap) the right spoken word into the gap. */
export function WhatsMissing({
  state,
  solved,
  fold,
  playWord,
  onDrop,
  disabled,
  lang,
}: ActivityProps & {
  state: ExerciseState & { view: WhatsMissingView };
  fold: Folding;
  playWord: (w: WordView) => void;
  onDrop: (word: ConceptId, gap: ConceptId) => void;
}) {
  const card = useCardSize();
  const [selected, setSelected] = useState<ConceptId>();
  /** The gap was tapped before a word: the words wiggle, to show what comes first. */
  const [early, setEarly] = useState(false);
  const { register, dropAt } = useDropTargets();
  const gone = fold === "gone" && !solved;
  const { pictures, words, answer, direction } = state.view;
  return (
    <View style={styles.apart}>
      <View style={styles.row}>
        {pictures.map((id) =>
          fold !== "flat" && !solved && id === answer ? (
            <View key="gap" style={{ width: card + paperShadow.offset }}>
              <Pressable
                ref={register(id)}
                onPress={() => {
                  if (!selected) return setEarly(true);
                  onDrop(selected, answer);
                  setSelected(undefined);
                }}
                disabled={disabled || !gone}
                accessibilityRole="button"
                accessibilityLabel="gap"
                testID="gap"
                style={[
                  styles.gap,
                  { width: card, height: card },
                  selected && gone && { backgroundColor: colors.gold },
                ]}
              >
                {selected && gone && <TappingHand style={styles.hand} />}
              </Pressable>
              {fold === "folding" && <FoldingCard conceptId={id} size={card} />}
            </View>
          ) : (
            <ConceptPicture
              key={id}
              conceptId={id}
              size={card}
              color={solved && id === answer ? colors.gold : colors.card}
            />
          ),
        )}
      </View>
      <View style={[styles.row, styles.words]}>
        {gone &&
          words.map((w) => (
            <WordToken
              key={w.conceptId}
              word={w}
              disabled={disabled}
              selected={selected === w.conceptId}
              hint={early || state.highlight === w.conceptId}
              label={<Word word={w} direction={direction} lang={lang} size={19} onColor />}
              onPick={() => {
                setEarly(false);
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
  column: { alignItems: "center", gap: space.md },
  row: { flexDirection: "row", justifyContent: "center", gap: CARD_GAP, flexWrap: "wrap" },
  pair: { alignItems: "center" },
  known: { fontFamily: fonts.latinRegular, fontSize: 26, color: colors.inkSoft },
  box: { minWidth: 140 },
  hear: { flexDirection: "row", alignItems: "center", gap: space.sm },
  pick: { marginTop: space.md },
  apart: { gap: space.xl },
  words: { minHeight: 92 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scene: { height: 250 },
  meet: { width: MEET, height: MEET },
  hills: { flex: 1, flexDirection: "row", justifyContent: "space-around", alignItems: "center" },
  hidingPlace: { width: 104, height: 140, alignItems: "center", overflow: "hidden" },
  hill: { position: "absolute", left: 0, right: 0, bottom: 0, height: 78 },
  gap: {
    borderRadius: 14,
    borderWidth: 3,
    borderStyle: "dashed",
    borderColor: colors.inkSoft,
    backgroundColor: colors.card,
  },
  hand: { right: 8, bottom: -16 },
  pairs: { maxWidth: CARD * 2 + space.md, alignSelf: "center" },
  card: { width: CARD, height: CARD },
});
