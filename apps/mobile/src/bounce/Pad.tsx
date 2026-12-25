import { Wiggle, colors } from "@kids-lang/ui";
import { useEffect } from "react";
import { Pressable, StyleSheet } from "react-native";
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { ConceptPicture, meaningOf } from "../content/art";
import { Hand } from "../content/Hand";

export const SPRING_HEIGHT = 34;

/** A picture on a folded-paper spring. */
export function Pad({
  conceptId,
  size,
  landed,
  wiggle,
  hand,
  onPress,
}: {
  conceptId: string;
  size: number;
  /** Goes up by one each time the flyer lands here. */
  landed: number;
  wiggle: boolean;
  /** A paper hand shows what to do. */
  hand: boolean;
  onPress: () => void;
}) {
  const squash = useSharedValue(1);
  useEffect(() => {
    if (!landed) return;
    squash.value = withSequence(
      withTiming(0.72, { duration: 90 }),
      withTiming(1.12, { duration: 130 }),
      withTiming(1, { duration: 160 }),
    );
  }, [landed, squash]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: squash.value }] }));

  return (
    <Animated.View entering={ZoomIn.duration(220)}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={meaningOf(conceptId)}
        hitSlop={8}
        testID={`pad-${conceptId}`}
      >
        <Wiggle active={wiggle}>
          <Animated.View style={[styles.springy, style]}>
            <ConceptPicture conceptId={conceptId} size={size} />
            <Svg width={size * 0.7} height={SPRING_HEIGHT} viewBox="0 0 90 34">
              <Polygon points="6,0 84,0 72,9 18,9" fill={colors.gold} />
              <Polygon points="18,9 72,9 84,17 6,17" fill={colors.goldDark} />
              <Polygon points="6,17 84,17 72,26 18,26" fill={colors.gold} />
              <Polygon points="18,26 72,26 84,34 6,34" fill={colors.goldDark} />
            </Svg>
          </Animated.View>
        </Wiggle>
        {hand && <TappingHand />}
      </Pressable>
    </Animated.View>
  );
}

function TappingHand() {
  const down = useSharedValue(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const move = { duration: 420, easing: Easing.inOut(Easing.quad) };
    down.value = withRepeat(withSequence(withTiming(1, move), withTiming(0, move)), -1);
  }, [down, reduce]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: down.value * -16 }] }));
  return (
    <Animated.View style={[styles.hand, style]} pointerEvents="none" testID="hand">
      <Hand />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  springy: { alignItems: "center", transformOrigin: "bottom" },
  hand: { position: "absolute", right: 2, bottom: SPRING_HEIGHT - 12 },
});
