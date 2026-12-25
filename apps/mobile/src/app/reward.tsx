import {
  Chatterbox,
  PaperCharacter,
  type CharacterController,
  type ChatterboxController,
} from "@kids-lang/characters";
import { SPECIES, type CharacterId, type ConceptId } from "@kids-lang/content-schema";
import { castFor } from "@kids-lang/engine";
import { NextBar, SpeechBubble, SpokenLine, TargetText, colors, space } from "@kids-lang/ui";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { findLesson, getPack, wordsBefore } from "../content";
import { ConceptPicture, meaningOf } from "../content/art";
import { audio, lineRef } from "../lib/audio";
import { Confetti } from "../lib/Confetti";
import { Fit } from "../lib/Fit";
import { Screen } from "../lib/Screen";
import { useActiveProfile, useApp } from "../lib/store";
import { CARD_GAP, useCardSize } from "../lib/useCardSize";

const CHEERERS: CharacterId[] = ["cheerleader", "silly", "explorer", "calm"];
type Params = { lesson?: string; sticker?: string; crease?: string };

/**
 * End of lesson: a sticker, then everyone celebrates what the child can now say. The world update
 * is the crease itself, which the child makes back on the map (CLAUDE.md §9).
 */
export default function Reward() {
  // `crease` is only set the first time a lesson is finished.
  const { lesson, sticker, crease } = useLocalSearchParams<Params>();
  const profile = useActiveProfile();
  const [party, setParty] = useState(!sticker);
  const toMap = () => router.dismissTo({ pathname: "/world", params: crease ? { crease } : {} });
  if (!party && sticker) return <Sticker conceptId={sticker} onNext={() => setParty(true)} />;
  return <Party words={wordsOf(lesson)} lang={profile?.lang} onNext={toMap} />;
}

/** What the lesson was about: its new words, or the latest ones if it was practice. */
function wordsOf(lessonId = ""): ConceptId[] {
  const lesson = findLesson(lessonId);
  if (!lesson) return [];
  return lesson.teaches.length ? lesson.teaches.slice(0, 3) : wordsBefore(lesson).slice(-3);
}

function Sticker({ conceptId, onNext }: { conceptId: ConceptId; onNext: () => void }) {
  const { t } = useTranslation();
  const captions = useApp((s) => s.captions);
  const zuzu = useRef<CharacterController>(null);
  // Zuzu the rabbit steps aside if the sticker is a rabbit.
  const cheer = castFor(["cheerleader", "explorer"], [conceptId]);

  useEffect(() => {
    audio.effect("sticker");
    const timer = setTimeout(() => {
      void zuzu.current?.celebrate();
      void zuzu.current?.talk(lineRef(t("reward.sticker"), cheer));
    }, 900);
    return () => clearTimeout(timer);
  }, [cheer, t]);

  return (
    <Screen>
      <Fit>
        <View style={styles.middle}>
          {captions && (
            <SpeechBubble below>
              <SpokenLine size={22}>{t("reward.sticker")}</SpokenLine>
            </SpeechBubble>
          )}
          <PaperCharacter ref={zuzu} character={cheer} mood="celebrating" size={170} />
          <Animated.View entering={ZoomIn.springify()}>
            <ConceptPicture conceptId={conceptId} size={170} color={colors.gold} />
          </Animated.View>
        </View>
      </Fit>
      <NextBar
        onPress={onNext}
        label={t("reward.next")}
        showLabel={captions}
        testID="reward-next"
      />
    </Screen>
  );
}

function Party({ words, lang, onNext }: { words: ConceptId[]; lang?: string; onNext: () => void }) {
  const { t } = useTranslation();
  const captions = useApp((s) => s.captions);
  const card = useCardSize();
  const pack = lang ? getPack(lang) : undefined;
  const [saying, setSaying] = useState<ConceptId>();
  const crowd = useRef(new Map<CharacterId, CharacterController>());
  const chatterbox = useRef<ChatterboxController>(null);
  const alive = useRef(true);
  /** Goes up when the child taps a word, so the roll-call stops there. */
  const turn = useRef(0);

  const line = t("reward.hooray");
  const speaker = castFor(["cheerleader", "explorer"], words);
  // Nobody stands beside a picture of their own animal and calls it something else.
  const cast = CHEERERS.filter((id) => !words.some((w) => w.endsWith(`.${SPECIES[id]}`)));

  const say = async (id: ConceptId) => {
    const word = pack?.lexemes[id]?.audio.chatterbox;
    setSaying(id);
    if (word) await chatterbox.current?.say(word);
  };

  useEffect(() => {
    alive.current = true;
    const mine = turn.current;
    audio.effect("hooray");
    const timer = setTimeout(async () => {
      crowd.current.forEach((c) => void c.celebrate());
      await crowd.current.get(speaker)?.talk(lineRef(line, speaker));
      for (const id of words) {
        if (!alive.current || turn.current !== mine) return;
        await say(id);
      }
      if (alive.current && turn.current === mine) setSaying(undefined);
    }, 2000);
    return () => {
      alive.current = false;
      clearTimeout(timer);
      audio.stop();
    };
    // Once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Screen>
      <Confetti />
      <Fit>
        <View style={styles.middle}>
          {captions && (
            <SpeechBubble below>
              <SpokenLine size={22}>{line}</SpokenLine>
            </SpeechBubble>
          )}
          <View style={styles.crowd}>
            {cast.map((id, i) => (
              <PaperCharacter
                key={id}
                ref={(c) => {
                  if (c) crowd.current.set(id, c);
                  else crowd.current.delete(id);
                }}
                character={id}
                mood="celebrating"
                size={id === speaker ? 112 : 78}
                appearDelaySec={i * 0.12}
              />
            ))}
          </View>
          <Chatterbox ref={chatterbox} size={76} />
          <View style={styles.words}>
            {words.map((id) => (
              <Pressable
                key={id}
                onPress={() => {
                  turn.current++;
                  audio.stop();
                  void say(id);
                }}
                accessibilityRole="button"
                accessibilityLabel={meaningOf(id)}
                style={styles.word}
                testID={`can-say-${id}`}
              >
                <ConceptPicture
                  conceptId={id}
                  size={card}
                  color={saying === id ? colors.gold : colors.card}
                />
                {captions && pack && (
                  <TargetText direction={pack.direction} lang={pack.lang} size={19}>
                    {pack.lexemes[id]?.text ?? ""}
                  </TargetText>
                )}
              </Pressable>
            ))}
          </View>
        </View>
      </Fit>
      <NextBar
        onPress={onNext}
        label={t("reward.home")}
        showLabel={captions}
        testID="reward-home"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center", gap: space.md },
  crowd: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center" },
  words: { flexDirection: "row", justifyContent: "center", gap: CARD_GAP },
  word: { alignItems: "center", gap: space.xs, maxWidth: 116 },
});
