import { useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

/**
 * Takes the space that's left and centres what's inside it. On a short phone the contents shrink
 * to fit, so nothing ever slides under the instructions or the Next button.
 */
export function Fit({ children }: { children: ReactNode }) {
  const [room, setRoom] = useState(0);
  const [needed, setNeeded] = useState(0);
  const scale = room && needed > room ? room / needed : 1;
  return (
    <View
      style={styles.room}
      onLayout={(e) => setRoom(e.nativeEvent.layout.height)}
      testID="fit-room"
    >
      <View
        style={[styles.contents, { transform: [{ scale }] }]}
        onLayout={(e) => setNeeded(e.nativeEvent.layout.height)}
        testID="fit"
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  room: { flex: 1, minHeight: 0, justifyContent: "center" },
  contents: { flexShrink: 0 },
});
