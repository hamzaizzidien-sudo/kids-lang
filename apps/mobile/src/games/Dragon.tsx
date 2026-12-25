import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors } from "@kids-lang/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ConceptArt, ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { DRAGON, FIELD_FACETS, tailPaper } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const HEAD = 100;
const LINK = 42;
const GO_MS = 480;
/** The treats sit in an arc, so the way to each is clear of the others. Shares of the scene. */
const SPOTS: Record<number, Array<[x: number, y: number]>> = {
  2: [
    [0.24, 0.3],
    [0.72, 0.2],
  ],
  3: [
    [0.18, 0.4],
    [0.47, 0.18],
    [0.81, 0.3],
  ],
};

/** Hear a word and lead the dragon to it. Everything it finds joins the parade behind it. */
export function Dragon(props: GameProps) {
  const play = useWordGame(props, ["gobble"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [tail, setTail] = useState<readonly ConceptId[]>([]);
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const wave = useSharedValue(0);

  const spots = SPOTS[round?.choices.length ?? 3] ?? SPOTS[3]!;
  const size = Math.min(104, scene.width * 0.28);
  // It waits at the right, so there's room for the whole parade behind it.
  const home = { x: scene.width - HEAD * 0.55, y: scene.height - HEAD * 0.55 };
  const spotOf = (i: number) => ({
    x: spots[i]![0] * scene.width,
    y: Math.max(size / 2 + 8, spots[i]![1] * scene.height),
  });

  useEffect(() => {
    if (reduce) return;
    const swing = { duration: 700, easing: Easing.inOut(Easing.quad) };
    wave.value = withRepeat(withSequence(withTiming(1, swing), withTiming(-1, swing)), -1, true);
  }, [reduce, wave]);

  const go = (to: { x: number; y: number }, ms = GO_MS) => {
    const move = { duration: reduce ? 0 : ms, easing: Easing.inOut(Easing.quad) };
    x.value = withTiming(to.x - home.x, move);
    y.value = withTiming(to.y - home.y, move);
  };

  const reach = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, id);
    go(spotOf(round.choices.indexOf(id)));
    if (!correct) {
      // It only has a sniff, and goes back.
      later(GO_MS + 150, () => {
        audio.effect("bounce");
        go(home);
      });
      later(GO_MS * 2 + 250, () => {
        busy.current = false;
        play.commit(next);
      });
      return;
    }
    later(GO_MS, () => {
      audio.effect("gobble");
      audio.effect("right");
      setTail((was) => [id, ...was]);
    });
    later(GO_MS + 500, () => go(home, 700));
    later(GO_MS + 1500, () => {
      busy.current = false;
      play.commit(next);
      if (next.index === next.rounds.length) play.celebrate();
    });
  };

  const pan = usePanGesture({
    enabled: play.playing && Boolean(round),
    runOnJS: true,
    minDistance: 8,
    onUpdate: (e) => {
      if (busy.current || !round) return;
      go({ x: e.x, y: e.y }, 120);
      // The first treat it touches is the one it chose.
      const touched = round.choices.findIndex((_, i) => {
        const spot = spotOf(i);
        return Math.hypot(e.x - spot.x, e.y - spot.y) < size * 0.55;
      });
      if (touched >= 0) reach(round.choices[touched]!);
    },
    onDeactivate: () => {
      if (!busy.current) go(home);
    },
  });
  const head = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + wave.value * 4 },
      { rotate: `${wave.value * 3}deg` },
    ],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={FIELD_FACETS} />
      <GestureDetector gesture={pan}>
        <View style={StyleSheet.absoluteFill} testID="field">
          {play.playing &&
            round?.choices.map((id, i) => {
              const spot = spotOf(i);
              const eaten = tail.length > game.index && id === round.answer;
              return (
                <Animated.View
                  key={`${game.index}-${id}`}
                  entering={ZoomIn.duration(260)}
                  style={[
                    styles.treat,
                    { left: spot.x - size / 2, top: spot.y - size / 2 },
                    eaten && styles.eaten,
                  ]}
                >
                  <Pressable
                    onPress={() => reach(id)}
                    accessibilityRole="button"
                    accessibilityLabel={meaningOf(id)}
                    hitSlop={8}
                    testID={`treat-${id}`}
                  >
                    <Wiggle active={game.misses > 0 && id === round.answer}>
                      <ConceptPicture conceptId={id} size={size} />
                    </Wiggle>
                    {play.help && id === round.answer && <TappingHand style={styles.hand} />}
                  </Pressable>
                </Animated.View>
              );
            })}
          {(play.playing || !round) && scene.width > 0 && (
            <View
              style={[
                styles.dragon,
                // Out of the way of the celebration at the end.
                { left: home.x, top: round ? home.y : scene.height * 0.3 },
              ]}
              pointerEvents="none"
            >
              {tail.length > 0 && (
                <Tail
                  items={tail}
                  i={0}
                  gap={Math.min(LINK - 4, (home.x - LINK / 2) / Math.max(1, tail.length))}
                  x={x}
                  y={y}
                  wave={wave}
                />
              )}
              <Animated.View style={[styles.head, head]} testID="dragon">
                <PaperArt facets={DRAGON} size={HEAD} />
              </Animated.View>
            </View>
          )}
        </View>
      </GestureDetector>
    </GameFrame>
  );
}

/** One piece of the tail, then the rest. Each follows the piece in front a moment later. */
function Tail({
  items,
  i,
  gap,
  x,
  y,
  wave,
}: {
  items: readonly ConceptId[];
  i: number;
  gap: number;
  x: SharedValue<number>;
  y: SharedValue<number>;
  wave: SharedValue<number>;
}) {
  const fx = useDerivedValue(() => withSpring(x.value, { damping: 20, stiffness: 240 }));
  const fy = useDerivedValue(() => withSpring(y.value, { damping: 20, stiffness: 240 }));
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: fx.value },
      { translateY: fy.value + Math.sin(i * 1.1 + wave.value * 1.5) * 7 },
    ],
  }));
  return (
    <>
      {i + 1 < items.length && <Tail items={items} i={i + 1} gap={gap} x={fx} y={fy} wave={wave} />}
      <Animated.View
        style={[
          styles.link,
          { left: -(i + 1) * gap - LINK / 2 - 4, backgroundColor: tailPaper(items.length - i) },
          style,
        ]}
      >
        <ConceptArt conceptId={items[i]!} size={LINK * 0.8} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  treat: { position: "absolute" },
  eaten: { opacity: 0 },
  hand: { right: 0, bottom: -26 },
  // A point: everything inside is placed around it.
  dragon: { position: "absolute", width: 0, height: 0 },
  head: { position: "absolute", left: -HEAD / 2, top: -HEAD / 2, width: HEAD, height: HEAD },
  link: {
    position: "absolute",
    top: -LINK / 2 + 12,
    width: LINK,
    height: LINK,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: 8,
  },
});
