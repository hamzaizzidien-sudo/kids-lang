import { BigButton, PaperCard, colors, fonts, space } from "@kids-lang/ui";
import { setStringAsync } from "expo-clipboard";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Screen } from "../../lib/Screen";
import { packPlayers, unpackPlayers } from "../../lib/movePlayers";
import { SAVE_VERSION, upgradePlayers, useApp } from "../../lib/store";

/**
 * Carries players to another device without an account: a grown-up copies a code here and pastes it
 * there. The app itself sends nothing.
 */
export default function Move() {
  const { t } = useTranslation();
  const { profiles, bringPlayers } = useApp();
  const code = useMemo(() => packPlayers(profiles, SAVE_VERSION), [profiles]);
  const [copied, setCopied] = useState<"yes" | "no">();
  const [pasted, setPasted] = useState("");
  const [result, setResult] = useState("");

  const copy = async () => {
    const done = await setStringAsync(code).catch(() => false);
    setCopied(done ? "yes" : "no");
  };
  const bring = () => {
    const found = unpackPlayers(pasted);
    if (!found) return setResult(t("parent.moveBad"));
    if (found.version > SAVE_VERSION) return setResult(t("parent.moveNewer"));
    const players =
      found.version < SAVE_VERSION ? upgradePlayers(found.players, found.version) : found.players;
    setResult(t("parent.moveDone", { ...bringPlayers(players) }));
    setPasted("");
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
        <Text style={styles.h1}>{t("parent.move")}</Text>
        <Text style={styles.body}>{t("parent.moveWhat")}</Text>
        {profiles.length > 0 && (
          <PaperCard>
            <View style={styles.card}>
              <Text style={styles.h2}>{t("parent.moveFrom")}</Text>
              <Text style={styles.body}>{t("parent.moveFromHow")}</Text>
              <BigButton
                onPress={() => void copy()}
                label={t("parent.moveCopy")}
                size={64}
                color={colors.gold}
                testID="move-copy"
              />
              {copied && (
                <Text style={styles.body} testID={`copied-${copied}`}>
                  {t(copied === "yes" ? "parent.moveCopied" : "parent.moveNotCopied")}
                </Text>
              )}
              {copied && (
                // Always there to copy by hand: a browser can say it copied when it was blocked.
                <TextInput
                  value={code}
                  multiline
                  selectTextOnFocus
                  style={styles.code}
                  testID="move-code"
                />
              )}
            </View>
          </PaperCard>
        )}
        <PaperCard>
          <View style={styles.card}>
            <Text style={styles.h2}>{t("parent.moveTo")}</Text>
            <TextInput
              value={pasted}
              onChangeText={(text) => {
                setPasted(text);
                setResult("");
              }}
              placeholder={t("parent.movePaste")}
              multiline
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              style={styles.code}
              testID="move-paste"
            />
            <BigButton
              onPress={bring}
              label={t("parent.moveBring")}
              size={64}
              color={colors.gold}
              disabled={!pasted.trim()}
              testID="move-bring"
            />
          </View>
        </PaperCard>
      </ScrollView>
      {Boolean(result) && (
        <Text style={styles.body} testID="move-result">
          {result}
        </Text>
      )}
      <BigButton
        onPress={() => router.dismissTo("/")}
        label={t("parent.done")}
        size={64}
        color={colors.teal}
        testID="move-done"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.md, paddingRight: space.sm, paddingBottom: space.md },
  card: { padding: space.md, gap: space.sm },
  h1: { fontFamily: fonts.latin, fontSize: 28, color: colors.ink },
  h2: { fontFamily: fonts.latin, fontSize: 20, color: colors.ink },
  body: { fontFamily: fonts.latinRegular, fontSize: 17, color: colors.ink },
  code: {
    height: 84,
    padding: space.sm,
    borderWidth: 2,
    borderColor: colors.inkSoft,
    borderRadius: 12,
    fontSize: 16,
    color: colors.ink,
    textAlignVertical: "top",
  },
});
