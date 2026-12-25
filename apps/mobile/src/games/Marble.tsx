import type { ConceptId } from "@kids-lang/content-schema";
import { playRound } from "@kids-lang/engine";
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
import { Backdrop } from "./Backdrop";
import { GameFrame } from "./GameFrame";
import { Tally } from "./Tally";
import { WALL_FACETS, marbleFor } from "./art";
import { useWordGame, type GameProps } from "./useWordGame";

const MARBLE = 58;
const LEG_MS = 330;
const TILT = 17;

interface Point {
  x: number;
  y: number;
}
interface Ramp extends Point {
  /** Pictures on its left side. */
  splits: number;
}

/**
 * Hear a word, tip the ramps so the marble will roll to that picture, then tap the marble to let it
 * go. Tapping a picture tips the ramps towards it, which shows how they work.
 */
export function Marble(props: GameProps) {
  const play = useWordGame(props, ["roll", "flap", "bounce"]);
  const { game, round, busy, later } = play;
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const [landed, setLanded] = useState<ConceptId>();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const spin = useSharedValue(0);

  const count = round?.choices.length ?? 3;
  const slot = scene.width / count;
  const size = Math.min(106, slot - 18, scene.height * 0.26);
  const ready = play.playing && Boolean(round) && scene.width > 0;
  const top = 44 + MARBLE / 2;
  const floor = scene.height - space.md - size;
  const width = Math.min(150, scene.width * (count === 2 ? 0.42 : 0.38));
  // With 3 pictures, the second ramp chooses between the last two.
  const ramps: Ramp[] =
    count === 2
      ? [{ x: scene.width / 2, y: top + (floor - top) * 0.46, splits: 1 }]
      : [
          { x: scene.width * 0.42, y: top + (floor - top) * 0.3, splits: 1 },
          { x: scene.width * 0.667, y: top + (floor - top) * 0.7, splits: 2 },
        ];
  const start = { x: ramps[0]!.x, y: top };

  /** The picture the ramps lead to. It never starts on the right one. */
  const [aim, setAim] = useState(0);
  useEffect(() => {
    if (!round) return;
    const wrong = round.choices.map((_, i) => i).filter((i) => round.choices[i] !== round.answer);
    setAim(wrong[game.index % wrong.length] ?? 0);
    // Once a round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.index]);

  const tip = (to: number) => {
    if (busy.current || to === aim) return;
    audio.effect("flap");
    setAim(to);
  };

  const letGo = () => {
    if (busy.current || !round) return;
    busy.current = true;
    play.hush();
    audio.effect("roll");
    const id = round.choices[aim]!;
    const { correct, next } = playRound(game, id);
    const way: Point[] = [];
    for (const ramp of ramps) {
      if (aim < ramp.splits - 1) break;
      const side = aim < ramp.splits ? -1 : 1;
      const drop = Math.sin((TILT * Math.PI) / 180) * (width / 2);
      way.push({ x: ramp.x, y: ramp.y - MARBLE * 0.52 });
      way.push({ x: ramp.x + side * width * 0.5, y: ramp.y + drop - MARBLE * 0.5 });
      if (side < 0) break;
    }
    way.push({ x: (aim + 0.5) * slot, y: floor + size * 0.1 });
    const leg = { duration: reduce ? 0 : LEG_MS, easing: Easing.linear };
    const rolls = way.length * LEG_MS;
    x.value = withSequence(...way.map((p) => withTiming(p.x - start.x, leg)));
    y.value = withSequence(...way.map((p) => withTiming(p.y - start.y, leg)));
    if (!reduce) spin.value = withTiming(360 * way.length, { duration: rolls });
    const back = () => {
      const up = { duration: reduce ? 0 : 420, easing: Easing.out(Easing.quad) };
      spin.value = 0;
      x.value = withTiming(0, up);
      y.value = withTiming(0, up);
    };
    if (!correct) {
      later(rolls, () => {
        audio.effect("bounce");
        back();
      });
      return void play.goOn(rolls + 700, next);
    }
    later(rolls, () => {
      audio.effect("right");
      setLanded(id);
    });
    play.goOn(rolls + 1300, next, () => {
      setLanded(undefined);
      back();
    });
  };

  const marble = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${spin.value}deg` }],
  }));
  const right = round ? round.choices.indexOf(round.answer) : 0;

  return (
    <GameFrame {...props} play={play} onSize={setScene}>
      <Backdrop facets={WALL_FACETS} />
      {ready && round && (
        <>
          {ramps.map((ramp, i) => (
            <Ramp
              key={i}
              ramp={ramp}
              width={width}
              left={aim < ramp.splits}
              // The second ramp does nothing while the first sends the marble away from it.
              asleep={i > 0 && aim < ramps[0]!.splits}
              onTip={() => tip(aim < ramp.splits ? ramp.splits : ramp.splits - 1)}
            />
          ))}
          <View style={styles.cups}>
            {round.choices.map((id, i) => (
              <Animated.View
                key={`${game.index}-${id}`}
                entering={ZoomIn.duration(260)}
                style={styles.slot}
              >
                <Pressable
                  onPress={() => tip(i)}
                  accessibilityRole="button"
                  accessibilityLabel={meaningOf(id)}
                  testID={`cup-${id}`}
                >
                  <Wiggle active={game.misses > 0 && id === round.answer}>
                    <ConceptPicture
                      conceptId={id}
                      size={size}
                      color={landed === id ? colors.gold : aim === i ? "#D5EFEB" : colors.card}
                    />
                  </Wiggle>
                  {play.help && i === right && aim !== i && <TappingHand style={styles.hand} />}
                </Pressable>
              </Animated.View>
            ))}
          </View>
          <Animated.View
            style={[
              styles.marble,
              { left: start.x - MARBLE / 2, top: start.y - MARBLE / 2 },
              marble,
            ]}
          >
            <Pressable
              onPress={letGo}
              hitSlop={14}
              accessibilityRole="button"
              accessibilityLabel="Let go"
              testID="marble"
            >
              <PaperArt facets={marbleFor(game.index)} size={MARBLE} />
            </Pressable>
          </Animated.View>
          {play.help && aim === right && (
            <TappingHand style={{ left: start.x + 14, top: start.y + 4 }} />
          )}
        </>
      )}
      <Tally
        done={game.index + Number(Boolean(landed))}
        total={game.rounds.length}
        art={marbleFor}
      />
    </GameFrame>
  );
}

/** A folded see-saw. Tap it to tip it the other way. */
function Ramp({
  ramp,
  width,
  left,
  asleep,
  onTip,
}: {
  ramp: Ramp;
  width: number;
  left: boolean;
  asleep: boolean;
  onTip: () => void;
}) {
  const reduce = useReducedMotion();
  const angle = useSharedValue(left ? -TILT : TILT);
  useEffect(() => {
    angle.value = withTiming(left ? -TILT : TILT, {
      duration: reduce ? 0 : 260,
      easing: Easing.out(Easing.back(2)),
    });
  }, [angle, left, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  return (
    <Pressable
      onPress={onTip}
      accessibilityRole="button"
      accessibilityLabel="Tip the ramp"
      style={[
        styles.ramp,
        { left: ramp.x - width / 2, top: ramp.y - 34, width },
        asleep && styles.asleep,
      ]}
      testID="ramp"
    >
      <View style={styles.stand}>
        <Svg width={44} height={36} viewBox="0 0 44 36">
          <Polygon points="22,0 0,36 22,36" fill={colors.gold} />
          <Polygon points="22,0 44,36 22,36" fill={colors.goldDark} />
        </Svg>
      </View>
      <Animated.View style={style}>
        <Svg width={width} height={18} viewBox="0 0 100 18" preserveAspectRatio="none">
          <Polygon points="0,2 100,2 100,16 0,16" fill={colors.teal} />
          <Polygon points="0,2 100,2 50,16 0,16" fill="#5FC4BB" />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ramp: { position: "absolute", height: 72, justifyContent: "center" },
  asleep: { opacity: 0.45 },
  stand: { position: "absolute", top: 36, alignSelf: "center" },
  cups: { position: "absolute", left: 0, right: 0, bottom: space.md, flexDirection: "row" },
  slot: { flex: 1, alignItems: "center" },
  hand: { right: -6, bottom: -6 },
  marble: { position: "absolute" },
});
