import type { ConceptId } from "@kids-lang/content-schema";
import { colors } from "@kids-lang/ui";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture } from "../content/art";

/** Slow enough to follow: in half, in half again, then away. */
export const FOLD_AWAY_MS = 2200;
/** When the second fold starts, for its sound. */
export const SECOND_FOLD_MS = FOLD_AWAY_MS * 0.38;

/** A picture card that folds up into a small square and flies off, leaving what's underneath. */
export function FoldingCard({ conceptId, size }: { conceptId: ConceptId; size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withTiming(1, { duration: FOLD_AWAY_MS, easing: Easing.linear });
  }, [t]);

  const half = size / 2;
  // First the right side swings over the left, picture side down.
  const right = useAnimatedStyle(() => ({
    transform: [{ scaleX: interpolate(t.value, [0.04, 0.18], [1, 0], Extrapolation.CLAMP) }],
  }));
  const left = useAnimatedStyle(() => ({ opacity: t.value < 0.33 ? 1 : 0 }));
  const over = (t: number) => {
    "worklet";
    return interpolate(t, [0.18, 0.32], [0, 1], Extrapolation.CLAMP);
  };
  const lower = useAnimatedStyle(() => ({ transform: [{ scaleX: over(t.value) }] }));
  // Then the top comes down over the bottom.
  const upper = useAnimatedStyle(() => ({
    transform: [
      { scaleX: over(t.value) },
      { scaleY: interpolate(t.value, [0.4, 0.52], [1, 0], Extrapolation.CLAMP) },
    ],
  }));
  const down = useAnimatedStyle(() => ({
    transform: [{ scaleY: interpolate(t.value, [0.52, 0.64], [0, 1], Extrapolation.CLAMP) }],
  }));
  // Then the little square hops up and away.
  const packet = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0.92, 1], [1, 0], Extrapolation.CLAMP),
    transform: [
      { translateY: interpolate(t.value, [0.72, 1], [0, -size * 1.3], Extrapolation.CLAMP) },
      { rotate: `${interpolate(t.value, [0.72, 1], [0, 50], Extrapolation.CLAMP)}deg` },
      { scale: interpolate(t.value, [0.72, 1], [1, 0.4], Extrapolation.CLAMP) },
    ],
  }));

  const square = { width: half + 1, height: half + 1 };
  return (
    <Animated.View style={[styles.card, packet]} pointerEvents="none" testID="folding">
      <Animated.View style={[styles.clip, { width: half, height: size + 8 }, left]}>
        <ConceptPicture conceptId={conceptId} size={size} />
      </Animated.View>
      <Animated.View
        style={[
          styles.clip,
          styles.right,
          { left: half, width: half + 8, height: size + 8 },
          right,
        ]}
      >
        <View style={{ marginLeft: -half, width: size + 8 }}>
          <ConceptPicture conceptId={conceptId} size={size} />
        </View>
      </Animated.View>
      <Animated.View style={[styles.paper, styles.lower, square, { top: half }, lower]}>
        <Back light="#7CCBC3" dark="#5FB5AD" />
      </Animated.View>
      <Animated.View style={[styles.paper, styles.upper, square, upper]}>
        <Back light="#8ED6CF" dark="#74C4BC" />
      </Animated.View>
      <Animated.View style={[styles.paper, styles.down, square, { top: half }, down]}>
        <Back light="#F7D478" dark={colors.gold} />
      </Animated.View>
    </Animated.View>
  );
}

/** The plain side of the paper. */
function Back({ light, dark }: { light: string; dark: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 50 50" preserveAspectRatio="none">
      <Polygon points="1,1 49,1 49,49 1,49" fill={dark} stroke={colors.ink} strokeWidth={2.5} />
      <Polygon points="2,2 48,2 2,48" fill={light} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: { ...StyleSheet.absoluteFill, zIndex: 5 },
  clip: { position: "absolute", top: 0, left: 0, overflow: "hidden" },
  right: { transformOrigin: "left" },
  paper: { position: "absolute", top: 0, left: 0 },
  lower: { transformOrigin: "right" },
  upper: { transformOrigin: "bottom right" },
  down: { transformOrigin: "top" },
});
