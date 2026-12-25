import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, space } from "@kids-lang/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { GameFrame } from "./GameFrame";
import { SEA_FACETS, boatFor } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const BOAT = 116;
const DOCKED = 40;
const SAIL_MS = 850;
const BACK_MS = 600;
/** Where the islands sit, from the top of the scene. */
const ISLANDS_TOP = 0.16;
/** Boats that have landed on each island stay in this row. */
const DOCK_HEIGHT = 44;
/** Let go anywhere above here, and the boat sails to the nearest island. */
const LAUNCH = 40;

/** Hear a word, and send the boat to its island: drag it there, or just tap the island. */
export function Boats(props: GameProps) {
  const play = useWordGame(props, ["splash"]);
  const { game, round, busy, later } = play;
  const [docked, setDocked] = useState<ReadonlyArray<{ island: ConceptId; boat: number }>>([]);
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const bob = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    const sway = { duration: 1100, easing: Easing.inOut(Easing.quad) };
    bob.value = withRepeat(withSequence(withTiming(1, sway), withTiming(-1, sway)), -1, true);
  }, [bob, reduce]);

  const count = round?.choices.length ?? 3;
  const slot = scene.width / count;
  const picture = Math.min(106, slot - 16);
  const home = scene.height - space.lg - BOAT / 2;

  const sendTo = (island: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, island);
    const dock = scene.height * ISLANDS_TOP + picture + DOCK_HEIGHT;
    const sail = { duration: reduce ? 0 : SAIL_MS, easing: Easing.inOut(Easing.quad) };
    const back = { duration: reduce ? 0 : BACK_MS, easing: Easing.inOut(Easing.quad) };
    const to = [
      [x, (round.choices.indexOf(island) + 0.5) * slot - scene.width / 2, 0],
      [y, dock - home, 0],
      [scale, DOCKED / BOAT, 1],
    ] as const;
    audio.effect("splash");
    for (const [value, there, start] of to) {
      value.value = correct
        ? withTiming(there, sail)
        : // Not this island: the boat bumps the shore and floats home.
          withSequence(withTiming(there, sail), withDelay(120, withTiming(start, back)));
    }
    if (!correct) {
      later(SAIL_MS + BACK_MS + 150, () => {
        busy.current = false;
        play.commit(next);
      });
      return;
    }
    const newSea = next.rounds[next.index]?.choices !== round.choices;
    later(SAIL_MS, () => {
      audio.effect("right");
      setDocked((was) => [...was, { island, boat: game.index }]);
      // The next boat comes in from the side.
      scale.value = 1;
      y.value = 0;
      x.value = -scene.width;
    });
    later(SAIL_MS + 700, () => void play.sayWord());
    later(SAIL_MS + (newSea ? 2300 : 1700), () => {
      play.commit(next);
      busy.current = false;
      if (next.index === next.rounds.length) return play.celebrate();
      if (newSea) setDocked([]);
      x.value = withTiming(0, back);
    });
  };

  const pan = usePanGesture({
    enabled: play.playing && Boolean(round),
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      if (busy.current) return;
      x.value = e.translationX;
      y.value = e.translationY;
    },
    onDeactivate: (e) => {
      if (busy.current || !round) return;
      if (e.translationY < -LAUNCH) {
        const at = Math.floor((scene.width / 2 + e.translationX) / slot);
        sendTo(round.choices[Math.min(count - 1, Math.max(0, at))]!);
      } else {
        x.value = withTiming(0);
        y.value = withTiming(0);
      }
    },
  });
  const boat = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value + bob.value * 4 },
      { rotate: `${bob.value * 4}deg` },
      { scale: scale.value },
    ],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        {SEA_FACETS.map(({ points, fill }) => (
          <Polygon key={points} points={points} fill={fill} stroke={fill} strokeWidth={0.3} />
        ))}
      </Svg>
      {play.playing && round && (
        <>
          <View style={[styles.islands, { top: scene.height * ISLANDS_TOP }]}>
            {round.choices.map((id) => (
              <Animated.View
                key={`${round.choices.join()}-${id}`}
                entering={ZoomIn.duration(260)}
                style={styles.slot}
              >
                <Pressable
                  onPress={() => sendTo(id)}
                  accessibilityRole="button"
                  accessibilityLabel={meaningOf(id)}
                  hitSlop={8}
                  style={styles.island}
                  testID={`island-${id}`}
                >
                  <Wiggle active={game.misses > 0 && id === round.answer}>
                    <ConceptPicture conceptId={id} size={picture} />
                  </Wiggle>
                  <Svg
                    width={picture + 14}
                    height={DOCK_HEIGHT}
                    viewBox="0 0 120 44"
                    style={styles.sand}
                  >
                    <Polygon points="10,0 110,0 120,18 60,18 0,18" fill="#F7DFA6" />
                    <Polygon points="0,18 60,18 36,36 14,32" fill="#E9C67E" />
                    <Polygon points="60,18 120,18 102,33 36,36" fill="#D9AF62" />
                  </Svg>
                  <View style={styles.dock}>
                    {docked
                      .filter((d) => d.island === id)
                      .map((d) => (
                        <PaperArt key={d.boat} facets={boatFor(d.boat)} size={DOCKED} />
                      ))}
                  </View>
                  {play.help && id === round.answer && <TappingHand style={styles.hand} />}
                </Pressable>
              </Animated.View>
            ))}
          </View>
          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.boat, boat]} testID="boat">
              <PaperArt facets={boatFor(game.index)} size={BOAT} />
            </Animated.View>
          </GestureDetector>
        </>
      )}
      {!play.playing && (
        <View style={styles.cloud} pointerEvents="none">
          <PaperArt facets={SCENERY.cloud} size={110} />
        </View>
      )}
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  islands: { position: "absolute", left: 0, right: 0, flexDirection: "row" },
  slot: { flex: 1, alignItems: "center" },
  island: { alignItems: "center" },
  sand: { marginTop: -10, zIndex: -1 },
  dock: { flexDirection: "row", height: DOCKED, marginTop: -14 },
  hand: { right: 0, top: "52%" },
  boat: {
    position: "absolute",
    bottom: space.lg,
    left: "50%",
    marginLeft: -BOAT / 2,
    width: BOAT,
    height: BOAT,
  },
  cloud: { position: "absolute", top: "14%", right: "10%" },
});
