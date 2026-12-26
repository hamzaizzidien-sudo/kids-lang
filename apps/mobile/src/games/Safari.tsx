import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
import { Wiggle, colors, radius, space } from "@kids-lang/ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
/** How long each picture poses in the frame, then how long they all take to walk on. */
const POSE_MS = 2600;
const WALK_MS = 800;
/** A press just after a picture sets off still means that picture. */
const LATE_MS = 350;
const LEG = 0.3;

/** How many places from the frame a picture is: 0 is in it. Whatever walks off comes round again. */
function placeOf(stop: number, n: number, count: number) {
  "worklet";
  const half = count / 2;
  return ((((stop + n + half) % count) + count) % count) - half;
}

/**
 * Pictures walk by, and each stops in the frame. Hear a word, and press the camera when that picture
 * is there, or tap the picture. The camera always takes a photo, and pictures come round again, so
 * there's no hurry.
 */
export function Safari(props: GameProps) {
  const play = useWordGame(props, ["camera", "bounce"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [photos, setPhotos] = useState<readonly ConceptId[]>([]);
  const [posing, setPosing] = useState<ConceptId>();
  const strolling = play.playing && Boolean(round) && !posing;
  const { clock, still } = useClock(strolling);
  /** Goes up by one each time the pictures walk on. */
  const [stop, setStop] = useState(0);
  const at = useSharedValue(0);
  const setOff = useRef(0);
  const flash = useSharedValue(0);

  const count = round?.choices.length ?? 3;
  const ready = play.playing && Boolean(round) && scene.width > 0;
  const size = Math.min(118, scene.height * 0.28);
  const frame = size + 34;
  // Never two in the frame, and never an empty path for long.
  const gap = Math.max(frame, (scene.width + size + 20) / count);
  const path = (scene.height - BUTTON) * 0.56;
  const inFrame = (when: number) => round?.choices.find((_, n) => placeOf(when, n, count) === 0);

  const walkTo = (next: number) => {
    setOff.current = Date.now();
    setStop(next);
    at.value = still ? next : withTiming(next, { duration: WALK_MS });
  };
  useEffect(() => {
    if (!strolling) return;
    const timer = setTimeout(() => walkTo(stop + 1), WALK_MS + POSE_MS);
    return () => clearTimeout(timer);
    // Again at each stop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strolling, stop]);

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
    // Whatever was photographed is what stands in the frame.
    const away = placeOf(stop, round.choices.indexOf(id), count);
    if (away) walkTo(stop - away);
    const { correct, next } = playRound(game, id);
    if (!correct) {
      later(350, () => audio.effect("bounce"));
      return void play.goOn(1100, next, () => {
        setPosing(undefined);
        // On to the next picture at once, or quick presses would only ever photograph this one.
        walkTo(stop - away + 1);
      });
    }
    later(300, () => {
      audio.effect("right");
      setPhotos((was) => [...was, id]);
    });
    play.goOn(1700, next, () => setPosing(undefined));
  };

  /** The camera takes whatever is in the frame, or has only just left it. */
  const shoot = () => {
    const late = stop > 0 && Date.now() - setOff.current < LATE_MS;
    const id = inFrame(late ? stop - 1 : stop);
    if (id) photograph(id);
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
              at={at}
              n={n}
              gap={gap}
              count={count}
              left={(scene.width - size) / 2}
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
            {play.help && inFrame(stop) === round.answer && <TappingHand style={styles.hand} />}
          </Pressable>
        </>
      )}
      <View style={styles.album} pointerEvents="none">
        {photos.map((id, i) => (
          <Animated.View
            key={i}
            entering={ZoomIn.duration(300)}
            testID="photo"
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
  at,
  n,
  gap,
  count,
  left,
  top,
  children,
}: {
  clock: SharedValue<number>;
  at: SharedValue<number>;
  n: number;
  gap: number;
  count: number;
  /** Where it stands when it's in the frame. */
  left: number;
  top: number;
  children: ReactNode;
}) {
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: left + placeOf(at.value, n, count) * gap },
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
  hand: { right: -6, bottom: -4 },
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
