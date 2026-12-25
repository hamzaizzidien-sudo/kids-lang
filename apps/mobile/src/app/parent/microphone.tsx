import { BigButton, MicIcon, PaperCard, colors, fonts, space } from "@kids-lang/ui";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Screen } from "../../lib/Screen";
import { useApp } from "../../lib/store";
import { askForMicrophone } from "../../lib/useVoice";

/** A grown-up decides whether the app may listen, before any child is asked to speak. */
export default function Microphone() {
  const { t } = useTranslation();
  const setMicrophone = useApp((s) => s.setMicrophone);
  const [refused, setRefused] = useState(false);
  const [asking, setAsking] = useState(false);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const turnOn = async () => {
    setAsking(true);
    const granted = await askForMicrophone();
    setAsking(false);
    setMicrophone(granted);
    setRefused(!granted);
    if (granted) leave();
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.icon}>
          <MicIcon size={52} color={colors.teal} />
        </View>
        <Text style={styles.h1}>{t("parent.micTitle")}</Text>
        <PaperCard>
          <View style={styles.card}>
            <Text style={styles.body}>{t("parent.micWhat")}</Text>
            <Text style={styles.body}>{t("parent.micPrivate")}</Text>
            <Text style={styles.body}>{t("parent.micNotJudged")}</Text>
          </View>
        </PaperCard>
        {refused && (
          <Text style={styles.body} testID="mic-refused">
            {t("parent.micRefused")}
          </Text>
        )}
      </ScrollView>
      <BigButton
        onPress={() => void turnOn()}
        disabled={asking}
        label={t("parent.micTurnOn")}
        size={64}
        color={colors.gold}
        testID="mic-on"
      />
      <BigButton
        onPress={() => {
          setMicrophone(false);
          leave();
        }}
        label={t("parent.micNotNow")}
        size={64}
        testID="mic-off"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.md },
  icon: { alignItems: "center" },
  h1: { fontFamily: fonts.latin, fontSize: 28, color: colors.ink, textAlign: "center" },
  card: { padding: space.md, gap: space.sm },
  body: { fontFamily: fonts.latinRegular, fontSize: 17, color: colors.ink },
});
