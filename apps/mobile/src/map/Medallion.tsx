import { colors } from "@kids-lang/ui";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Polygon } from "react-native-svg";
import { lit } from "./geometry";

export type StopState = "done" | "next" | "locked";

const TONES: Record<StopState, string> = {
  done: colors.gold,
  next: colors.teal,
  locked: "#DDD6C8",
};

const at = (sides: number, i: number, r: number, turn = 0) => {
  const angle = ((i + turn) / sides) * 2 * Math.PI;
  return `${(50 + Math.sin(angle) * r).toFixed(1)},${(50 - Math.cos(angle) * r).toFixed(1)}`;
};

/** A lesson on the path: a modular-origami star, folded from one strip per point. */
export function Medallion({
  state,
  size,
  points = 8,
  label,
  onPress,
  children,
  testID,
}: {
  state: StopState;
  size: number;
  points?: number;
  label: string;
  onPress: () => void;
  children: ReactNode;
  testID?: string;
}) {
  const tone = TONES[state];
  const rim = Array.from({ length: points }, (_, i) => ({
    left: `${at(points, i, 47)} ${at(points, i, 30, -0.5)} 50,50`,
    right: `${at(points, i, 47)} ${at(points, i, 30, 0.5)} 50,50`,
    outline: `${at(points, i, 47)} ${at(points, i, 36, 0.5)}`,
    light: -Math.sin(((i - 0.8) / points) * 2 * Math.PI),
  }));
  return (
    <Pressable
      onPress={onPress}
      disabled={state === "locked"}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: state === "locked" }}
      testID={testID}
      style={({ pressed }) => ({ width: size, height: size, top: pressed ? 3 : 0 })}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" style={styles.shadow}>
        <Polygon
          points={rim.map((p) => p.outline).join(" ")}
          fill={colors.ink}
          fillOpacity={state === "locked" ? 0.18 : 0.9}
        />
      </Svg>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Polygon points={rim.map((p) => p.outline).join(" ")} fill={lit(tone, -0.4, 0.5)} />
        {rim.map((p, i) => (
          <Polygon key={`l${i}`} points={p.left} fill={lit(tone, 0.35 + p.light * 0.5, 0.6)} />
        ))}
        {rim.map((p, i) => (
          <Polygon key={`r${i}`} points={p.right} fill={lit(tone, -0.25 + p.light * 0.4, 0.5)} />
        ))}
        <Polygon
          points={rim.map((_, i) => at(points, i, 31, 0.5)).join(" ")}
          fill={state === "locked" ? "#EFEAE0" : colors.card}
        />
      </Svg>
      <View style={styles.middle} pointerEvents="none">
        {children}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: { position: "absolute", left: 4, top: 5 },
  middle: {
    ...StyleSheet.absoluteFill,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
});
