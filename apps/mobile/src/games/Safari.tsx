import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors, radius, space } from "@kids-lang/ui";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { ConceptArt, ConceptPicture, PaperArt, meaningOf } from "../content/art";
import { TappingHand } from "../content/Hand";
import { audio } from "../lib/audio";
import { SCENERY } from "../map/scenery";
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { CAMERA, LEGS, SAVANNA_FACETS } from "./art";
import { useClock } from "./useClock";
import { useWordGame, type GameProps } from "./useWordGame";

const PHOTO = 34;
const BUTTON = 96;
/** Points a second. About 7 seconds from one side to the other. */
const SPEED = 0.05;
const LEG = 0.3;

/** How far along the path something is, coming round again once it has walked off. */
function along(at: number, n: number, gap: number, count: number) {
  "worklet";
  return (at * SPEED + n * gap) % (gap * count);
}

/**
 * Pictures stroll by. Hear a word, and press the camera when that picture is in the frame, or tap
 * the picture. Whatever walks off comes round again, so there's no hurry.
 */
export function Safari(props: GameProps) {
  const play = useWordGame(props, ["camera", "bounce"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [photos, setPhotos] = useState<readonly ConceptId[]>([]);
  const [posing, setPosing] = useState<ConceptId>();
  const { clock, still } = useClock(play.playing && Boolean(round) && !posing);
  const flash = useSharedValue(0);

  const count = round?.choices.length ?? 3;
  const ready = play.playing && Boolean(round) && scene.width > 0;
  const size = Math.min(118, still ? scene.width / count - 14 : 118, scene.height * 0.28);
  const frame = size + 34;
  // Never two in the frame, and never an empty path for long.
  const gap = Math.max(frame, (scene.width + size + 20) / count);
  const path = (scene.height - BUTTON) * 0.56;
  const xOf = (n: number) =>
    still ? ((n + 0.5) * scene.width) / count : along(clock.value, n, gap, count) - size / 2 - 10;

  const click = () => {
    audio.effect("camera");
    flash.value = withSequence(
      withTiming(0.85, { duration: 40 }),
      withTiming(0, { duration: 260 }),
    );
  };

  const photograph = (id: ConceptId) => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    click();
    setPosing(id);
    const { correct, next } = playRound(game, id);
    if (!correct) {
      later(350, () => audio.effect("bounce"));
      return void play.goOn(1100, next, () => setPosing(undefined));
    }
    later(300, () => {
      audio.effect("right");
      setPhotos((was) => [...was, id]);
    });
    play.goOn(1700, next, () => setPosing(undefined));
  };

  /** The camera takes whatever is in the frame. An empty photo costs nothing. */
  const shoot = () => {
    if (busy.current || !round) return;
    const away = round.choices.map((id, n) => ({ id, off: Math.abs(xOf(n) - scene.width / 2) }));
    const nearest = away.sort((a, b) => a.off - b.off)[0]!;
    if (nearest.off < frame * 0.5) return photograph(nearest.id);
    click();
  };

  const flashing = useAnimatedStyle(() => ({ opacity: flash.value }));

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={SAVANNA_FACETS} />
      <View style={styles.tree} pointerEvents="none">
        <PaperArt facets={SCENERY.tree} size={84} />
      </View>
      {ready && round && (
        <>
          {round.choices.map((id, n) => (
            <Walker
              key={id + game.index}
              clock={clock}
              still={still}
              n={n}
              gap={gap}
              count={count}
              size={size}
              place={((n + 0.5) * scene.width) / count - size / 2}
              top={path - size / 2}
            >
              <Pressable
                onPress={() => photograph(id)}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(id)}
                testID={`walker-${id}`}
              >
                <Wiggle active={game.misses > 0 && id === round.answer}>
                  <View style={{ marginLeft: (size * (1 - LEG)) / 2, marginTop: size - 4 }}>
                    <PaperArt facets={LEGS} size={size * LEG} />
                  </View>
                  <View style={styles.card}>
                    <ConceptPicture
                      conceptId={id}
                      size={size}
                      color={posing === id && id === round.answer ? colors.gold : colors.card}
                    />
                  </View>
                </Wiggle>
                {play.help && id === round.answer && <TappingHand style={styles.hand} />}
              </Pressable>
            </Walker>
          ))}
          <View
            pointerEvents="none"
            style={[
              styles.frame,
              {
                width: frame,
                height: frame,
                left: (scene.width - frame) / 2,
                top: path - frame / 2 + 4,
              },
            ]}
          >
            {(["tl", "tr", "bl", "br"] as const).map((corner) => (
              <View key={corner} style={[styles.corner, styles[corner]]} />
            ))}
          </View>
          <Animated.View style={[styles.flash, flashing]} pointerEvents="none" />
          <Pressable
            onPress={shoot}
            accessibilityRole="button"
            accessibilityLabel="Camera"
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            testID="camera"
          >
            <PaperArt facets={CAMERA} size={BUTTON} />
          </Pressable>
        </>
      )}
      <View style={styles.album} pointerEvents="none">
        {photos.map((id, i) => (
          <Animated.View
            key={i}
            entering={ZoomIn.duration(300)}
            style={[styles.photo, { transform: [{ rotate: `${(i % 3) * 5 - 5}deg` }] }]}
          >
            <ConceptArt conceptId={id} size={PHOTO - 8} />
          </Animated.View>
        ))}
      </View>
    </GameFrame>
  );
}

function Walker({
  clock,
  still,
  n,
  gap,
  count,
  size,
  place,
  top,
  children,
}: {
  clock: SharedValue<number>;
  still: boolean;
  n: number;
  gap: number;
  count: number;
  size: number;
  /** Where it stands when nothing moves. */
  place: number;
  top: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: still ? place : along(clock.value, n, gap, count) - size - 10 },
      { translateY: -Math.abs(Math.sin(clock.value / 170 + n)) * 5 },
      { rotate: `${Math.sin(clock.value / 170 + n) * 2.5}deg` },
    ],
  }));
  return <Animated.View style={[styles.walker, { top }, style]}>{children}</Animated.View>;
}

const EDGE = { borderColor: colors.ink };
const styles = StyleSheet.create({
  tree: { position: "absolute", top: "18%", right: "6%" },
  walker: { position: "absolute", left: 0 },
  card: { position: "absolute", top: 0, left: 0 },
  hand: { right: 0, bottom: 4 },
  frame: { position: "absolute" },
  corner: { position: "absolute", width: 26, height: 26, ...EDGE },
  tl: { top: 0, left: 0, borderTopWidth: 5, borderLeftWidth: 5 },
  tr: { top: 0, right: 0, borderTopWidth: 5, borderRightWidth: 5 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 5, borderLeftWidth: 5 },
  br: { bottom: 0, right: 0, borderBottomWidth: 5, borderRightWidth: 5 },
  flash: { ...StyleSheet.absoluteFill, backgroundColor: colors.card },
  button: {
    position: "absolute",
    bottom: space.sm,
    alignSelf: "center",
    borderRadius: radius.card,
  },
  pressed: { transform: [{ scale: 0.93 }] },
  album: {
    position: "absolute",
    top: space.sm,
    left: space.sm,
    right: space.sm,
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
  },
  photo: {
    width: PHOTO,
    height: PHOTO + 6,
    padding: 3,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
});
