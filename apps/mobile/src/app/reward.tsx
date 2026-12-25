import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import { castFor } from "@kids-lang/engine";
import { NextBar, SpeechBubble, SpokenLine, colors, space } from "@kids-lang/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { ConceptPicture } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Fit } from "../lib/Fit";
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

  // Zuzu the rabbit steps aside if the sticker is a rabbit.
  const cheer = castFor(["cheerleader", "explorer"], sticker ? [sticker] : []);

  useEffect(() => {
    if (!saidBye) audio.effect("sticker");
    const [who, line, voice] = saidBye
      ? ([mina, t("reward.goodbye"), "calm"] as const)
      : ([zuzu, t("reward.sticker"), cheer] as const);
    const timer = setTimeout(() => {
      if (!saidBye) void who.current?.celebrate();
      void who.current?.talk(lineRef(line, voice));
    }, 900);
    return () => clearTimeout(timer);
  }, [saidBye, cheer, t]);

  const next = () =>
    saidBye
      ? router.dismissTo({ pathname: "/world", params: crease ? { crease } : {} })
      : setSaidBye(true);

  const caption = (line: string) =>
    captions && (
      <SpeechBubble below>
        <SpokenLine size={22}>{line}</SpokenLine>
      </SpeechBubble>
    );

  return (
    <Screen>
      <Fit>
        <View style={styles.middle}>
          {!saidBye && sticker ? (
            <>
              {caption(t("reward.sticker"))}
              <PaperCharacter ref={zuzu} character={cheer} mood="celebrating" size={170} />
              <Animated.View entering={ZoomIn.springify()}>
                <ConceptPicture conceptId={sticker} size={170} color={colors.gold} />
              </Animated.View>
            </>
          ) : (
            <>
              {caption(t("reward.goodbye"))}
              <PaperCharacter ref={mina} character="calm" mood="wave" size={210} />
            </>
          )}
        </View>
      </Fit>
      <NextBar
        onPress={next}
        label={t(saidBye ? "reward.home" : "reward.next")}
        showLabel={captions}
        testID={saidBye ? "reward-home" : "reward-next"}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center", gap: space.lg },
});
