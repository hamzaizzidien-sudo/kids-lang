import { colors } from "@kids-lang/ui";
import { useEffect } from "react";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";

/** A paper hand, showing where to touch. */
export function Hand() {
  return (
    <Svg width={44} height={52} viewBox="0 0 44 52">
      <Polygon points="16,4 24,2 27,26 16,26" fill="#F9CFA3" stroke={colors.ink} />
      <Polygon points="10,24 40,26 36,44 18,46" fill="#E6A268" stroke={colors.ink} />
      <Polygon points="18,44 36,42 38,52 18,52" fill={colors.teal} stroke={colors.ink} />
    </Svg>
  );
}

/** The hand taps over and over, wherever it's put. */
export function TappingHand({ style: place }: { style?: StyleProp<ViewStyle> }) {
  const down = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const move = { duration: 420, easing: Easing.inOut(Easing.quad) };
    down.value = withRepeat(withSequence(withTiming(1, move), withTiming(0, move)), -1);
  }, [down, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * -16 }] }));
  return (
    <Animated.View style={[styles.hand, place, style]} pointerEvents="none" testID="hand">
      <Hand />
    </Animated.View>
  );
}

const styles = StyleSheet.create({ hand: { position: "absolute" } });
