import { valueAt, type Scene, type ScenePart } from "@kids-lang/content-schema";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { UI_LANGUAGE } from "../lib/i18n";
import { concepts, paperArt, paperScenes } from "./index";

/**
 * A concept's moving picture. It starts at its clearest moment, so a child who glances at it gets
 * the idea at once, then loops. With reduced motion it stays there.
 */
export function LivingArt({ conceptId, size }: { conceptId: string; size: number }) {
  const { art, gloss } = concepts.get(conceptId)!;
  const scene = paperScenes[art];
  const label = gloss[UI_LANGUAGE];
  if (scene) return <MovingScene scene={scene} size={size} label={label} from={scene.still} loop />;
  return (
    <View accessibilityLabel={label} style={{ width: size, height: size }}>
      <Facets facets={(paperArt[art] ?? []).map((f) => [f.points, f.fill])} size={size} />
    </View>
  );
}

/** Plays a scene from a moment in it: round and round, or once, stopping on its last moment. */
export function MovingScene({
  scene,
  size,
  label,
  from = 0,
  loop = false,
}: {
  scene: Scene;
  size: number;
  label?: string;
  from?: number;
  loop?: boolean;
}) {
  const reduce = useReducedMotion();
  const clock = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    clock.value = 0;
    const once = withTiming(1, { duration: scene.seconds * 1000, easing: Easing.linear });
    clock.value = loop ? withRepeat(once, -1) : once;
  }, [clock, loop, reduce, scene]);
  const still = scene.still;
  const t = useDerivedValue(() => {
    if (reduce) return still;
    return loop ? (clock.value + from) % 1 : clock.value;
  });

  return (
    <View
      accessibilityLabel={label}
      style={[{ width: size, height: size }, scene.backdrop.length ? styles.window : undefined]}
    >
      {[...scene.backdrop, ...scene.parts].map((part, i) => (
        <Piece key={i} part={part} size={size} t={t} />
      ))}
    </View>
  );
}

function Piece({ part, size, t }: { part: ScenePart; size: number; t: SharedValue<number> }) {
  const inside = (
    <>
      {part.facets && <Facets facets={part.facets} size={size} />}
      {part.parts?.map((p, i) => (
        <Piece key={i} part={p} size={size} t={t} />
      ))}
    </>
  );
  return part.move ? (
    <MovingPiece part={part} size={size} t={t}>
      {inside}
    </MovingPiece>
  ) : (
    inside
  );
}

function MovingPiece({
  part: { move, pivot = [50, 50] },
  size,
  t,
  children,
}: {
  part: ScenePart;
  size: number;
  t: SharedValue<number>;
  children: React.ReactNode;
}) {
  const unit = size / 100;
  const style = useAnimatedStyle(() => ({
    opacity: valueAt(move?.o, t.value, 1),
    transform: [
      { translateX: valueAt(move?.x, t.value, 0) * unit },
      { translateY: valueAt(move?.y, t.value, 0) * unit },
      { rotate: `${valueAt(move?.r, t.value, 0)}deg` },
      { scale: valueAt(move?.s, t.value, 1) },
      { scaleY: valueAt(move?.h, t.value, 1) },
    ],
  }));
  const origin = { transformOrigin: [pivot[0] * unit, pivot[1] * unit, 0] };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, origin, style]} pointerEvents="none">
      {children}
    </Animated.View>
  );
}

function Facets({ facets, size }: { facets: NonNullable<ScenePart["facets"]>; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" style={styles.sheet}>
      {facets.map(([points, fill], i) => (
        // The hairline stroke closes the seams between facets.
        <Polygon key={i} points={points} fill={fill} stroke={fill} strokeWidth={0.4} />
      ))}
    </Svg>
  );
}

const styles = StyleSheet.create({
  /** Anyone walking in comes from behind the edge. */
  window: { overflow: "hidden", borderRadius: 9 },
  sheet: { position: "absolute", left: 0, top: 0, overflow: "visible" },
});
