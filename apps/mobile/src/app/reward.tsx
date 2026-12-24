import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import { BigButton, MapIcon, SpeechBubble, SpokenLine, colors, space } from "@kids-lang/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { ConceptPicture } from "../content/art";
import { ttsRef } from "../lib/audio";
import { Screen } from "../lib/Screen";
import { useApp } from "../lib/store";

/**
 * End of lesson: a sticker, then Mina says goodbye. The world update is the crease itself, which
 * the child makes back on the map (CLAUDE.md §9).
 */
export default function Reward() {
  const { t } = useTranslation();
  // `crease` is only set the first time a lesson is finished.
  const { sticker, crease } = useLocalSearchParams<{ sticker?: string; crease?: string }>();
  const captions = useApp((s) => s.captions);
  const [saidBye, setSaidBye] = useState(!sticker);
  const zuzu = useRef<CharacterController>(null);
  const mina = useRef<CharacterController>(null);

  useEffect(() => {
    let alive = true;
    const run = async () => {
      await wait(900);
      if (sticker) {
        await Promise.all([
          zuzu.current?.celebrate(),
          zuzu.current?.talk(ttsRef(t("reward.sticker"), "en-GB", "cheerleader")),
        ]);
        await wait(MIN_STEP_MS);
        if (!alive) return;
        setSaidBye(true);
        await wait(1300);
      }
      await mina.current?.talk(ttsRef(t("reward.goodbye"), "en-GB", "calm"));
    };
    void run();
    return () => {
      alive = false;
    };
    // Plays once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const caption = (line: string) =>
    captions && (
      <SpeechBubble below>
        <SpokenLine size={22}>{line}</SpokenLine>
      </SpeechBubble>
    );

  return (
    <Screen center>
      {!saidBye && sticker ? (
        <>
          {caption(t("reward.sticker"))}
          <PaperCharacter ref={zuzu} character="cheerleader" mood="celebrating" size={170} />
          <Animated.View entering={ZoomIn.springify()}>
            <ConceptPicture conceptId={sticker} size={160} color={colors.gold} />
          </Animated.View>
        </>
      ) : (
        <View style={styles.goodbye}>
          {caption(t("reward.goodbye"))}
          <PaperCharacter ref={mina} character="calm" mood="wave" size={190} />
          <BigButton
            onPress={() =>
              router.dismissTo({ pathname: "/world", params: crease ? { crease } : {} })
            }
            label={t("reward.home")}
            size={96}
            color={colors.teal}
            testID="reward-home"
          >
            <MapIcon size={52} color={colors.card} />
          </BigButton>
        </View>
      )}
    </Screen>
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
// The sticker stays on screen at least this long, even if speech is quick or unavailable.
const MIN_STEP_MS = 2200;

const styles = StyleSheet.create({
  goodbye: { alignItems: "center", gap: space.lg },
});
