import { colors } from "@kids-lang/ui";
import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path, Polygon } from "react-native-svg";
import { audio } from "../lib/audio";
import { along, type Point } from "./geometry";

const AnimatedPath = Animated.createAnimatedComponent(Path);
/** Room around the line for a small finger to wander. */
const REACH = 70;
const NEARLY = 0.85;
/** The paper folds itself if the child just watches, so nobody gets stuck here. */
const FOLDS_ITSELF_MS = 9000;
const FINISH_MS = 350;

/** The child runs a finger along the dashed line to make the crease. A tap works too. */
export function CreaseGesture({
  from,
  to,
  label,
  onCreased,
}: {
  from: Point;
  to: Point;
  label: string;
  onCreased: () => void;
}) {
  const left = Math.min(from.x, to.x) - REACH;
  const top = Math.min(from.y, to.y) - REACH;
  const [a, b] = [from, to].map((p) => ({ x: p.x - left, y: p.y - top })) as [Point, Point];
  const [dx, dy] = [b.x - a.x, b.y - a.y];

  const reduce = useReducedMotion();
  const made = useSharedValue(0);
  const guide = useSharedValue(0);
  const finished = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    clearTimeout(timer.current);
    audio.effect("crease");
    made.value = withTiming(1, { duration: FINISH_MS });
    timer.current = setTimeout(onCreased, FINISH_MS);
  };

  useEffect(() => {
    if (!reduce) {
      const sweep = { duration: 1500, easing: Easing.inOut(Easing.quad) };
      guide.value = withRepeat(withTiming(1, sweep), -1);
    }
    timer.current = setTimeout(finish, FOLDS_ITSELF_MS);
    return () => clearTimeout(timer.current);
    // Once per crease.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 2,
    onUpdate: (e) => {
      if (finished.current) return;
      made.value = Math.max(made.value, along(a, b, { x: e.x, y: e.y }));
      if (made.value >= NEARLY) finish();
    },
    // Letting go partway is good enough.
    onDeactivate: finish,
  });

  const line = useAnimatedProps(() => ({
    d: `M${a.x} ${a.y}L${a.x + dx * made.value} ${a.y + dy * made.value}`,
  }));
  const hand = useAnimatedStyle(() => ({
    opacity: made.value > 0 ? 0 : 1,
    transform: [
      { translateX: a.x + dx * guide.value - 20 },
      { translateY: a.y + dy * guide.value - 6 },
    ],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View
        accessibilityRole="button"
        accessibilityLabel={label}
        onStartShouldSetResponder={() => true}
        onResponderRelease={finish}
        testID="crease"
        style={{
          position: "absolute",
          left,
          top,
          width: Math.abs(dx) + REACH * 2,
          height: Math.abs(dy) + REACH * 2,
        }}
      >
        <Svg width="100%" height="100%">
          <Path
            d={`M${a.x} ${a.y}L${b.x} ${b.y}`}
            stroke={colors.gold}
            strokeOpacity={0.55}
            strokeWidth={26}
            strokeLinecap="round"
          />
          <AnimatedPath
            animatedProps={line}
            stroke={colors.card}
            strokeWidth={12}
            strokeLinecap="round"
          />
        </Svg>
        <Animated.View style={[styles.hand, hand]} pointerEvents="none">
          <Svg width={44} height={52} viewBox="0 0 44 52">
            <Polygon points="16,4 24,2 27,26 16,26" fill="#F9CFA3" stroke={colors.ink} />
            <Polygon points="10,24 40,26 36,44 18,46" fill="#E6A268" stroke={colors.ink} />
            <Polygon points="18,44 36,42 38,52 18,52" fill={colors.teal} stroke={colors.ink} />
          </Svg>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ hand: { position: "absolute", left: 0, top: 0 } });
