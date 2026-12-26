import { BigButton, MicIcon, PaperCard, SpeakerIcon, colors, fonts, space } from "@kids-lang/ui";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Strips } from "../../lesson/exercises";
import { Screen } from "../../lib/Screen";
import { audio } from "../../lib/audio";
import { useApp } from "../../lib/store";
import { askForMicrophone, useVoice } from "../../lib/useVoice";

type Trying = "try" | "listening" | "playing" | "works" | "quiet";
const SAYS = {
  try: "parent.micTry",
  listening: "parent.micListening",
  playing: "parent.micPlaying",
  works: "parent.micWorks",
  quiet: "parent.micQuiet",
} as const satisfies Record<Trying, string>;

/**
 * A grown-up decides whether the app may listen, before any child is asked to speak. Then they try
 * it, so they know it works.
 */
export default function Microphone() {
  const { t } = useTranslation();
  const { microphone, setMicrophone } = useApp();
  const voice = useVoice();
  const [refused, setRefused] = useState(false);
  const [asking, setAsking] = useState(false);
  /** Unset while the microphone is off. */
  const [trying, setTrying] = useState<Trying | undefined>(microphone ? "try" : undefined);

  const leave = () => {
    audio.stop();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const refuse = () => {
    setMicrophone(false);
    setTrying(undefined);
    setRefused(true);
  };
  const turnOn = async () => {
    setAsking(true);
    setRefused(false);
    // Kept first: a browser may reload the page once it's allowed.
    setMicrophone(true);
    const granted = await askForMicrophone();
    setAsking(false);
    if (granted) setTrying("try");
    else refuse();
  };
  const tryIt = async () => {
    if (trying === "listening") return voice.done();
    if (trying === "playing") return;
    audio.stop();
    setTrying("listening");
    const heard = await voice.listen(() => undefined);
    if (heard.kind === "stopped") return;
    if (heard.kind === "off") return refuse();
    if (heard.kind === "quiet") return setTrying("quiet");
    setTrying("playing");
    await audio.playRecording(heard.uri);
    voice.forget(heard.uri);
    setTrying("works");
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.page}>
        {!trying && (
          <View style={styles.icon}>
            <MicIcon size={52} color={colors.teal} />
          </View>
        )}
        <Text style={styles.h1}>{t("parent.micTitle")}</Text>
        {trying ? (
          <>
            <Text style={[styles.body, styles.says]} testID={`mic-says-${trying}`}>
              {t(SAYS[trying])}
            </Text>
            <View style={styles.voice}>
              <Strips level={voice.level} on={trying === "listening"} />
              <BigButton
                onPress={() => void tryIt()}
                label={t("parent.micTry")}
                size={92}
                color={trying === "listening" ? colors.gold : colors.coral}
                testID="mic-try"
              >
                {trying === "playing" ? (
                  <SpeakerIcon size={54} color={colors.ink} />
                ) : (
                  <MicIcon size={54} color={colors.ink} />
                )}
              </BigButton>
              <Strips level={voice.level} on={trying === "listening"} mirrored />
            </View>
          </>
        ) : (
          <PaperCard>
            <View style={styles.card}>
              {refused ? (
                // On its own, so it can't be missed at the end of a long page.
                <Text style={[styles.body, styles.says]} testID="mic-refused">
                  {t("parent.micRefused")}
                </Text>
              ) : (
                <>
                  <Text style={styles.body}>{t("parent.micWhat")}</Text>
                  <Text style={styles.body}>{t("parent.micPrivate")}</Text>
                  <Text style={styles.body}>{t("parent.micNotJudged")}</Text>
                </>
              )}
            </View>
          </PaperCard>
        )}
      </ScrollView>
      {trying ? (
        <>
          <BigButton
            onPress={leave}
            label={t("parent.micDone")}
            size={64}
            color={colors.gold}
            testID="mic-done"
          />
          <BigButton
            onPress={() => {
              voice.cancel();
              setMicrophone(false);
              setTrying(undefined);
            }}
            label={t("parent.micTurnOff")}
            size={64}
            testID="mic-stop"
          />
        </>
      ) : (
        <>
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
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.md },
  says: { textAlign: "center", fontSize: 19 },
  voice: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: space.md },
  icon: { alignItems: "center" },
  h1: { fontFamily: fonts.latin, fontSize: 28, color: colors.ink, textAlign: "center" },
  card: { padding: space.md, gap: space.sm },
  body: { fontFamily: fonts.latinRegular, fontSize: 17, color: colors.ink },
});
