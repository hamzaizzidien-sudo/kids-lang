import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors } from "@kids-lang/ui";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ConceptArt, ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { DEEP_FACETS, HOOK, fishFor } from "./art";
import { useClock } from "./useClock";
import { useWordGame, type GameProps } from "./useWordGame";

const HOOK_SIZE = 62;
const DROP_MS = 520;
const REEL_MS = 700;
/** From one side to the other. Slow enough for small hands to follow. */
const SWIM_MS = 6500;
/** Fish that have been caught hang in this row at the top. */
const CATCH = 34;
const SURFACE = 56;

/** Where a fish is, from 0 (left) to 1 (right), and which way it's facing. */
function swim(at: number, lane: number) {
  "worklet";
  const t = (at / SWIM_MS + lane * 0.7) % 2;
  return { x: t < 1 ? t : 2 - t, face: t < 1 ? 1 : -1 };
}

/** Hear a word, and lower the hook to the fish carrying that picture: drag it, or tap the fish. */
export function Pond(props: GameProps) {
  const play = useWordGame(props, ["splash", "bounce"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [caught, setCaught] = useState<readonly ConceptId[]>([]);
  const [hooked, setHooked] = useState<ConceptId>();
  const { clock, still } = useClock(play.playing && Boolean(round) && !hooked);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const reel = useSharedValue(0);

  const count = round?.choices.length ?? 3;
  const lane = (scene.height - SURFACE - 26) / count;
  const size = Math.min(150, lane + 14, scene.width * 0.4);
  const range = scene.width - size - 16;
  const home = { x: scene.width / 2, y: SURFACE + 6 };
  const middle = (i: number) => SURFACE + 10 + (i + 0.5) * lane;
  const fishAt = (i: number) => 8 + size / 2 + swim(clock.value, i).x * range;

  const hookTo = (to: { x: number; y: number }, ms: number) => {
    const move = { duration: still ? 0 : ms, easing: Easing.inOut(Easing.quad) };
    x.value = withTiming(to.x - home.x, move);
    y.value = withTiming(to.y - home.y, move);
  };

  const catchFish = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    audio.effect("splash");
    const i = round.choices.indexOf(id);
    const { correct, next } = playRound(game, id);
    // The fish waits for the hook.
    setHooked(id);
    // Down to its back, so the picture isn't covered.
    const bite = middle(i) - size * 0.26 - HOOK_SIZE;
    hookTo({ x: fishAt(i), y: bite }, DROP_MS);
    if (!correct) {
      later(DROP_MS, () => audio.effect("bounce"));
      later(DROP_MS + 350, () => hookTo(home, REEL_MS));
      return void play.goOn(DROP_MS + REEL_MS + 400, next, () => setHooked(undefined));
    }
    later(DROP_MS, () => {
      audio.effect("right");
      const up = { duration: still ? 0 : REEL_MS, easing: Easing.in(Easing.quad) };
      const far = middle(i) + size * 0.5;
      reel.value = withTiming(-far, up);
      y.value = withTiming(bite - far - home.y, up);
    });
    later(DROP_MS + REEL_MS, () => {
      setCaught((was) => [...was, id]);
      hookTo(home, 300);
    });
    play.goOn(DROP_MS + REEL_MS + 900, next, () => {
      setHooked(undefined);
      reel.value = 0;
    });
  };

  const pan = usePanGesture({
    enabled: play.playing && Boolean(round),
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      if (busy.current || !round) return;
      x.value = e.x - home.x;
      y.value = e.y - home.y;
      // The first fish it touches is the one it caught.
      const at = round.choices.findIndex(
        (_, i) => Math.abs(e.x - fishAt(i)) < size * 0.42 && Math.abs(e.y - middle(i)) < size * 0.3,
      );
      if (at >= 0) catchFish(round.choices[at]!);
    },
    onDeactivate: () => {
      if (!busy.current) hookTo(home, 300);
    },
  });
  const hook = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={DEEP_FACETS} />
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill}>
          {play.playing &&
            round &&
            scene.width > 0 &&
            round.choices.map((id, i) => (
              <Fish
                key={`${game.index}-${id}`}
                clock={clock}
                lane={i}
                range={range}
                reel={hooked === id ? reel : undefined}
                style={{ top: middle(i) - size / 2, width: size, height: size }}
              >
                {(facing) => (
                  <Pressable
                    onPress={() => catchFish(id)}
                    accessibilityRole="button"
                    accessibilityLabel={meaningOf(id)}
                    testID={`fish-${id}`}
                  >
                    <Wiggle active={game.misses > 0 && id === round.answer}>
                      <Animated.View style={facing}>
                        <PaperArt facets={fishFor(game.index + i)} size={size} />
                      </Animated.View>
                      <View style={styles.picture}>
                        <ConceptPicture conceptId={id} size={size * 0.5} />
                      </View>
                    </Wiggle>
                    {play.help && id === round.answer && <TappingHand style={styles.hand} />}
                  </Pressable>
                )}
              </Fish>
            ))}
          {play.playing && round && scene.width > 0 && (
            <Animated.View
              style={[styles.hook, { left: home.x - HOOK_SIZE / 2, top: home.y }, hook]}
              pointerEvents="none"
              testID="hook"
            >
              <View style={styles.line} />
              <PaperArt facets={HOOK} size={HOOK_SIZE} />
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      <View style={styles.row} pointerEvents="none">
        {caught.map((id, i) => (
          <Animated.View key={i} entering={ZoomIn.duration(260)} style={styles.caught}>
            <ConceptArt conceptId={id} size={CATCH - 6} />
          </Animated.View>
        ))}
      </View>
    </GameFrame>
  );
}

function Fish({
  clock,
  lane,
  range,
  reel,
  style,
  children,
}: {
  clock: SharedValue<number>;
  lane: number;
  range: number;
  /** How far it's been pulled up, once it's on the hook. */
  reel?: SharedValue<number>;
  style: { top: number; width: number; height: number };
  children: (facing: ReturnType<typeof useAnimatedStyle>) => ReactNode;
}) {
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: 8 + swim(clock.value, lane).x * range },
      { translateY: (reel ? reel.value : 0) + Math.sin(clock.value / 500 + lane) * 4 },
    ],
  }));
  // Only the fish turns round, never its picture.
  const facing = useAnimatedStyle(() => ({
    transform: [{ scaleX: swim(clock.value, lane).face }],
  }));
  return <Animated.View style={[styles.fish, style, place]}>{children(facing)}</Animated.View>;
}

const styles = StyleSheet.create({
  fish: { position: "absolute", left: 0 },
  picture: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  hand: { right: 0, bottom: -10 },
  hook: { position: "absolute", width: HOOK_SIZE },
  line: {
    position: "absolute",
    bottom: HOOK_SIZE,
    left: HOOK_SIZE * 0.5 - 1,
    width: 2,
    height: 900,
    backgroundColor: colors.ink,
  },
  row: {
    position: "absolute",
    top: 6,
    left: 8,
    right: 8,
    flexDirection: "row",
    justifyContent: "center",
    gap: 4,
  },
  caught: {
    width: CATCH,
    height: CATCH,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 8,
  },
});
