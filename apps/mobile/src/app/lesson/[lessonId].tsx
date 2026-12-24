import type { CharacterId, ConceptId, Lesson } from "@kids-lang/content-schema";
import { PaperCharacter, type CharacterController } from "@kids-lang/characters";
import {
  answer,
  createSession,
  type Choice,
  type ExerciseView,
  type Session,
  type WordView,
} from "@kids-lang/engine";
import {
  HoldToExit,
  ReplayAudioButton,
  SpeechBubble,
  SpokenLine,
  colors,
  space,
} from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import {
  SMOOTH_FOLD,
  getPack,
  getProfile,
  lessons,
  speechLocale,
  wordsBefore,
} from "../../content";
import { HideAndSeek, Meet, PaperPairs, WhatsMissing, WhoSaidIt } from "../../lesson/activities";
import { DragMatch, ListenTap, SayIt } from "../../lesson/exercises";
import { Word } from "../../lesson/Word";
import { audio, ttsRef } from "../../lib/audio";
import { Screen } from "../../lib/Screen";
import { learningFor, useActiveProfile, useApp } from "../../lib/store";

const NEXT_DELAY_MS = 900;
const LISTEN_MS = 1800;
/** What's missing? shows every picture at least this long, even if speech is unavailable. */
const LOOK_MS = 2000;

/** Lesson player. Wrong answers never end the lesson; leaving needs a hold (CLAUDE.md §9). */
export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const profile = useActiveProfile();
  const lesson = lessonId === SMOOTH_FOLD.id ? SMOOTH_FOLD : lessons.get(lessonId);
  if (!profile?.lang || !lesson) return <Redirect href="/world" />;
  return <LessonPlayer key={lessonId} lesson={lesson} lang={profile.lang} />;
}

function LessonPlayer({ lesson, lang }: { lesson: Lesson; lang: string }) {
  const { t } = useTranslation();
  const profile = useActiveProfile()!;
  const finishLesson = useApp((s) => s.finishLesson);
  const pack = getPack(lang);
  const captions = useApp((s) => s.captions);
  const band = getProfile(profile.ageBand);
  // Words on screen are for the grown-up, so they can show at an age that can't read yet.
  const ageBand = { ...band, showText: band.showText || captions };

  const [session, setSession] = useState<Session>(() => {
    const { progress, lastOpener } = learningFor(profile, lang);
    const met = wordsBefore(lesson);
    return createSession(ageBand, lesson, pack, progress, { seed: Date.now(), met, lastOpener });
  });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kikoVisible, setKikoVisible] = useState(false);
  const [listening, setListening] = useState(false);
  const [foldedAway, setFoldedAway] = useState(false);
  const narrator = useRef<CharacterController>(null);
  const kiko = useRef<CharacterController>(null);
  /** Who said it? puts its two speakers in the activity itself. */
  const cast = useRef(new Map<CharacterId, CharacterController>());
  const alive = useRef(true);

  const state = session.current;
  const view = state?.view;
  const speak = useCallback((line: string, who = "guide") => ttsRef(line, "en-GB", who), []);

  // Preload every clip the session needs before it starts (CLAUDE.md §2).
  useEffect(() => {
    alive.current = true;
    audio.registerPack(pack, speechLocale(pack));
    void audio
      .preload(session.exercises.flatMap(clipsFor))
      .then(() => alive.current && setReady(true));
    return () => {
      alive.current = false;
      audio.stop();
    };
    // Once per lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** The character who leads this exercise. */
  const lead = (v: ExerciseView) =>
    v.template === "whoSaidIt" ? cast.current.get(v.answer) : (narrator.current ?? undefined);

  /** Says the target-language part again, for a replay or a gentle retry. */
  const sayWords = async (v: ExerciseView) => {
    if ("prompt" in v) await narrator.current?.talk(v.prompt.audio);
    if (v.template !== "whoSaidIt") return;
    for (const { character, word } of v.sayings) {
      if (!alive.current) return;
      await cast.current.get(character)?.talk(word.audio);
    }
  };

  const prompt = useCallback(
    async (v: ExerciseView) => {
      const n = narrator.current;
      const say = async (key: string) => n?.talk(speak(t(`lesson.${key}`), v.speaker));
      if (!alive.current) return;
      n?.setMood("wave");
      switch (v.template) {
        case "whoSaidIt":
          await sayWords(v);
          if (alive.current) await audio.play(speak(t("lesson.whoSaidIt")));
          return;
        case "whatsMissing":
          await Promise.all([say("whatsMissingLook"), wait(LOOK_MS)]);
          if (!alive.current) return;
          setFoldedAway(true);
          await say("whatsMissing");
          break;
        case "meet":
          await say("meet");
          await sayWords(v);
          await wait(400);
          if (alive.current) await sayWords(v);
          break;
        case "sayIt":
          await say("sayIt");
          await sayWords(v);
          await say("sayItTurn");
          break;
        default:
          await say(v.template);
          await sayWords(v);
      }
      if (alive.current) n?.setMood("listening");
    },
    [speak, t],
  );

  // Speak each new exercise once the narrator has unfolded.
  const index = session.index;
  useEffect(() => {
    setFoldedAway(false);
    if (!ready || !view) return;
    const timer = setTimeout(() => void prompt(view), 1300);
    return () => clearTimeout(timer);
    // Only when the exercise changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, index]);

  const respond = async (choice: Choice) => {
    if (busy || !state) return;
    setBusy(true);
    audio.stop();
    const result = answer(session, choice);
    try {
      if (result.feedback === "carry-on") {
        setSession(result.next);
      } else if (result.correct) {
        setKikoVisible(false);
        const praise = t("lesson.correct") as unknown as string[];
        const line = praise[result.next.index % praise.length]!;
        const moved = result.next.index !== session.index || result.next.complete;
        if (!moved) {
          // One word matched, more to go.
          setSession(result.next);
          narrator.current?.tapReaction();
          return;
        }
        await Promise.all([
          lead(state.view)?.celebrate(),
          lead(state.view)?.talk(speak(line, state.view.speaker)),
        ]);
        await wait(NEXT_DELAY_MS);
        if (!alive.current) return;
        if (result.next.complete) return finish(result.next);
        setSession(result.next);
      } else {
        // Gentle retry: Kiko does oops, the right item wiggles, and the prompt repeats.
        setSession(result.next);
        setKikoVisible(true);
        await wait(250);
        await Promise.all([
          kiko.current?.oops(),
          kiko.current?.talk(speak(t("lesson.oops"), "silly")),
        ]);
        await sayWords(state.view);
        narrator.current?.setMood("listening");
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const finish = (done: Session) => {
    const onPath = lesson.id !== SMOOTH_FOLD.id;
    const firstTime = onPath && !learningFor(profile, lang).completedLessons.includes(lesson.id);
    finishLesson({
      lessonId: onPath ? lesson.id : undefined,
      progress: done.progress,
      sticker: done.reward.sticker,
      opener: done.opener,
    });
    router.replace({
      pathname: "/reward",
      params: { sticker: done.reward.sticker ?? "", crease: firstTime ? lesson.id : "" },
    });
  };

  const sayIt = async () => {
    // PLACEHOLDER: on-device speech recognition comes with a dev build. Nothing is recorded:
    // the child's attempt is rewarded either way (CLAUDE.md §8).
    setListening(true);
    narrator.current?.setMood("listening");
    await wait(LISTEN_MS);
    setListening(false);
    if (alive.current) await respond({ type: "say" });
  };

  const playWord = (w: WordView) => void narrator.current?.talk(w.audio);
  const tap = (conceptId: ConceptId) => void respond({ type: "tap", conceptId });
  const drop = (word: ConceptId, picture: ConceptId) =>
    void respond({ type: "drop", word, picture });
  const progress = useMemo(() => session.exercises.map((_, i) => i < session.index), [session]);

  if (!view || !state) return null;
  const common = { disabled: busy || !ready, lang };
  const replay = () => !busy && void prompt(view);
  const line = kikoVisible
    ? t("lesson.oops")
    : view.template === "whatsMissing" && !foldedAway
      ? t("lesson.whatsMissingLook")
      : t(`lesson.${view.template}`);
  /** The word being asked for. Activities that show their own words don't repeat it here. */
  const asked =
    view.template === "listenTap" ||
    view.template === "shadowMatch" ||
    view.template === "hideAndSeek"
      ? view.prompt
      : undefined;

  return (
    <Screen>
      <View style={styles.top}>
        <HoldToExit onExit={() => router.dismissTo("/world")} label={t("lesson.exit")} />
        <View style={styles.dots}>
          {progress.map((done, i) => (
            <View
              key={i}
              style={[styles.dot, done && styles.dotDone, i === session.index && styles.dotNow]}
            />
          ))}
        </View>
      </View>

      <View style={styles.stage}>
        {view.template !== "whoSaidIt" && (
          <PaperCharacter
            key={view.speaker}
            ref={narrator}
            character={view.speaker}
            mood="wave"
            size={captions ? 112 : 150}
          />
        )}
        {kikoVisible && <PaperCharacter ref={kiko} character="silly" mood="oops" size={86} />}
        {captions ? (
          <SpeechBubble style={styles.bubble} below={view.template === "whoSaidIt" && !kikoVisible}>
            <SpokenLine>{line}</SpokenLine>
            {asked && (
              <Word
                word={asked}
                direction={view.direction}
                lang={lang}
                size={30}
                meaning={state.mistakes > 0}
              />
            )}
            <ReplayAudioButton size={64} onPress={replay} />
          </SpeechBubble>
        ) : (
          <ReplayAudioButton onPress={replay} />
        )}
      </View>

      <View style={styles.exercise}>
        {view.template === "meet" && (
          <Meet
            {...common}
            key={index}
            state={{ ...state, view }}
            onNext={() => void respond({ type: "next" })}
          />
        )}
        {(view.template === "listenTap" || view.template === "shadowMatch") && (
          <ListenTap {...common} state={{ ...state, view }} onTap={tap} />
        )}
        {view.template === "hideAndSeek" && (
          <HideAndSeek {...common} state={{ ...state, view }} onTap={tap} />
        )}
        {view.template === "whoSaidIt" && (
          <WhoSaidIt
            {...common}
            state={{ ...state, view }}
            cast={cast.current}
            onPick={(character) => void respond({ type: "character", character })}
          />
        )}
        {view.template === "whatsMissing" && (
          <WhatsMissing
            {...common}
            state={{ ...state, view }}
            foldedAway={foldedAway}
            playWord={playWord}
            onDrop={drop}
          />
        )}
        {view.template === "paperPairs" && (
          <PaperPairs
            {...common}
            state={{ ...state, view }}
            playWord={playWord}
            onPair={(keys) => void respond({ type: "pair", keys })}
          />
        )}
        {view.template === "dragMatch" && (
          <DragMatch {...common} state={{ ...state, view }} playWord={playWord} onDrop={drop} />
        )}
        {view.template === "sayIt" && (
          <SayIt
            {...common}
            state={{ ...state, view }}
            onSay={() => void sayIt()}
            listening={listening}
          />
        )}
      </View>
    </Screen>
  );
}

function clipsFor(v: ExerciseView): string[] {
  if ("prompt" in v) return [v.prompt.audio];
  if (v.template === "whoSaidIt") return v.sayings.map((s) => s.word.audio);
  if (v.template === "paperPairs") return v.cards.map((c) => c.word.audio);
  return v.words.map((w) => w.audio);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  dots: { flexDirection: "row", gap: space.sm, flex: 1, justifyContent: "center" },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.card,
    transform: [{ rotate: "45deg" }],
  },
  dotDone: { backgroundColor: colors.teal },
  dotNow: { backgroundColor: colors.gold },
  stage: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 190,
  },
  bubble: { flex: 1 },
  exercise: { flex: 1, justifyContent: "center" },
});
