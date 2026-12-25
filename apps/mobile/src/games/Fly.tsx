import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors } from "@kids-lang/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { HILLS, flyerFor } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const BIRD = 88;
/** Where the bird flies, and where the wall waits for the first tap, across the scene. */
const BIRD_X = 0.2;
const WAIT_X = 0.7;
const ENTER_MS = 700;
/** Slow enough to flap up and have a think. */
const APPROACH_MS = 3800;
/** Once the child has pointed at a window, there's nothing to wait for. */
const STRAIGHT_MS = 900;
const FLAP_MS = 230;
/** From the top window all the way down. */
const FALL_MS = 2600;

/**
 * Hear a word, and flap up to the window with that picture. Tapping anywhere flaps; tapping a
 * window flies straight there, for hands that find flapping hard. The wall waits for the first tap,
 * and after a wrong window the same wall comes round again.
 */
export function Fly(props: GameProps) {
  const play = useWordGame(props, ["whoosh", "flap", "bounce"]);
  const { game, round, playing, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  /** The window that's just been flown through. */
  const [through, setThrough] = useState<ConceptId>();
  const reduce = useReducedMotion();
  const wall = useSharedValue(9999);
  const y = useSharedValue(0);
  const nudge = useSharedValue(0);
  const bob = useSharedValue(0);
  const drift = useSharedValue(0);
  /** Goes up whenever the wall sets off afresh, so an old timer does nothing. */
  const approach = useRef(0);
  const moving = useRef(false);
  /** Already flying straight to a window. */
  const straight = useRef(false);
  /** The window the child pointed at. */
  const heading = useRef<number>(undefined);

  const count = round?.choices.length ?? 2;
  const lane = scene.height / count;
  const middle = (i: number) => (i + 0.5) * lane;
  const lowest = middle(count - 1);
  const size = Math.min(116, lane - 34, scene.width * 0.3);
  const birdX = scene.width * BIRD_X;
  const waitX = scene.width * WAIT_X;
  const ready = playing && Boolean(round) && scene.height > 0;

  useEffect(() => {
    if (reduce) return;
    const sway = { duration: 600, easing: Easing.inOut(Easing.quad) };
    bob.value = withRepeat(withSequence(withTiming(1, sway), withTiming(-1, sway)), -1, true);
    drift.value = withRepeat(withTiming(1, { duration: 14_000, easing: Easing.linear }), -1);
  }, [bob, drift, reduce]);

  // A wall for each word.
  useEffect(() => {
    if (!ready) return;
    wall.value = scene.width + 120;
    wall.value = withTiming(waitX, { duration: reduce ? 0 : ENTER_MS });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, game.index]);
  // The bird starts low, so there's a reason to flap.
  useEffect(() => {
    if (ready) y.value = lowest;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, scene.height]);

  const setOff = (ms: number) => {
    const mine = ++approach.current;
    moving.current = true;
    wall.value = withTiming(birdX, { duration: reduce ? 0 : ms, easing: Easing.linear });
    later(ms, () => mine === approach.current && arrive());
  };

  const flap = () => {
    if (busy.current || !round) return;
    audio.effect("flap");
    heading.current = undefined;
    const up = Math.max(middle(0), y.value - lane * 0.55);
    const fall = Math.max(200, ((lowest - up) / Math.max(1, lowest - middle(0))) * FALL_MS);
    y.value = withSequence(
      withTiming(up, { duration: FLAP_MS, easing: Easing.out(Easing.quad) }),
      withTiming(lowest, { duration: fall, easing: Easing.in(Easing.quad) }),
    );
    if (!moving.current) setOff(APPROACH_MS);
  };

  const steer = (i: number) => {
    if (busy.current || !round) return;
    audio.effect("whoosh");
    heading.current = i;
    y.value = withTiming(middle(i), { duration: reduce ? 0 : 420 });
    // Changing windows doesn't start the flight again, so fast tapping still gets there.
    if (!straight.current) setOff(STRAIGHT_MS);
    straight.current = true;
  };

  const arrive = () => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const at = heading.current ?? Math.max(0, Math.min(count - 1, Math.floor(y.value / lane)));
    const id = round.choices[at]!;
    const { correct, next } = playRound(game, id);
    heading.current = undefined;
    moving.current = false;
    straight.current = false;
    if (correct) {
      audio.effect("right");
      setThrough(id);
      y.value = withTiming(middle(at), { duration: 160 });
      wall.value = withTiming(-140, { duration: reduce ? 0 : 900, easing: Easing.linear });
      later(1300, () => {
        setThrough(undefined);
        busy.current = false;
        y.value = withTiming(lowest, { duration: 700 });
        play.commit(next);
        if (next.index === next.rounds.length) play.celebrate();
      });
      return;
    }
    // A soft bump, a flutter, and the wall goes back to wait.
    audio.effect("bounce");
    if (!reduce) nudge.value = withSequence(withTiming(-26, { duration: 120 }), withTiming(0));
    wall.value = withTiming(waitX, { duration: reduce ? 0 : 800 });
    later(950, () => {
      busy.current = false;
      y.value = withTiming(lowest, { duration: 700 });
      play.commit(next);
    });
  };

  const bird = useAnimatedStyle(() => ({
    transform: [
      { translateX: nudge.value },
      { translateY: y.value - BIRD / 2 + bob.value * 4 },
      { rotate: `${bob.value * 5}deg` },
    ],
  }));
  const gate = useAnimatedStyle(() => ({ transform: [{ translateX: wall.value - size / 2 }] }));
  const clouds = useAnimatedStyle(() => ({
    transform: [{ translateX: -drift.value * (scene.width + 130) }],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={HILLS} />
      <Animated.View style={[StyleSheet.absoluteFill, clouds]} pointerEvents="none">
        {[0.3, 1.06].map((at, i) => (
          <View key={at} style={[styles.cloud, { left: at * scene.width, top: 20 + i * 90 }]}>
            <PaperArt facets={SCENERY.cloud} size={90 + i * 20} />
          </View>
        ))}
      </Animated.View>
      {ready && (
        <Pressable
          onPress={flap}
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Flap"
          testID="sky"
        />
      )}
      {ready && round && (
        <Animated.View
          style={[styles.gate, { width: size, height: scene.height }, gate]}
          pointerEvents="box-none"
        >
          <Wall width={size} height={scene.height} />
          {round.choices.map((id, i) => (
            <View key={id} style={[styles.window, { top: middle(i) - size / 2 }]}>
              <Pressable
                onPress={() => steer(i)}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(id)}
                hitSlop={8}
                testID={`gap-${id}`}
              >
                <Wiggle active={game.misses > 0 && id === round.answer}>
                  <ConceptPicture
                    conceptId={id}
                    size={size}
                    color={through === id ? colors.gold : colors.card}
                  />
                </Wiggle>
                {play.help && id === round.answer && <TappingHand style={styles.hand} />}
              </Pressable>
            </View>
          ))}
        </Animated.View>
      )}
      {(ready || !round) && (
        <Animated.View
          style={[styles.bird, { left: birdX - BIRD / 2 }, bird]}
          pointerEvents="none"
          testID="bird"
        >
          <PaperArt facets={flyerFor(Object.keys(props.start.words))} size={BIRD} />
        </Animated.View>
      )}
    </GameFrame>
  );
}

/** A folded-paper wall behind the windows. */
function Wall({ width, height }: { width: number; height: number }) {
  return (
    <View style={[styles.wall, { left: width * 0.2 }]} pointerEvents="none">
      <Svg width={width * 0.6} height={height} viewBox="0 0 60 100" preserveAspectRatio="none">
        {[0, 1, 2, 3, 4].map((i) => (
          <Polygon
            key={i}
            points={`0,${i * 20} 30,${i * 20 + 6} 30,${i * 20 + 26} 0,${i * 20 + 20}`}
            fill={i % 2 ? "#5FB5AD" : "#74C4BC"}
          />
        ))}
        {[-1, 0, 1, 2, 3, 4].map((i) => (
          <Polygon
            key={i}
            points={`60,${i * 20} 30,${i * 20 + 6} 30,${i * 20 + 26} 60,${i * 20 + 20}`}
            fill={i % 2 ? "#2F8A82" : "#3C9C94"}
          />
        ))}
        <Polygon points="0,0 30,0 30,6" fill="#74C4BC" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  cloud: { position: "absolute", opacity: 0.85 },
  gate: { position: "absolute", left: 0, top: 0 },
  wall: { position: "absolute", top: 0 },
  window: { position: "absolute", left: 0 },
  bird: { position: "absolute", top: 0, width: BIRD, height: BIRD },
  hand: { right: 0, bottom: -22 },
});
