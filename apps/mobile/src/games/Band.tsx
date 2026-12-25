import type { ConceptId } from "@kids-lang/content-schema";
import { playRound, stillAsked } from "@kids-lang/engine";
import { Wiggle, colors, space } from "@kids-lang/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { PaperCharacter } from "@kids-lang/characters";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio, type Effect } from "../lib/audio";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { Tally } from "./Tally";
import { STAGE_FACETS, drumFor, flagFor } from "./art";
import { friendsFor } from "./friends";
import { useWordGame, type GameProps } from "./useWordGame";

/** Each drum has its own sound, left to right. */
const DRUMS = ["drumLow", "drumMid", "drumHigh"] as const satisfies readonly Effect[];
const BEAT_MS = 360;

/** Hear one or two words, and tap those drums in the same order. Then the band plays it back. */
export function Band(props: GameProps) {
  const play = useWordGame(props, DRUMS);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  /** Drum beats so far, by drum. */
  const [beats, setBeats] = useState<readonly number[]>([0, 0, 0]);
  const [played, setPlayed] = useState<readonly ConceptId[]>([]);
  const [happy, setHappy] = useState(false);

  const count = round?.choices.length ?? 3;
  const ready = play.playing && Boolean(round) && scene.width > 0;
  const size = Math.min(110, scene.width / count - 18, scene.height * 0.27);
  const friend = Math.min(142, scene.height * 0.3);
  const musicians = friendsFor(Object.keys(props.start.words))
    .filter((id) => id !== play.cheer)
    .slice(0, 2);
  const wanted = stillAsked(game)[0];

  const beat = (i: number) => {
    audio.effect(DRUMS[i % DRUMS.length]!);
    setBeats((was) => was.map((n, j) => (j === i ? n + 1 : n)));
  };

  const drum = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    beat(round.choices.indexOf(id));
    const { correct, next } = playRound(game, id);
    // The drum always sounds. A wrong one just isn't in the tune.
    if (!correct) return void play.goOn(700, next);
    setPlayed((was) => [...was, id]);
    if (next.index === game.index) return void play.goOn(260, next);
    later(BEAT_MS, () => {
      audio.effect("right");
      setHappy(true);
    });
    // The whole tune, twice through.
    const tune = [...round.asks, ...round.asks];
    tune.forEach((word, n) => later(1200 + n * BEAT_MS, () => beat(round.choices.indexOf(word))));
    play.goOn(1700 + tune.length * BEAT_MS, next, () => {
      setHappy(false);
      setPlayed([]);
    });
  };

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={STAGE_FACETS} />
      {ready && round && (
        <>
          <View style={[styles.band, { bottom: size * 1.62 + space.xl }]} pointerEvents="none">
            {musicians.map((id, i) => (
              <PaperCharacter
                key={id}
                character={id}
                mood={happy ? "celebrating" : "listening"}
                size={friend}
                interactive={false}
                appearDelaySec={i * 0.15}
              />
            ))}
          </View>
          <View style={styles.drums}>
            {round.choices.map((id, i) => (
              <Drum
                key={`${game.index}-${id}`}
                id={id}
                n={i}
                size={size}
                beats={beats[i] ?? 0}
                lit={played.includes(id)}
                wiggle={game.misses > 0 && id === wanted}
                hand={play.help && id === wanted}
                onPress={() => drum(id)}
              />
            ))}
          </View>
        </>
      )}
      <Tally done={game.index + Number(happy)} total={game.rounds.length} art={flagFor} />
    </GameFrame>
  );
}

function Drum({
  id,
  n,
  size,
  beats,
  lit,
  wiggle,
  hand,
  onPress,
}: {
  id: ConceptId;
  n: number;
  size: number;
  /** Goes up by one each time it's hit. */
  beats: number;
  lit: boolean;
  wiggle: boolean;
  hand: boolean;
  onPress: () => void;
}) {
  const squash = useSharedValue(1);
  const reduce = useReducedMotion();
  const [first] = useState(beats);
  useEffect(() => {
    if (beats === first || reduce) return;
    squash.value = withSequence(
      withTiming(0.82, { duration: 60 }),
      withTiming(1.07, { duration: 110 }),
      withTiming(1, { duration: 110 }),
    );
  }, [beats, first, reduce, squash]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: squash.value }] }));
  return (
    <Animated.View entering={ZoomIn.duration(240)}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={meaningOf(id)}
        hitSlop={8}
        testID={`drum-${id}`}
      >
        <Wiggle active={wiggle}>
          <Animated.View style={[styles.drum, style]}>
            <ConceptPicture conceptId={id} size={size} color={lit ? colors.gold : colors.card} />
            <View style={styles.side}>
              <PaperArt facets={drumFor(n)} size={size * 0.62} />
            </View>
          </Animated.View>
        </Wiggle>
        {hand && <TappingHand style={styles.hand} />}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: {
    position: "absolute",
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: space.md,
  },
  drums: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    bottom: space.md,
    flexDirection: "row",
    justifyContent: "space-evenly",
  },
  drum: { alignItems: "center", transformOrigin: "bottom" },
  side: { marginTop: -4, zIndex: -1 },
  hand: { right: 0, bottom: 20 },
});
