import type { ConceptId } from "@kids-lang/content-schema";
import { playRound, type WordGame } from "@kids-lang/engine";
import { Wiggle, colors, space } from "@kids-lang/ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { GameFrame } from "./GameFrame";
import { useWordGame, type GameProps } from "./useWordGame";

/** Everyone peeks out for this long before the flaps close. */
const PEEK_MS = 1700;
const FOLD_MS = 380;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Everyone peeks out, the flaps fold shut, and a name is called. Who was hiding where? */
export function Peekaboo(props: GameProps) {
  /** Which flaps are open. */
  const [open, setOpen] = useState<readonly ConceptId[]>([]);
  const [found, setFound] = useState<readonly ConceptId[]>([]);
  const [scene, setScene] = useState({ width: 0, height: 0 });

  const peek = async ({ index, misses, rounds }: WordGame) => {
    // After a wrong flap, that one stays open, so there's one fewer to try.
    if (misses) return;
    audio.effect("flap");
    setOpen(rounds[index]!.choices);
    await wait(PEEK_MS);
    if (!alive.current) return;
    audio.effect("flap");
    setOpen([]);
    await wait(FOLD_MS);
    busy.current = false;
  };
  const play = useWordGame(props, ["flap"], peek);
  const { game, round, busy, alive, later } = play;

  const size = Math.min(112, (scene.width - 2 * space.md) / 3 - 14);
  const small = Math.min(48, (scene.width - 2 * space.md) / game.rounds.length - 6);

  const lift = async (id: ConceptId) => {
    if (busy.current || !round || open.includes(id)) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, id);
    audio.effect("flap");
    setOpen((was) => [...was, id]);
    if (!correct) {
      // "That's the dog!" The child still learns who was there.
      await wait(FOLD_MS);
      await play.sayWord(game.words[id]);
      if (!alive.current) return;
      busy.current = false;
      play.commit(next);
      return;
    }
    later(FOLD_MS, () => {
      audio.effect("right");
      setFound((was) => [...was, id]);
    });
    later(FOLD_MS + 650, () => void play.sayWord());
    later(FOLD_MS + 2100, () => {
      setOpen([]);
      // Still busy: the next peek decides when the flaps can be tapped again.
      play.commit(next);
      if (next.index === next.rounds.length) play.celebrate();
    });
  };

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Garden />
      <View style={styles.line}>
        <View style={styles.string} />
        {found.map((id, i) => (
          <Animated.View key={i} entering={ZoomIn.springify()} style={styles.pegged}>
            <View style={styles.peg} />
            <ConceptPicture conceptId={id} size={small} />
          </Animated.View>
        ))}
      </View>
      {play.playing && round && (
        <View style={styles.flaps} pointerEvents="box-none">
          {round.choices.map((id, i) => (
            <Wiggle key={`${game.index}-${id}`} active={game.misses > 0 && id === round.answer}>
              <Pressable
                onPress={() => void lift(id)}
                accessibilityRole="button"
                // Naming who's there would give it away.
                accessibilityLabel={open.includes(id) ? meaningOf(id) : `Flap ${i + 1}`}
                hitSlop={8}
                testID={`flap-${id}`}
              >
                <Hiding
                  conceptId={id}
                  size={size}
                  paper={PAPERS[i % PAPERS.length]!}
                  open={open.includes(id)}
                  jump={found.length > game.index && id === round.answer}
                />
                {play.help && id === round.answer && !open.includes(id) && (
                  <TappingHand style={styles.hand} />
                )}
              </Pressable>
            </Wiggle>
          ))}
        </View>
      )}
    </GameFrame>
  );
}

/** Light and shaded side of each door. */
const PAPERS: Array<[string, string]> = [
  [colors.teal, "#1E7A72"],
  ["#EE8A7A", "#D26455"],
  ["#A98BD6", "#8668B8"],
];

/** A picture behind two paper shutters that fold back past their hinges. */
function Hiding({
  conceptId,
  size,
  paper: [light, dark],
  open,
  jump,
}: {
  conceptId: ConceptId;
  size: number;
  paper: [string, string];
  open: boolean;
  jump: boolean;
}) {
  const reduce = useReducedMotion();
  // 1 is flat shut; below 0 the door has swung past its hinge.
  const fold = useSharedValue(1);
  const hop = useSharedValue(0);
  useEffect(() => {
    const to = open ? -0.16 : 1;
    fold.value = reduce
      ? to
      : withTiming(to, { duration: FOLD_MS, easing: Easing.inOut(Easing.quad) });
  }, [fold, open, reduce]);
  useEffect(() => {
    if (!jump || reduce) return;
    hop.value = withSequence(
      withTiming(-26, { duration: 180, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 200, easing: Easing.in(Easing.quad) }),
      withTiming(-12, { duration: 150, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 170, easing: Easing.in(Easing.quad) }),
    );
  }, [hop, jump, reduce]);
  const door = useAnimatedStyle(() => ({ transform: [{ scaleX: fold.value }] }));
  const picture = useAnimatedStyle(() => ({ transform: [{ translateY: hop.value }] }));
  const half = { width: size / 2 + 1, height: size };
  return (
    <View style={{ width: size + 5, height: size + 5 }}>
      <Animated.View style={picture}>
        <ConceptPicture
          conceptId={conceptId}
          size={size}
          color={jump ? colors.gold : colors.card}
        />
      </Animated.View>
      <Animated.View style={[styles.left, half, door]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 50 100" preserveAspectRatio="none">
          <Polygon points="1,1 49,1 49,99 1,99" fill={light} stroke={colors.ink} strokeWidth={2} />
          <Polygon points="1,1 49,50 1,99" fill={dark} />
          <Polygon points="38,50 44,44 49,50 44,56" fill={colors.gold} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.right, half, { left: size / 2 }, door]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 50 100" preserveAspectRatio="none">
          <Polygon points="1,1 49,1 49,99 1,99" fill={dark} stroke={colors.ink} strokeWidth={2} />
          <Polygon points="49,1 1,50 49,99" fill={light} />
          <Polygon points="1,50 6,44 12,50 6,56" fill={colors.gold} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Where the game is played: a paper house in a garden. */
function Garden() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Polygon points="0,0 100,0 100,70 0,70" fill="#CFE9F2" />
        <Polygon points="0,0 62,0 0,54" fill="#DDF0F6" />
        <Polygon points="0,64 26,48 58,66 100,46 100,100 0,100" fill="#A9D98B" />
        <Polygon points="26,48 58,66 30,100 0,100 0,64" fill="#B9E29E" />
        <Polygon points="100,46 100,100 72,100 58,66" fill="#8CCB76" />
        <Polygon points="4,37 96,37 96,72 4,72" fill="#FBEBD0" />
        <Polygon points="50,37 96,37 96,72 50,72" fill="#F0DCBC" />
        <Polygon points="-2,39 50,19 50,39" fill="#E66A5C" />
        <Polygon points="102,39 50,19 50,39" fill="#C24A43" />
      </Svg>
      <View style={styles.tree}>
        <PaperArt facets={SCENERY.tree} size={110} />
      </View>
      <View style={styles.tulips}>
        <PaperArt facets={SCENERY.tulips} size={66} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    position: "absolute",
    top: space.lg,
    left: space.md,
    right: space.md,
    flexDirection: "row",
    gap: 6,
    minHeight: 60,
  },
  string: {
    position: "absolute",
    left: -space.md,
    right: -space.md,
    top: 4,
    height: 2,
    backgroundColor: colors.ink,
  },
  pegged: { alignItems: "center" },
  peg: { width: 7, height: 13, backgroundColor: colors.gold, zIndex: 1, marginBottom: -4 },
  flaps: {
    position: "absolute",
    left: 0,
    right: 0,
    top: "44%",
    flexDirection: "row",
    justifyContent: "space-evenly",
  },
  left: { position: "absolute", top: 0, left: 0, transformOrigin: "left" },
  right: { position: "absolute", top: 0, transformOrigin: "right" },
  hand: { right: 0, bottom: -26 },
  tree: { position: "absolute", left: "4%", bottom: "6%" },
  tulips: { position: "absolute", right: "8%", bottom: "8%" },
});
