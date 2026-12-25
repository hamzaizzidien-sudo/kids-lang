import { space } from "@kids-lang/ui";
import { StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { PaperArt, type PaperFacet } from "../content/art";

export const TALLY = 26;

/** A row that fills up as the child plays, so they can see how far they've come. */
export function Tally({
  done,
  total,
  art,
}: {
  done: number;
  total: number;
  art: (n: number) => readonly PaperFacet[];
}) {
  return (
    <View style={styles.row} pointerEvents="none" testID={`tally-${done}`}>
      {Array.from({ length: total }, (_, i) =>
        i < done ? (
          <Animated.View key={`done-${i}`} entering={ZoomIn.duration(300)}>
            <PaperArt facets={art(i)} size={TALLY} />
          </Animated.View>
        ) : (
          <View key={i} style={styles.toCome}>
            <PaperArt facets={art(i)} size={TALLY} shadow="#2B1D16" />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: "absolute",
    top: space.sm,
    left: 0,
    right: 0,
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  toCome: { opacity: 0.14 },
});
