import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors } from "@kids-lang/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { STAR } from "../rewards/art";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { Tally } from "./Tally";
import { FOREST_FACETS, GLOW, LANTERN } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const LAMP = 74;
const MOVE_MS = 380;
/** Hiding places in the forest, as shares of the scene. */
const SPOTS = [
  [0.19, 0.26],
  [0.5, 0.22],
  [0.81, 0.28],
  [0.2, 0.6],
  [0.52, 0.55],
  [0.8, 0.62],
] as const;
/** Which places are used, round by round. They're never neighbours. */
const PLACES = [
  [0, 4, 2],
  [3, 1, 5],
  [1, 3, 2],
  [5, 0, 4],
] as const;

/** Hear a word, and move the lantern around the dark forest to find that picture, then tap it. */
export function Lantern(props: GameProps) {
  const play = useWordGame(props, ["unfold", "bounce"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  /** The picture in the light. */
  const [lit, setLit] = useState<ConceptId>();
  const [found, setFound] = useState<ConceptId>();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  /** Goes up with each move, so an old one can't light anything. */
  const move = useRef(0);
  /** On its way after a tap. More taps wait, so it always arrives. */
  const going = useRef(false);

  const size = Math.min(92, scene.width * 0.26, scene.height * 0.25);
  const reach = size * 0.95;
  const home = { x: scene.width / 2, y: scene.height * 0.76 };
  const spotOf = (i: number) => {
    const [px, py] = SPOTS[PLACES[game.index % PLACES.length]![i]!]!;
    return { x: px * scene.width, y: py * scene.height + 14 };
  };
  const ready = play.playing && Boolean(round) && scene.width > 0;

  useEffect(() => {
    x.value = home.x;
    y.value = home.y;
    // Only when the scene is measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene.width, scene.height]);

  const nearest = (at: { x: number; y: number }) =>
    round?.choices.find((_, i) => {
      const spot = spotOf(i);
      return Math.hypot(at.x - spot.x, at.y - spot.y) < reach * 0.8;
    });

  const shine = (at: { x: number; y: number }, ms = MOVE_MS) => {
    if (busy.current || going.current || !round) return;
    going.current = true;
    const mine = ++move.current;
    const go = { duration: reduce ? 0 : ms, easing: Easing.out(Easing.quad) };
    x.value = withTiming(at.x, go);
    y.value = withTiming(at.y, go);
    later(ms, () => {
      going.current = false;
      if (mine === move.current) setLit(nearest(at));
    });
  };

  const pick = (id: ConceptId) => {
    if (busy.current || !round) return;
    // In the dark, the light comes first. Nothing is chosen before it's been seen.
    if (lit !== id) return shine(spotOf(round.choices.indexOf(id)));
    busy.current = true;
    move.current++;
    play.hush();
    const { correct, next } = playRound(game, id);
    if (!correct) {
      audio.effect("bounce");
      return void play.goOn(700, next);
    }
    audio.effect("right");
    setFound(id);
    play.goOn(1500, next, () => {
      setFound(undefined);
      setLit(undefined);
      const go = { duration: reduce ? 0 : 500 };
      x.value = withTiming(home.x, go);
      y.value = withTiming(home.y, go);
    });
  };

  const pan = usePanGesture({
    enabled: ready,
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      if (busy.current) return;
      // Held just below the light, so the finger doesn't cover what it finds.
      const at = { x: e.x, y: e.y - LAMP * 0.5 };
      move.current++;
      x.value = at.x;
      y.value = at.y;
      const now = nearest(at);
      if (now !== lit) {
        if (now) audio.effect("unfold");
        setLit(now);
      }
    },
  });
  const light = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={FOREST_FACETS} />
      {ready && round && (
        <GestureDetector gesture={pan}>
          <View style={StyleSheet.absoluteFill} testID="forest">
            <Pressable
              onPress={(e) => shine({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY })}
              style={StyleSheet.absoluteFill}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Animated.View style={[styles.light, light]} pointerEvents="none">
              <View style={[styles.glow, { left: -reach, top: -reach }]}>
                <PaperArt facets={GLOW} size={reach * 2} />
              </View>
            </Animated.View>
            {round.choices.map((id, i) => {
              const spot = spotOf(i);
              const hint = id === round.answer && (play.help || game.misses > 0);
              return (
                <Hidden
                  key={`${game.index}-${id}`}
                  spot={spot}
                  size={size}
                  reach={reach}
                  x={x}
                  y={y}
                  least={hint ? 0.55 : 0}
                >
                  <Pressable
                    onPress={() => pick(id)}
                    accessibilityRole="button"
                    accessibilityLabel={meaningOf(id)}
                    testID={`hidden-${id}`}
                  >
                    <Wiggle active={game.misses > 0 && id === round.answer}>
                      <ConceptPicture
                        conceptId={id}
                        size={size}
                        color={found === id ? colors.gold : colors.card}
                      />
                    </Wiggle>
                    {play.help && id === round.answer && <TappingHand style={styles.hand} />}
                  </Pressable>
                </Hidden>
              );
            })}
            <Animated.View style={[styles.light, light]} pointerEvents="none" testID="lantern">
              <View style={{ left: -LAMP / 2, top: size * 0.46 }}>
                <PaperArt facets={LANTERN} size={LAMP} />
              </View>
            </Animated.View>
          </View>
        </GestureDetector>
      )}
      <Tally
        done={game.index + Number(Boolean(found))}
        total={game.rounds.length}
        art={() => STAR}
      />
    </GameFrame>
  );
}

/** Something in the dark, which shows as the light comes near. */
function Hidden({
  spot,
  size,
  reach,
  x,
  y,
  least,
  children,
}: {
  spot: { x: number; y: number };
  size: number;
  reach: number;
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** How well it shows in the dark. */
  least: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const away = Math.hypot(x.value - spot.x, y.value - spot.y) / reach;
    return { opacity: Math.max(least, Math.min(1, 2.6 - away * 2)) };
  });
  return (
    <Animated.View
      style={[styles.hidden, { left: spot.x - size / 2, top: spot.y - size / 2 }, style]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hidden: { position: "absolute" },
  // A point: the light and the lantern are placed around it.
  light: { position: "absolute", left: 0, top: 0, width: 0, height: 0 },
  glow: { position: "absolute", opacity: 0.85 },
  hand: { right: 0, bottom: -18 },
});
