import {
  Chatterbox,
  PaperCharacter,
  type CharacterController,
  type ChatterboxController,
} from "@kids-lang/characters";
import type { StoryPage } from "@kids-lang/content-schema";
import {
  NextBar,
  ReplayAudioButton,
  SpeechBubble,
  SpokenLine,
  TargetText,
  colors,
  space,
} from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import { getPack, paperScenes, stories } from "../content";
import { MovingScene } from "../content/LivingArt";
import { audio, lineRef, type Effect } from "../lib/audio";
import { UI_LANGUAGE } from "../lib/i18n";
import { Screen } from "../lib/Screen";
import { useActiveProfile, useApp } from "../lib/store";

/** The picture gets a head start on the voice. */
const TALK_AFTER_MS = 500;
/** A breath before the next picture. */
const TURN_AFTER_MS = 900;
/** What's under the picture: who's telling it, the button, and the space between. */
const UNDER = 330;
const BIGGEST = 560;

type Params = {
  /** Scenes to tell, in order. */
  ids?: string;
  /** The lesson that comes next. Without one, it's back to where the child was. */
  lesson?: string;
  /** Only looking: nothing is remembered. */
  look?: string;
};

/**
 * The story behind the course, told like a short film: the pictures of a scene follow each other,
 * and Next jumps ahead. It waits on the last picture until the child moves on.
 */
export default function StoryScreen() {
  const { ids = "", lesson, look } = useLocalSearchParams<Params>();
  const profile = useActiveProfile();
  const tellStory = useApp((s) => s.tellStory);
  const [scenes] = useState(() =>
    ids.split(",").flatMap((id) => stories.find((s) => s.id === id) ?? []),
  );
  const [at, setAt] = useState({ scene: 0, page: 0 });
  const scene = scenes[at.scene];
  const page = scene?.pages[at.page];
  if (!profile?.lang || !scene || !page) return <Redirect href="/world" />;

  const last = at.page === scene.pages.length - 1;
  const onNext = () => {
    if (!last) return setAt({ ...at, page: at.page + 1 });
    if (!look) tellStory(scene.id);
    if (at.scene < scenes.length - 1) return setAt({ scene: at.scene + 1, page: 0 });
    if (lesson) {
      router.replace({ pathname: "/lesson/[lessonId]", params: { lessonId: lesson } });
    } else {
      router.back();
    }
  };
  return (
    <Page
      key={`${scene.id}-${at.page}`}
      page={page}
      teller={scene.teller}
      first={at.page === 0}
      lang={profile.lang}
      onNext={onNext}
      onEnd={last ? undefined : onNext}
    />
  );
}

function Page({
  page,
  teller,
  first,
  lang,
  onNext,
  onEnd,
}: {
  page: StoryPage;
  teller: Parameters<typeof PaperCharacter>[0]["character"];
  first: boolean;
  lang: string;
  onNext: () => void;
  /** The picture has been told. Left out on the last one, which waits for the child. */
  onEnd?: () => void;
}) {
  const { t } = useTranslation();
  const { width, height } = useWindowDimensions();
  const captions = useApp((s) => s.captions);
  const [take, setTake] = useState(0);
  const [saidWord, setSaidWord] = useState(false);
  const host = useRef<CharacterController>(null);
  const chatterbox = useRef<ChatterboxController>(null);
  const scene = paperScenes[page.art]!;
  const line = page.line[UI_LANGUAGE] ?? "";
  const pack = getPack(lang);
  const word = page.word && pack.lexemes[page.word];
  const size = Math.min(width - space.md * 2, height - UNDER, BIGGEST);

  useEffect(() => {
    let gone = false;
    const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
    const timers = page.sounds.map(({ name, at }) =>
      setTimeout(() => audio.effect(name as Effect), at * 1000),
    );
    const tell = async () => {
      await wait(TALK_AFTER_MS);
      if (gone) return;
      await host.current?.talk(lineRef(line, teller));
      if (gone || !word) return;
      setSaidWord(true);
      if (word.audio.chatterbox) await chatterbox.current?.say(word.audio.chatterbox);
    };
    // The next picture waits for both the voice and the movement to finish.
    void Promise.all([tell(), wait(scene.seconds * 1000)])
      .then(() => wait(TURN_AFTER_MS))
      .then(() => {
        if (!gone) onEnd?.();
      });
    return () => {
      gone = true;
      timers.forEach(clearTimeout);
      audio.stop();
    };
    // Once for each telling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [take]);

  const again = () => {
    setSaidWord(false);
    setTake((n) => n + 1);
  };

  return (
    <Screen>
      <View style={styles.middle}>
        <Pressable onPress={again} accessibilityLabel={line} style={styles.frame} testID="picture">
          <View key={take} style={[styles.stage, { width: size, height: size }]}>
            <MovingScene scene={scene} size={size} loop={page.loop} />
            {page.cast.map(({ who, mood, x, y, size: share, after }) => {
              const wide = (share / 100) * size;
              return (
                <View
                  key={who}
                  pointerEvents="none"
                  style={{
                    position: "absolute",
                    left: (x / 100) * size - wide / 2,
                    bottom: size - (y / 100) * size,
                  }}
                >
                  <PaperCharacter
                    character={who}
                    mood={mood}
                    size={wide}
                    appearDelaySec={after}
                    interactive={false}
                  />
                </View>
              );
            })}
          </View>
        </Pressable>
        <View style={styles.telling}>
          <PaperCharacter
            ref={host}
            character={teller}
            mood="wave"
            size={86}
            appearOnMount={first}
          />
          {captions && (
            <SpeechBubble style={styles.bubble}>
              <SpokenLine size={18}>{line}</SpokenLine>
            </SpeechBubble>
          )}
          <ReplayAudioButton size={64} onPress={again} />
        </View>
        {page.word && (
          <View style={styles.word} testID="story-word">
            <Chatterbox ref={chatterbox} size={60} />
            {captions && word && (
              <View style={!saidWord && styles.unsaid}>
                <TargetText direction={pack.direction} lang={lang} size={28}>
                  {word.text}
                </TargetText>
              </View>
            )}
          </View>
        )}
      </View>
      <NextBar onPress={onNext} label={t("story.next")} showLabel={captions} testID="story-next" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  // From the top, so the picture stays put while the words below it change.
  middle: { flex: 1, alignItems: "center", gap: space.sm },
  frame: { borderWidth: 3, borderColor: colors.ink, borderRadius: 12, backgroundColor: colors.ink },
  stage: { overflow: "hidden", borderRadius: 9 },
  telling: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "stretch",
    justifyContent: "center",
    gap: space.sm,
  },
  bubble: { flexShrink: 1 },
  word: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.md },
  unsaid: { opacity: 0 },
});
