import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors } from "@kids-lang/ui";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { Tally } from "./Tally";
import { LILY, POND_FACETS, flowerFor, hopperFor } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const FROG = 96;
const JUMP_MS = 620;
/** Pulled at least this far, it jumps. */
const PULL = 22;
const FARTHEST = 54;
/** Where the lily pads float, as shares of the scene. */
const SPOTS: Record<number, Array<[x: number, y: number]>> = {
  2: [
    [0.25, 0.34],
    [0.75, 0.3],
  ],
  3: [
    [0.18, 0.42],
    [0.5, 0.26],
    [0.82, 0.42],
  ],
};

/** Hear a word, pull the paper frog back and let go. It springs on to the lily pad it's aimed at. */
export function Frogs(props: GameProps) {
  const play = useWordGame(props, ["bounce", "splash"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  /** The lily pad the frog is pointing at. */
  const [aim, setAim] = useState<number>();
  const [landed, setLanded] = useState<ConceptId>();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const turn = useSharedValue(0);
  const squash = useSharedValue(1);
  const hop = useSharedValue(1);

  const spots = SPOTS[round?.choices.length ?? 3] ?? SPOTS[3]!;
  const size = Math.min(92, scene.width * 0.25);
  const pad = size + 34;
  const home = { x: scene.width / 2, y: scene.height - FROG * 0.5 - 62 };
  const spotOf = (i: number) => ({
    x: spots[i]![0] * scene.width,
    y: Math.max(pad / 2 + 34, spots[i]![1] * scene.height),
  });
  /** Degrees from straight up. */
  const angleOf = (dx: number, dy: number) => (Math.atan2(dx, -dy) * 180) / Math.PI;
  const turnTo = (i: number) => angleOf(spotOf(i).x - home.x, spotOf(i).y - home.y);

  const jump = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    setAim(undefined);
    const at = round.choices.indexOf(id);
    const { correct, next } = playRound(game, id);
    const there = spotOf(at);
    const fly = { duration: reduce ? 0 : JUMP_MS, easing: Easing.inOut(Easing.quad) };
    audio.effect("bounce");
    turn.value = withTiming(turnTo(at), { duration: 120 });
    squash.value = withSpring(1);
    x.value = withTiming(there.x - home.x, fly);
    // Just in front of the picture, so it can still be seen.
    y.value = withTiming(there.y + size * 0.4 - home.y, fly);
    if (!reduce) {
      const half = { duration: JUMP_MS / 2 };
      hop.value = withSequence(withTiming(1.45, half), withTiming(1, half));
    }
    const goHome = () => {
      turn.value = withTiming(0);
      x.value = withTiming(0, fly);
      y.value = withTiming(0, fly);
    };
    if (!correct) {
      // The pad dips, and the frog swims back.
      later(JUMP_MS, () => {
        audio.effect("splash");
        goHome();
      });
      return void play.goOn(JUMP_MS * 2 + 200, next);
    }
    later(JUMP_MS, () => {
      audio.effect("right");
      setLanded(id);
    });
    play.goOn(JUMP_MS + 1300, next, () => {
      setLanded(undefined);
      goHome();
    });
  };

  /** Pulled back like a catapult, or simply pushed the way it should go. */
  const aimedAt = (dx: number, dy: number) => {
    if (!round || Math.abs(dy) < PULL) return undefined;
    const angle = dy > 0 ? angleOf(-dx, -dy) : angleOf(dx, dy);
    return round.choices
      .map((_, i) => ({ i, off: Math.abs(turnTo(i) - angle) }))
      .sort((a, b) => a.off - b.off)[0]!.i;
  };
  const pan = usePanGesture({
    enabled: play.playing && Boolean(round),
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      if (busy.current) return;
      const far = Math.min(1, FARTHEST / Math.max(1, Math.hypot(e.translationX, e.translationY)));
      x.value = e.translationX * far;
      y.value = e.translationY * far;
      squash.value = 1 - Math.min(0.3, Math.max(0, e.translationY) / 220);
      const at = aimedAt(e.translationX, e.translationY);
      setAim(at);
      turn.value = at === undefined ? 0 : turnTo(at);
    },
    onDeactivate: (e) => {
      if (busy.current || !round) return;
      const at = aimedAt(e.translationX, e.translationY);
      if (at !== undefined) return jump(round.choices[at]!);
      x.value = withTiming(0);
      y.value = withTiming(0);
      squash.value = withTiming(1);
    },
  });
  const frog = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: `${turn.value}deg` },
      { scale: hop.value },
      { scaleY: squash.value },
    ],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={POND_FACETS} />
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          {play.playing &&
            round?.choices.map((id, i) => {
              const spot = spotOf(i);
              const chosen = aim === i || landed === id;
              return (
                <Animated.View
                  key={`${game.index}-${id}`}
                  entering={ZoomIn.duration(260).delay(i * 80)}
                  style={[styles.pad, { left: spot.x - pad / 2, top: spot.y - pad / 2 }]}
                >
                  <Pressable
                    onPress={() => jump(id)}
                    accessibilityRole="button"
                    accessibilityLabel={meaningOf(id)}
                    testID={`lily-${id}`}
                  >
                    <Wiggle active={game.misses > 0 && id === round.answer}>
                      <PaperArt facets={LILY} size={pad} />
                      <View style={styles.picture}>
                        <ConceptPicture
                          conceptId={id}
                          size={size}
                          color={chosen ? colors.gold : colors.card}
                        />
                      </View>
                    </Wiggle>
                    {play.help && id === round.answer && <TappingHand style={styles.hand} />}
                  </Pressable>
                </Animated.View>
              );
            })}
          {play.playing && round && scene.width > 0 && (
            <Animated.View
              style={[styles.frog, { left: home.x - FROG / 2, top: home.y - FROG / 2 }, frog]}
              pointerEvents="none"
              testID="frog"
            >
              <PaperArt facets={hopperFor(Object.keys(props.start.words))} size={FROG} />
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      <Tally
        done={game.index + Number(Boolean(landed))}
        total={game.rounds.length}
        art={flowerFor}
      />
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  pad: { position: "absolute" },
  picture: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  hand: { right: 0, bottom: -14 },
  frog: { position: "absolute", width: FROG, height: FROG },
});
