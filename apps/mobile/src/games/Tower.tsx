import { PaperCharacter } from "@kids-lang/characters";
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
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { ConceptArt, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { LivingArt } from "../content/LivingArt";
import { audio } from "../lib/audio";
import { STAR } from "../rewards/art";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { MOON, NIGHT_FACETS, boxFor } from "./art";
import { friendsFor } from "./friends";
import { useWordGame, type GameProps } from "./useWordGame";

const BRICK = 62;
/** Boxes overlap a little, because their tops are drawn at a slant. */
const STEP = BRICK * 0.82;
const DROP_MS = 420;
const FRIEND = 80;
/** Boxes that stay in view below the friend. */
const IN_VIEW = 2;
/** Dragged up this far, a box goes on the tower. */
const LIFT = 36;
const STARS = [
  [0.1, 0.12, 26],
  [0.28, 0.3, 16],
  [0.86, 0.5, 22],
  [0.14, 0.56, 18],
] as const;

/** Hear a word, and stack the box with that picture. A friend rides the tower up to the moon. */
export function Tower(props: GameProps) {
  const play = useWordGame(props, ["stack"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [stack, setStack] = useState<readonly ConceptId[]>([]);
  const reduce = useReducedMotion();
  const camera = useSharedValue(0);
  const hop = useSharedValue(0);
  const sway = useSharedValue(0);

  // Not the one who cheers at the end.
  const rider = friendsFor(Object.keys(props.start.words)).at(-2) ?? "guide";
  const count = round?.choices.length ?? 3;
  const size = Math.min(112, (scene.width - space.sm * 2) / count - 10);
  const base = size + space.lg;
  const height = game.index / game.rounds.length;

  const place = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, id);
    if (!correct) {
      audio.effect("bounce");
      if (!reduce) {
        const lean = { duration: 130 };
        sway.value = withSequence(
          withTiming(3, lean),
          withTiming(-3, lean),
          withTiming(2, lean),
          withTiming(0, lean),
        );
      }
      later(800, () => {
        busy.current = false;
        play.commit(next);
      });
      return;
    }
    // The friend jumps, the box drops in underneath, and everything moves down to make room.
    setStack((was) => [...was, id]);
    const down = Math.max(0, stack.length + 1 - IN_VIEW) * STEP;
    const quick = { duration: reduce ? 0 : DROP_MS, easing: Easing.out(Easing.quad) };
    if (!reduce) {
      hop.value = withSequence(
        withTiming(-46, { duration: DROP_MS * 0.6, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: DROP_MS * 0.6, easing: Easing.in(Easing.quad) }),
      );
    }
    later(DROP_MS, () => {
      audio.effect("stack");
      audio.effect("right");
    });
    camera.value = withDelay(reduce ? 0 : DROP_MS + 100, withTiming(down, quick));
    later(DROP_MS + 1300, () => {
      busy.current = false;
      play.commit(next);
      if (next.index === next.rounds.length) play.celebrate();
    });
  };

  const tower = useAnimatedStyle(() => ({
    transform: [{ translateY: camera.value }, { rotate: `${sway.value}deg` }],
  }));
  const jumping = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={NIGHT_FACETS} />
      {STARS.map(([x, y, s]) => (
        <View
          key={x}
          pointerEvents="none"
          style={{ position: "absolute", left: x * scene.width, top: y * scene.height }}
        >
          <PaperArt facets={STAR} size={s} />
        </View>
      ))}
      {/* The moon comes closer with every box. */}
      <View
        pointerEvents="none"
        style={[styles.moon, { transform: [{ scale: 0.6 + height * 0.6 }] }]}
      >
        <PaperArt facets={MOON} size={104} />
      </View>
      {(play.playing || !round) && (
        <Animated.View
          style={[
            styles.tower,
            // At the end it's up by the moon, beside the friend who cheers.
            round
              ? { bottom: base }
              : { bottom: scene.height - FRIEND - IN_VIEW * STEP - space.lg, right: "56%" },
            tower,
          ]}
          pointerEvents="none"
        >
          {stack.map((id, i) => (
            <Brick key={i} id={id} n={i} />
          ))}
          <Animated.View style={[styles.rider, { bottom: stack.length * STEP }, jumping]}>
            <PaperCharacter
              character={rider}
              mood={round ? "wave" : "celebrating"}
              size={FRIEND * 0.8}
              interactive={false}
            />
          </Animated.View>
        </Animated.View>
      )}
      {play.playing && round && (
        <View style={styles.choices}>
          {round.choices.map((id, i) => (
            <Choice
              key={`${game.index}-${id}`}
              id={id}
              n={game.index + i}
              size={size}
              gone={stack.length > game.index && id === round.answer}
              wiggle={game.misses > 0 && id === round.answer}
              hand={play.help && id === round.answer}
              onPlace={() => place(id)}
            />
          ))}
        </View>
      )}
    </GameFrame>
  );
}

/** A box on the tower, dropping in from above. */
function Brick({ id, n }: { id: ConceptId; n: number }) {
  const reduce = useReducedMotion();
  const y = useSharedValue(reduce ? 0 : -190);
  useEffect(() => {
    y.value = withTiming(0, { duration: DROP_MS, easing: Easing.in(Easing.quad) });
  }, [y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const lean = [-4, 3, 0, -2, 4][n % 5]!;
  return (
    <Animated.View style={[styles.brick, { bottom: n * STEP, marginLeft: lean, zIndex: n }, style]}>
      <PaperArt facets={boxFor(n)} size={BRICK} />
      <View style={styles.front}>
        <ConceptArt conceptId={id} size={BRICK * 0.62} />
      </View>
    </Animated.View>
  );
}

function Choice({
  id,
  n,
  size,
  gone,
  wiggle,
  hand,
  onPlace,
}: {
  id: ConceptId;
  n: number;
  size: number;
  /** It's on the tower now. */
  gone: boolean;
  wiggle: boolean;
  hand: boolean;
  onPlace: () => void;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    },
    onDeactivate: (e) => {
      x.value = withTiming(0);
      y.value = withTiming(0);
      if (e.translationY < -LIFT) onPlace();
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  return (
    <Animated.View entering={ZoomIn.duration(240)} style={gone && styles.gone}>
      <GestureDetector gesture={pan}>
        <Animated.View style={style}>
          <Pressable
            onPress={onPlace}
            accessibilityRole="button"
            accessibilityLabel={meaningOf(id)}
            hitSlop={6}
            testID={`box-${id}`}
          >
            <Wiggle active={wiggle}>
              <PaperArt facets={boxFor(n)} size={size} />
              <View style={styles.front}>
                <View style={styles.label}>
                  <LivingArt conceptId={id} size={size * 0.68} />
                </View>
              </View>
            </Wiggle>
          </Pressable>
        </Animated.View>
      </GestureDetector>
      {hand && <TappingHand style={styles.hand} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  moon: { position: "absolute", top: 14, right: 18 },
  tower: { position: "absolute", left: 0, right: 0, height: 1, transformOrigin: "bottom" },
  brick: { position: "absolute", alignSelf: "center", width: BRICK, height: BRICK },
  // The front face of the box, which is off-centre.
  front: {
    position: "absolute",
    left: "2%",
    top: "16%",
    width: "82%",
    height: "82%",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { backgroundColor: "#FFFDF8", borderRadius: 6 },
  rider: { position: "absolute", alignSelf: "center" },
  choices: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    bottom: space.sm,
    flexDirection: "row",
    justifyContent: "space-evenly",
  },
  gone: { opacity: 0 },
  hand: { right: 0, bottom: -4 },
});
