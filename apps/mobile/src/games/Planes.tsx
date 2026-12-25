import { PaperCharacter } from "@kids-lang/characters";
import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors, space } from "@kids-lang/ui";
import { useState } from "react";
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
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { HILLS, PLANE } from "./art";
import { friendsFor } from "./friends";
import { useWordGame, type GameProps } from "./useWordGame";

const PLANE_SIZE = 112;
const FLY_MS = 750;
const BACK_MS = 650;
const TOP = 12;
/** A throw needs to go up at least this far. */
const THROW = 30;

/** Each friend is thinking of something. Hear a word, and throw the plane to whoever wants it. */
export function Planes(props: GameProps) {
  const play = useWordGame(props, ["whoosh"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [happy, setHappy] = useState<number>();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const turn = useSharedValue(0);

  const friends = friendsFor(Object.keys(props.start.words));
  const count = round?.choices.length ?? 3;
  const slot = scene.width / count;
  const wish = Math.min(96, slot - 18);
  const friend = Math.min(104, scene.height * 0.27);
  const home = scene.height - space.md - PLANE_SIZE / 2;
  /** Where a friend's hands are. */
  const reach = TOP + wish + 16 + friend * 0.6;

  const throwTo = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    const at = round.choices.indexOf(id);
    const { correct, perfect, next } = playRound(game, id);
    const there = { duration: reduce ? 0 : FLY_MS, easing: Easing.out(Easing.quad) };
    const back = { duration: reduce ? 0 : BACK_MS, easing: Easing.inOut(Easing.quad) };
    const goes = [
      [x, (at + 0.5) * slot - scene.width / 2, 0],
      [y, reach - home, 0],
      [scale, 0.42, 1],
    ] as const;
    audio.effect("whoosh");
    for (const [value, to, start] of goes) {
      value.value = correct
        ? withTiming(to, there)
        : withSequence(withTiming(to, there), withDelay(120, withTiming(start, back)));
    }
    if (perfect && !reduce) {
      turn.value = 0;
      turn.value = withTiming(-360, { duration: FLY_MS });
    }
    if (!correct) {
      later(FLY_MS + BACK_MS + 150, () => {
        busy.current = false;
        play.commit(next);
      });
      return;
    }
    later(FLY_MS, () => {
      audio.effect("right");
      setHappy(at);
    });
    later(FLY_MS + 1300, () => {
      setHappy(undefined);
      // A new plane is folded and slides up from below.
      x.value = 0;
      scale.value = 1;
      y.value = 160;
      y.value = withTiming(0, back);
      busy.current = false;
      play.commit(next);
      if (next.index === next.rounds.length) play.celebrate();
    });
  };

  const pan = usePanGesture({
    enabled: play.playing && Boolean(round),
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      if (busy.current) return;
      x.value = e.translationX * 0.6;
      y.value = Math.max(-60, Math.min(20, e.translationY * 0.6));
    },
    onDeactivate: (e) => {
      if (busy.current || !round) return;
      if (e.translationY > -THROW) {
        x.value = withTiming(0);
        y.value = withTiming(0);
        return;
      }
      // Follow the throw's direction up to the friends, however short it was.
      const lands = scene.width / 2 + (e.translationX / -e.translationY) * (home - reach);
      throwTo(round.choices[Math.min(count - 1, Math.max(0, Math.floor(lands / slot)))]!);
    },
  });
  const plane = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      // The art points right, so tip its nose up.
      { rotate: `${turn.value - 50 + x.value * 0.12}deg` },
      { scale: scale.value },
    ],
  }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={HILLS} />
      <View style={styles.cloud} pointerEvents="none">
        <PaperArt facets={SCENERY.cloud} size={90} />
      </View>
      {play.playing && round && (
        <>
          <View style={styles.friends} pointerEvents="box-none">
            {round.choices.map((id, i) => (
              <Pressable
                key={friends[i % friends.length]}
                onPress={() => throwTo(id)}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(id)}
                style={styles.friend}
                testID={`friend-${id}`}
              >
                <Wiggle active={game.misses > 0 && id === round.answer}>
                  <Animated.View key={id} entering={ZoomIn.duration(260)} style={styles.wish}>
                    <ConceptPicture
                      conceptId={id}
                      size={wish}
                      color={happy === i ? colors.gold : colors.card}
                    />
                    <Svg width={22} height={12} viewBox="0 0 22 12">
                      <Polygon points="0,0 22,0 11,12" fill={colors.ink} />
                    </Svg>
                  </Animated.View>
                </Wiggle>
                <PaperCharacter
                  character={friends[i % friends.length]!}
                  mood={happy === i ? "celebrating" : "listening"}
                  size={friend * 0.86}
                  interactive={false}
                  appearDelaySec={i * 0.15}
                />
                {play.help && id === round.answer && <TappingHand style={styles.hand} />}
              </Pressable>
            ))}
          </View>
          <GestureDetector gesture={pan}>
            <Animated.View style={[styles.plane, plane]} testID="plane">
              <PaperArt facets={PLANE} size={PLANE_SIZE} />
            </Animated.View>
          </GestureDetector>
        </>
      )}
    </GameFrame>
  );
}

const styles = StyleSheet.create({
  cloud: { position: "absolute", top: "46%", left: "6%", opacity: 0.8 },
  friends: { position: "absolute", top: TOP, left: 0, right: 0, flexDirection: "row" },
  friend: { flex: 1, alignItems: "center" },
  wish: { alignItems: "center", marginBottom: 2 },
  hand: { right: 4, top: 54 },
  plane: {
    position: "absolute",
    bottom: space.md,
    left: "50%",
    marginLeft: -PLANE_SIZE / 2,
    width: PLANE_SIZE,
    height: PLANE_SIZE,
  },
});
