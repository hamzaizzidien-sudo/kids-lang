import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, space } from "@kids-lang/ui";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ZoomIn,
  cancelAnimation,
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
import { Tally } from "./Tally";
import { CAN, GARDEN_FACETS, POT, flowerFor } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const CAN_SIZE = 92;
/** How long to hold before the flower opens. */
const GROW_MS = 1200;
/** Even a quick tap waters it a little, so tapping gets there too. */
const SIP = 0.5;

/** Hear a word, then press and hold the pot with that picture until its flower unfolds. */
export function Garden(props: GameProps) {
  const play = useWordGame(props, ["water", "bounce"]);
  const { game, round, busy } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [pouring, setPouring] = useState(false);
  const [bloomed, setBloomed] = useState<ConceptId>();
  const reduce = useReducedMotion();
  const canX = useSharedValue(0);

  const count = round?.choices.length ?? 3;
  const slot = scene.width / count;
  const size = Math.min(128, slot - 12, scene.height * 0.32);
  const flower = Math.min(96, slot - 16, scene.height * 0.24);
  const ready = play.playing && Boolean(round) && scene.width > 0;
  /** The can's spout is at its left. */
  const over = (i: number) => (i + 0.5) * slot - scene.width / 2 + CAN_SIZE * 0.34;

  const water = (i: number) => {
    play.hush();
    audio.effect("water");
    setPouring(true);
    canX.value = withTiming(over(i), { duration: reduce ? 0 : 180 });
  };

  const grown = (id: ConceptId) => {
    if (busy.current) return;
    busy.current = true;
    setPouring(false);
    const { correct, next } = playRound(game, id);
    if (!correct) {
      // Only a leaf: it folds back into its pot.
      audio.effect("bounce");
      return void play.goOn(700, next);
    }
    audio.effect("right");
    setBloomed(id);
    play.goOn(1600, next, () => {
      setBloomed(undefined);
      canX.value = withTiming(0);
    });
  };

  const can = useAnimatedStyle(() => ({ transform: [{ translateX: canX.value }] }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={GARDEN_FACETS} />
      <View style={styles.sun} pointerEvents="none">
        <PaperArt facets={SCENERY.sun} size={92} />
      </View>
      <View style={styles.cloud} pointerEvents="none">
        <PaperArt facets={SCENERY.cloud} size={104} />
      </View>
      {ready && round && (
        <>
          <View style={styles.pots}>
            {round.choices.map((id, i) => (
              <Pot
                key={`${game.index}-${id}`}
                id={id}
                color={game.index + i}
                size={size}
                flower={flower}
                right={id === round.answer}
                bloomed={bloomed === id}
                misses={game.misses}
                hand={play.help && id === round.answer}
                can={() => !busy.current}
                onWater={() => water(i)}
                onStop={() => setPouring(false)}
                onGrown={() => grown(id)}
              />
            ))}
          </View>
          <Animated.View
            style={[
              styles.can,
              { bottom: space.md + size + flower + (scene.height > 420 ? 26 : 4) },
              can,
            ]}
            pointerEvents="none"
            testID="can"
          >
            <PaperArt facets={CAN} size={CAN_SIZE} />
            {pouring && <Drops height={flower * 0.7} still={reduce} />}
          </Animated.View>
        </>
      )}
      <Tally
        done={game.index + Number(Boolean(bloomed))}
        total={game.rounds.length}
        art={flowerFor}
      />
    </GameFrame>
  );
}

function Pot({
  id,
  color,
  size,
  flower,
  right,
  bloomed,
  misses,
  hand,
  can,
  onWater,
  onStop,
  onGrown,
}: {
  id: ConceptId;
  color: number;
  size: number;
  flower: number;
  right: boolean;
  bloomed: boolean;
  misses: number;
  hand: boolean;
  /** Whether it can be watered just now. */
  can: () => boolean;
  onWater: () => void;
  onStop: () => void;
  onGrown: () => void;
}) {
  const grow = useSharedValue(0);
  const amount = useRef(0);
  const since = useRef<number>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const open = () => {
    clearTimeout(timer.current);
    since.current = undefined;
    amount.current = 0;
    grow.value = right
      ? withTiming(1, { duration: 200 })
      : withSequence(withTiming(1, { duration: 200 }), withTiming(0, { duration: 400 }));
    onGrown();
  };
  const start = () => {
    if (!can()) return;
    onWater();
    since.current = Date.now();
    const left = (1 - amount.current) * GROW_MS;
    grow.value = withTiming(1, { duration: left, easing: Easing.linear });
    clearTimeout(timer.current);
    timer.current = setTimeout(open, left);
  };
  const stop = () => {
    if (since.current === undefined) return;
    clearTimeout(timer.current);
    amount.current += Math.max(SIP, (Date.now() - since.current) / GROW_MS);
    since.current = undefined;
    onStop();
    if (amount.current >= 1) return open();
    cancelAnimation(grow);
    grow.value = withTiming(amount.current, { duration: 160 });
  };

  const stem = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.min(1, grow.value * 1.6) }] }));
  // It opens fold by fold, near the end.
  const bloom = useAnimatedStyle(() => {
    const open = right ? Math.max(0, grow.value - 0.4) / 0.6 : 0;
    return { transform: [{ scale: open }, { rotate: `${(1 - open) * -90}deg` }] };
  });

  return (
    <Animated.View entering={ZoomIn.duration(260)} style={styles.slot}>
      <Pressable
        onPressIn={start}
        onPressOut={stop}
        // A screen reader only presses, and can't hold.
        onPress={() => since.current === undefined && !amount.current && can() && open()}
        accessibilityRole="button"
        accessibilityLabel={meaningOf(id)}
        style={{ alignItems: "center" }}
        testID={`pot-${id}`}
      >
        <View style={{ height: flower, width: flower, alignItems: "center" }}>
          <Animated.View style={[styles.stem, { height: flower * 0.72 }, stem]}>
            <Svg width={44} height="100%" viewBox="0 0 44 70" preserveAspectRatio="none">
              <Polygon points="19,0 25,0 26,70 18,70" fill="#4F8F33" />
              <Polygon points="19,52 0,28 6,54" fill="#6BAE4A" />
              <Polygon points="25,44 44,20 38,46" fill="#5C9E3D" />
            </Svg>
          </Animated.View>
          <Animated.View style={bloom}>
            <PaperArt facets={flowerFor(color)} size={flower * 0.72} />
          </Animated.View>
        </View>
        <Wiggle active={misses > 0 && right && !bloomed}>
          <PaperArt facets={POT} size={size} />
          <View style={styles.label}>
            <ConceptPicture conceptId={id} size={size * 0.62} />
          </View>
        </Wiggle>
        {hand && <TappingHand style={styles.hand} />}
      </Pressable>
    </Animated.View>
  );
}

function Drops({ height, still }: { height: number; still: boolean }) {
  const fall = useSharedValue(0);
  useEffect(() => {
    if (!still)
      fall.value = withRepeat(withTiming(1, { duration: 420, easing: Easing.linear }), -1);
  }, [fall, still]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - fall.value * 0.5,
    transform: [{ translateY: fall.value * height * 0.5 }],
  }));
  return (
    <Animated.View style={[styles.drops, style]}>
      <Svg width={36} height={height * 0.6} viewBox="0 0 36 40">
        {[
          [6, 0],
          [18, 10],
          [28, 2],
          [10, 24],
          [24, 28],
        ].map(([x, y]) => (
          <Polygon
            key={x}
            points={`${x!},${y!} ${x! + 4},${y! + 8} ${x!},${y! + 12} ${x! - 4},${y! + 8}`}
            fill="#5BAFCC"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sun: { position: "absolute", top: 44, right: 14 },
  cloud: { position: "absolute", top: "13%", left: 12, opacity: 0.9 },
  pots: { position: "absolute", left: 0, right: 0, bottom: space.md, flexDirection: "row" },
  slot: { flex: 1, alignItems: "center" },
  stem: { position: "absolute", bottom: 0, transformOrigin: "bottom" },
  label: { ...StyleSheet.absoluteFill, alignItems: "center", paddingTop: "24%" },
  hand: { right: -4, bottom: 4 },
  can: { position: "absolute", left: "50%", marginLeft: -CAN_SIZE / 2 },
  drops: { position: "absolute", left: -4, top: CAN_SIZE * 0.72 },
});
