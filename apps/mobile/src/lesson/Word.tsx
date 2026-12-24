import type { WordView } from "@kids-lang/engine";
import { TargetText, colors, fonts } from "@kids-lang/ui";
import { StyleSheet, Text, View } from "react-native";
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

const styles = StyleSheet.create({
  word: { alignItems: "center" },
  help: { fontFamily: fonts.latinRegular, fontSize: 16, color: colors.inkSoft },
  strong: { color: colors.ink },
});
