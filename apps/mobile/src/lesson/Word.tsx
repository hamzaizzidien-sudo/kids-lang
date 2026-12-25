import { useState, type ComponentProps } from "react";
import type { WordView } from "@kids-lang/engine";
import { TargetText, colors, fonts } from "@kids-lang/ui";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { meaningOf } from "../content/art";

/**
 * A target-language word for a grown-up to read out, with how to say it where the script is
 * unfamiliar. Shows nothing when words on screen are off.
 */
export function Word({
  word,
  direction,
  lang,
  size = 28,
  meaning = false,
  onColor = false,
}: {
  word: WordView;
  direction: "ltr" | "rtl";
  lang: string;
  size?: number;
  /** Add the meaning. Leave out while it would give the answer away. */
  meaning?: boolean;
  /** Sitting on a coloured card, where the softer ink is hard to read. */
  onColor?: boolean;
}) {
  if (!word.text) return null;
  return (
    <View style={styles.word}>
      <TargetText direction={direction} lang={lang} size={size}>
        {word.text}
      </TargetText>
      {word.transliteration && (
        <Text
          style={[styles.help, onColor && styles.strong, { fontSize: Math.max(14, size * 0.55) }]}
        >
          {word.transliteration}
        </Text>
      )}
      {meaning && <Text style={styles.help}>{meaningOf(word.conceptId)}</Text>}
    </View>
  );
}

/** One line of a short list: the word, then what it means or how to say it. */
export function ListedWord({
  word,
  direction,
  lang,
  meaning,
}: Pick<ComponentProps<typeof Word>, "word" | "direction" | "lang" | "meaning">) {
  if (!word.text) return null;
  return (
    <View style={styles.listed}>
      <TargetText direction={direction} lang={lang} size={18}>
        {word.text}
      </TargetText>
      <Text style={styles.help} numberOfLines={1}>
        {meaning ? meaningOf(word.conceptId) : word.transliteration}
      </Text>
    </View>
  );
}

/** As big as the space allows, so a long word never runs under what's beside it. */
export function FittedWord({
  word,
  size = 26,
  ...rest
}: Omit<ComponentProps<typeof Word>, "onColor">) {
  const [room, setRoom] = useState(0);
  // What's left of the row beside a character, a chatterbox and the replay button.
  const minWidth = Math.min(110, useWindowDimensions().width - 296);
  const longest = Math.max(...(word.text ?? "").split(" ").map((part) => part.length));
  // Letters are up to two thirds as wide as they are tall.
  const fits = room ? Math.floor(room / (Math.max(1, longest) * 0.68)) : size;
  return (
    <View
      style={[styles.fitted, { minWidth }]}
      onLayout={(e) => setRoom(e.nativeEvent.layout.width)}
      testID="asked"
    >
      <Word word={word} size={Math.max(14, Math.min(size, fits))} {...rest} />
    </View>
  );
}

const styles = StyleSheet.create({
  listed: { flexDirection: "row", alignItems: "center", gap: 8 },
  fitted: { flex: 1 },
  word: { alignItems: "center" },
  help: { fontFamily: fonts.latinRegular, fontSize: 16, color: colors.inkSoft },
  strong: { color: colors.ink },
});
