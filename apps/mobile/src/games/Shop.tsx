import { PaperCharacter } from "@kids-lang/characters";
import type { ConceptId } from "@kids-lang/content-schema";
import { playRound, stillAsked } from "@kids-lang/engine";
import { Wiggle, colors, space } from "@kids-lang/ui";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptArt, ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { STAR } from "../rewards/art";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { Tally } from "./Tally";
import { BASKET, SHOP_FACETS } from "./art";
import { friendsFor } from "./friends";
import { useWordGame, type GameProps } from "./useWordGame";

const ITEM = 56;
/** Dragged down this far, it goes in the basket. */
const DROP = 40;

/** A friend wants one or two things. Hear them, and put them in the basket in any order. */
export function Shop(props: GameProps) {
  const play = useWordGame(props, ["stack", "bounce"]);
  const { game, round, busy } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  /** In the basket, including the thing that's just gone in. */
  const [basket, setBasket] = useState<readonly ConceptId[]>([]);
  const [happy, setHappy] = useState(false);

  // Whoever cheers at the end isn't also a customer.
  const friends = friendsFor(Object.keys(props.start.words)).filter((id) => id !== play.cheer);
  const customer = friends[game.index % friends.length] ?? "guide";
  const count = round?.choices.length ?? 3;
  const ready = play.playing && Boolean(round) && scene.width > 0;
  const size = Math.min(108, scene.width / count - 18, scene.height * 0.27);
  const shelf = 52 + scene.height * 0.04;
  const friend = Math.min(190, scene.height * 0.4);
  const basketSize = Math.min(156, scene.height * 0.34);
  const wanted = stillAsked(game)[0];

  const give = (id: ConceptId) => {
    if (busy.current || !round || basket.includes(id)) return;
    busy.current = true;
    play.hush();
    const { correct, next } = playRound(game, id);
    if (!correct) {
      audio.effect("bounce");
      return void play.goOn(700, next);
    }
    audio.effect("stack");
    setBasket((was) => [...was, id]);
    if (next.index === game.index) {
      // Something else is still to come.
      audio.effect("match");
      return void play.goOn(450, next);
    }
    audio.effect("right");
    setHappy(true);
    play.goOn(1900, next, () => {
      setHappy(false);
      setBasket([]);
    });
  };

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={SHOP_FACETS} />
      {ready && round && (
        <>
          <View style={[styles.shelf, { top: shelf }]}>
            {round.choices.map((id) => (
              <Thing
                key={`${game.index}-${id}`}
                id={id}
                size={size}
                gone={basket.includes(id)}
                wiggle={game.misses > 0 && id === wanted}
                hand={play.help && id === wanted}
                onGive={() => give(id)}
              />
            ))}
          </View>
          <View style={[styles.board, { top: shelf + size + 14 }]} pointerEvents="none">
            <Svg width="100%" height={16} viewBox="0 0 100 16" preserveAspectRatio="none">
              <Polygon points="0,0 100,0 97,16 3,16" fill="#A8714A" />
              <Polygon points="0,0 100,0 50,7" fill="#CB976C" />
            </Svg>
          </View>
          <View style={styles.counter} pointerEvents="none">
            <View key={game.index} style={{ width: friend * 0.86 }}>
              <PaperCharacter
                character={customer}
                mood={happy ? "celebrating" : "listening"}
                size={friend}
                interactive={false}
              />
            </View>
            <View>
              <View style={styles.inside}>
                {round.asks.map((_, i) => (
                  // An empty place for each thing on the list.
                  <View key={i} style={[styles.place, basket[i] !== undefined && styles.filled]}>
                    {basket[i] !== undefined && (
                      <Animated.View entering={ZoomIn.duration(240)}>
                        <ConceptArt conceptId={basket[i]!} size={ITEM - 8} />
                      </Animated.View>
                    )}
                  </View>
                ))}
              </View>
              <PaperArt facets={BASKET} size={basketSize} />
            </View>
          </View>
        </>
      )}
      <Tally done={game.index + Number(happy)} total={game.rounds.length} art={() => STAR} />
    </GameFrame>
  );
}

function Thing({
  id,
  size,
  gone,
  wiggle,
  hand,
  onGive,
}: {
  id: ConceptId;
  size: number;
  gone: boolean;
  wiggle: boolean;
  hand: boolean;
  onGive: () => void;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pan = usePanGesture({
    enabled: !gone,
    runOnJS: true,
    minDistance: 6,
    onUpdate: (e) => {
      x.value = e.translationX;
      y.value = e.translationY;
    },
    onDeactivate: (e) => {
      x.value = withTiming(0);
      y.value = withTiming(0);
      if (e.translationY > DROP) onGive();
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  return (
    <Animated.View entering={ZoomIn.duration(260)} style={gone && styles.gone}>
      <GestureDetector gesture={pan}>
        <Animated.View style={style}>
          <Pressable
            onPress={onGive}
            disabled={gone}
            accessibilityRole="button"
            accessibilityLabel={meaningOf(id)}
            hitSlop={6}
            testID={`shelf-${id}`}
          >
            <Wiggle active={wiggle}>
              <ConceptPicture conceptId={id} size={size} />
            </Wiggle>
          </Pressable>
        </Animated.View>
      </GestureDetector>
      {hand && <TappingHand style={styles.hand} />}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    flexDirection: "row",
    justifyContent: "space-evenly",
    zIndex: 2,
  },
  board: { position: "absolute", left: space.sm, right: space.sm },
  gone: { opacity: 0 },
  hand: { right: -4, bottom: -16 },
  counter: {
    position: "absolute",
    left: space.sm,
    right: space.sm,
    bottom: space.md,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-evenly",
  },
  inside: { flexDirection: "row", justifyContent: "center", gap: 6, marginBottom: -34, zIndex: 1 },
  place: {
    width: ITEM,
    height: ITEM,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: colors.inkSoft,
    borderRadius: 10,
  },
  filled: { borderStyle: "solid", borderColor: colors.ink, backgroundColor: colors.card },
});
