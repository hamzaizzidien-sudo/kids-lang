import { colors } from "@kids-lang/ui";
import { useEffect } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

const PIECES = 18;
const PAPERS = [colors.teal, colors.gold, "#EE8A7A", "#A98BD6", "#7DBB62", "#6CA9DE"];

/** Scraps of paper drifting down behind everything. Still, and out of the way, with reduced motion. */
export function Confetti() {
  if (useReducedMotion()) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: PIECES }, (_, i) => (
        <Scrap key={i} i={i} />
      ))}
    </View>
  );
}

function Scrap({ i }: { i: number }) {
  const { width, height } = useWindowDimensions();
  const fall = useSharedValue(0);
  useEffect(() => {
    const drop = { duration: 2600 + ((i * 397) % 1700), easing: Easing.linear };
    fall.value = withDelay((i * 173) % 1500, withRepeat(withTiming(1, drop), -1));
  }, [fall, i]);
  const size = 10 + ((i * 5) % 9);
  const left = (((i * 61) % 100) / 100) * width;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.sin(fall.value * 9 + i) * 16 },
      { translateY: -40 + fall.value * (height + 80) },
      { rotate: `${fall.value * 540 + i * 40}deg` },
      // Turning over as it falls.
      { scaleY: Math.cos(fall.value * 14 + i) },
    ],
  }));
  const backgroundColor = PAPERS[i % PAPERS.length];
  return (
    <Animated.View
      style={[styles.scrap, { left, width: size, height: size, backgroundColor }, style]}
    />
  );
}

const styles = StyleSheet.create({ scrap: { position: "absolute", top: 0 } });
