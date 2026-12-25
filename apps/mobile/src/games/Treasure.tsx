import { PaperCharacter } from "@kids-lang/characters";
import type { ConceptId } from "@kids-lang/content-schema";
import { castFor, playRound, type GameRound } from "@kids-lang/engine";
import { Wiggle, colors, space } from "@kids-lang/ui";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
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
import Svg, { Line } from "react-native-svg";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY, type SceneryName } from "../map/scenery";
import { Backdrop } from "./Backdrop";
import { GameFrame, type Size } from "./GameFrame";
import { MAP_FACETS, chestFacets } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const WALKER = 92;
const WALK_MS = 850;
const UNFOLD_MS = 420;
/** Where the places are, as shares of the map. They move about, so every fork looks different. */
const FORKS: Record<number, Array<Array<[x: number, y: number]>>> = {
  2: [
    [
      [0.25, 0.42],
      [0.75, 0.36],
    ],
    [
      [0.27, 0.36],
      [0.73, 0.44],
    ],
  ],
  3: [
    [
      [0.18, 0.46],
      [0.5, 0.32],
      [0.82, 0.46],
    ],
    [
      [0.18, 0.36],
      [0.5, 0.36],
      [0.82, 0.48],
    ],
    [
      [0.18, 0.5],
      [0.5, 0.34],
      [0.82, 0.36],
    ],
  ],
};
const LANDMARKS: SceneryName[] = ["tree", "mountain", "mushrooms", "tulips", "boat", "mountain"];

/** Hear a word and go to that place. Each fold of the map leads to the next, then the treasure. */
export function Treasure(props: GameProps) {
  const play = useWordGame(props, ["steps", "unfold"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const walk = useSharedValue(0);

  const walker = castFor(["explorer", "calm", "cheerleader"], Object.keys(props.start.words));
  const forks = FORKS[round?.choices.length ?? 3] ?? FORKS[3]!;
  const fork = forks[game.index % forks.length]!;
  /** Whether the treasure fits above the friend who cheers, or has to go beside them. */
  const roomy = scene.height > 520;
  const start = { x: scene.width / 2, y: scene.height - WALKER * 0.62 };

  const goTo = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, id);
    const [px, py] = fork[round.choices.indexOf(id)]!;
    // A wrong turning is noticed halfway.
    const far = correct ? 0.82 : 0.45;
    const step = { duration: reduce ? 0 : WALK_MS, easing: Easing.inOut(Easing.quad) };
    const dx = (px * scene.width - start.x) * far;
    const dy = (py * scene.height - start.y) * far;
    audio.effect("steps");
    if (!reduce) {
      const tip = { duration: WALK_MS / 6 };
      walk.value = withSequence(...[1, -1, 1, -1, 1, 0].map((lean) => withTiming(lean, tip)));
    }
    if (!correct) {
      x.value = withSequence(withTiming(dx, step), withDelay(150, withTiming(0, step)));
      y.value = withSequence(withTiming(dy, step), withDelay(150, withTiming(0, step)));
      later(WALK_MS * 2 + 300, () => {
        busy.current = false;
        play.commit(next);
      });
      return;
    }
    x.value = withTiming(dx, step);
    y.value = withTiming(dy, step);
    later(WALK_MS, () => audio.effect("right"));
    later(WALK_MS + 1200, () => {
      const back = { duration: reduce ? 0 : UNFOLD_MS };
      x.value = withTiming(0, back);
      y.value = withTiming(0, back);
      busy.current = false;
      play.commit(next);
      if (next.index === next.rounds.length) play.celebrate();
      else audio.effect("unfold");
    });
  };

  const walking = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value - Math.abs(walk.value) * 5 },
      { rotate: `${walk.value * 5}deg` },
    ],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={MAP_FACETS} />
      {play.playing && round && scene.width > 0 && (
        <Fold key={game.index}>
          <Paths fork={fork} scene={scene} from={start} />
          <View style={styles.landmark} pointerEvents="none">
            <PaperArt facets={SCENERY[LANDMARKS[game.index % LANDMARKS.length]!]} size={76} />
          </View>
          {round.choices.map((id, i) => (
            <PlaceOnMap
              key={id}
              id={id}
              at={fork[i]!}
              scene={scene}
              round={round}
              missed={game.misses > 0}
              help={play.help}
              onPress={() => goTo(id)}
            />
          ))}
        </Fold>
      )}
      <View style={styles.trail} pointerEvents="none">
        {game.rounds.map((_, i) => (
          <View key={i} style={[styles.mark, i < game.index && styles.been]} />
        ))}
        <PaperArt facets={chestFacets(!round)} size={44} />
      </View>
      {play.playing && round && (
        <Animated.View
          style={[
            styles.walker,
            { left: start.x - WALKER / 2, top: start.y - WALKER / 2 },
            walking,
          ]}
          pointerEvents="none"
        >
          <PaperCharacter character={walker} mood="wave" size={WALKER * 0.82} interactive={false} />
        </Animated.View>
      )}
      {!round && (
        <Animated.View
          entering={ZoomIn.springify()}
          style={roomy ? styles.found : styles.beside}
          testID="treasure"
        >
          <PaperArt facets={chestFacets(true)} size={roomy ? 150 : 88} />
        </Animated.View>
      )}
    </GameFrame>
  );
}

/** The next part of the map opens out from its crease. */
function Fold({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const open = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    open.value = withTiming(1, { duration: UNFOLD_MS, easing: Easing.out(Easing.quad) });
  }, [open]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: open.value }] }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.fold, style]} pointerEvents="box-none">
      {children}
    </Animated.View>
  );
}

function Paths({
  fork,
  scene,
  from,
}: {
  fork: Array<[number, number]>;
  scene: Size;
  from: { x: number; y: number };
}) {
  return (
    <Svg {...scene} style={StyleSheet.absoluteFill} pointerEvents="none">
      {fork.map(([x, y]) => (
        <Line
          key={x}
          x1={from.x}
          y1={from.y}
          x2={x * scene.width}
          y2={y * scene.height}
          stroke="#B4794B"
          strokeWidth={6}
          strokeDasharray="12 10"
        />
      ))}
    </Svg>
  );
}

function PlaceOnMap({
  id,
  at: [x, y],
  scene,
  round,
  missed,
  help,
  onPress,
}: {
  id: ConceptId;
  at: [number, number];
  scene: Size;
  round: GameRound;
  missed: boolean;
  help: boolean;
  onPress: () => void;
}) {
  const size = Math.min(104, scene.width * 0.28);
  return (
    <View
      style={[styles.place, { left: x * scene.width - size / 2, top: y * scene.height - size / 2 }]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={meaningOf(id)}
        hitSlop={8}
        testID={`place-${id}`}
      >
        <Wiggle active={missed && id === round.answer}>
          <ConceptPicture conceptId={id} size={size} />
        </Wiggle>
        {help && id === round.answer && <TappingHand style={styles.hand} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fold: { transformOrigin: "bottom" },
  landmark: { position: "absolute", right: 10, bottom: 10, opacity: 0.85 },
  place: { position: "absolute" },
  hand: { right: 0, bottom: -26 },
  trail: {
    position: "absolute",
    top: space.sm,
    left: space.md,
    right: space.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  mark: {
    width: 16,
    height: 16,
    borderWidth: 2,
    borderColor: colors.ink,
    transform: [{ rotate: "45deg" }],
  },
  been: { backgroundColor: colors.coral },
  walker: { position: "absolute", width: WALKER, height: WALKER, alignItems: "center" },
  found: { position: "absolute", top: "14%", alignSelf: "center" },
  beside: { position: "absolute", top: "40%", left: 8 },
});
