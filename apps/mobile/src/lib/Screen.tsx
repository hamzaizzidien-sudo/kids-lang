import { colors, space } from "@kids-lang/ui";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Polygon } from "react-native-svg";

/** A sheet that has been folded and opened out again: barely-there facets behind every screen. */
const FACETS: Array<[points: string, fill: string]> = [
  ["0,0 58,0 34,30", "#F8F5EF"],
  ["58,0 100,0 100,24", "#EFEBE1"],
  ["58,0 100,24 34,30", "#F4F1EA"],
  ["0,0 34,30 0,52", "#F1EDE4"],
  ["34,30 100,24 70,62", "#F8F5EF"],
  ["100,24 100,78 70,62", "#EDE8DD"],
  ["0,52 34,30 70,62", "#F4F1EA"],
  ["0,52 70,62 26,100", "#EFEBE1"],
  ["0,52 26,100 0,100", "#F7F4ED"],
  ["70,62 100,78 100,100", "#F4F1EA"],
  ["70,62 100,100 26,100", "#F9F7F2"],
];

export function Screen({ children, center }: { children: ReactNode; center?: boolean }) {
  return (
    <SafeAreaView style={styles.safe}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          {FACETS.map(([points, fill]) => (
            <Polygon key={points} points={points} fill={fill} />
          ))}
        </Svg>
      </View>
      <View style={[styles.body, center && styles.center]}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, padding: space.md, gap: space.md },
  center: { alignItems: "center", justifyContent: "center" },
});
