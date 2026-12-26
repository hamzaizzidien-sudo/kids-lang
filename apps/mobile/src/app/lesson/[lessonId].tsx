import type { ConceptId, Lesson } from "@kids-lang/content-schema";
import {
  Chatterbox,
  PaperCharacter,
  type CharacterController,
  type ChatterboxController,
} from "@kids-lang/characters";
import {
  answer,
  gameWords,
  castFor,
  createSession,
  wordsIn,
  type Choice,
  type ExerciseState,
  type ExerciseView,
  type Session,
  type Side,
  type WordView,
} from "@kids-lang/engine";
import {
  HoldToExit,
  NextBar,
  ReplayAudioButton,
  SpeechBubble,
  SpokenLine,
  colors,
  space,
} from "@kids-lang/ui";
import { Redirect, router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import {
  SMOOTH_FOLD,
  getPack,
  findLesson,
  getProfile,
  concepts,
  packs,
  sayings,
  speechLocale,
  units,
  wordsBefore,
} from "../../content";
import { conceptOf, introOf } from "../../content/art";
import {
  HideAndSeek,
  Meet,
  PaperPairs,
  WhatsMissing,
  WhoSaidIt,
  type Folding,
} from "../../lesson/activities";
import { useVoice } from "../../lib/useVoice";
import { FOLD_AWAY_MS, SECOND_FOLD_MS } from "../../lesson/FoldingCard";
import { DragMatch, ListenTap, SayIt, type Speaking } from "../../lesson/exercises";
import { FittedWord } from "../../lesson/Word";
import { audio, lineRef } from "../../lib/audio";
import { UI_LANGUAGE } from "../../lib/i18n";
import { inLanguage, introLines, introducer, lineFile, linesFor } from "../../lib/lines";
import { Fit } from "../../lib/Fit";
import { Screen } from "../../lib/Screen";
import { learningFor, useActiveProfile, useApp } from "../../lib/store";

/** Who helps after a slip, first choice first. */
const JOKERS = ["silly", "calm"] as const;
/** Loaded before the lesson starts, so nobody pauses before speaking. */
const lessonLines = Object.entries(linesFor(concepts.values(), packs.values())).flatMap(
  ([who, lines]) => (who === "explorer" ? [] : lines.map((line) => lineFile(line, who))),
);
const CHIME_MS = 550;
/** What's missing? shows every picture at least this long, even if speech is unavailable. */
const LOOK_MS = 2000;

/** Where a lesson comes in its topic, from 0. */
const placeOf = ({ id, unitId }: Lesson) =>
  units.find((u) => u.id === unitId)?.lessons.findIndex((l) => l.id === id);

/** Lesson player. Wrong answers never end the lesson; leaving needs a hold (CLAUDE.md §9). */
export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  const profile = useActiveProfile();
  const lesson = findLesson(lessonId);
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
    const { progress, lastOpener, stickers } = learningFor(profile, lang);
    const met = wordsBefore(lesson);
    return createSession(ageBand, lesson, pack, progress, {
      seed: Date.now(),
      met,
      sayings,
      lastOpener,
      stickers,
    });
  });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [kikoVisible, setKikoVisible] = useState(false);
  const microphone = useApp((s) => s.microphone);
  const voice = useVoice();
  /** Turned off for this lesson if the microphone doesn't answer. */
  const [micFailed, setMicFailed] = useState(false);
  const micOn = Boolean(microphone) && !micFailed;
  const [speaking, setSpeaking] = useState<Speaking>("ready");
  /** With a grown-up, turning on the microphone, and how often they've come back. */
  const away = useRef(false);
  const [back, setBack] = useState(0);
  /** Nobody was heard, so the child may move on without speaking. */
  const [mayPass, setMayPass] = useState(false);
  const [fold, setFold] = useState<Folding>("flat");
  const reduceMotion = useReducedMotion();
  /** What the host is saying, for the speech bubble. */
  const [caption, setCaption] = useState("");
  const [praised, setPraised] = useState("");
  const narrator = useRef<CharacterController>(null);
  const kiko = useRef<CharacterController>(null);
  /** Says every word in the new language. */
  const chatterbox = useRef<ChatterboxController>(null);
  /** Who said it? has two chatterboxes, in the activity itself. */
  const boxes = useRef(new Map<Side, ChatterboxController>());
  /** The answer is right, and this is where Next goes. */
  const [after, setAfter] = useState<Session>();
  const alive = useRef(true);
  /** One answer at a time, however fast the taps: state alone updates too late to stop a second. */
  const answering = useRef(false);
  /** Set at once, unlike `speaking`, so fast taps can't start it twice. */
  const hearing = useRef(false);
  /** Goes up whenever the lesson moves on, so an older screen's speech stops there. */
  const turn = useRef(0);

  const state = session.current;
  const view = state?.view;
  const speak = useCallback((line: string, who = "guide") => lineRef(line, who), []);

  // Preload every clip the session needs before it starts (CLAUDE.md §2).
  useEffect(() => {
    alive.current = true;
    audio.registerPack(pack, speechLocale(pack));
    const intros = Object.entries(introLines(concepts.values(), [pack])).flatMap(([who, lines]) =>
      lines.map((line) => lineFile(line, who)),
    );
    void audio
      .preload([...session.exercises.flatMap(clipsFor), ...lessonLines, ...intros])
      .then(() => alive.current && setReady(true));
    return () => {
      alive.current = false;
      audio.stop();
    };
    // Once per lesson.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Says the new-language part, first time round, for a replay or for a gentle retry. */
  const sayWords = async (v: ExerciseView, mine: number) => {
    if (!alive.current || turn.current !== mine) return;
    if ("prompt" in v) await chatterbox.current?.say(v.prompt.audio);
    if (v.template !== "whoSaidIt") return;
    for (const { box, word } of v.sayings) {
      if (!alive.current || turn.current !== mine) return;
      await boxes.current.get(box)?.say(word.audio);
    }
  };

  const prompt = useCallback(
    async (v: ExerciseView) => {
      const n = narrator.current;
      const mine = ++turn.current;
      const current = () => alive.current && turn.current === mine;
      const sayLine = async (line: string) => {
        if (!current()) return;
        setCaption(line);
        await n?.talk(speak(line, v.host));
      };
      /** Introduces a word, in whichever voice was chosen for this language. */
      const introduce = async (line: string) => {
        const who = introducer(pack);
        if (who === "guide") return sayLine(line);
        if (!current()) return;
        setCaption(line);
        n?.setMood("listening");
        await chatterbox.current?.say(speak(line, who));
      };
      const say = (key: string) => sayLine(t(`lesson.${key}`));
      const words = async () => {
        await sayWords(v, mine);
      };
      if (!current()) return;
      n?.setMood("wave");
      switch (v.template) {
        case "whoSaidIt":
          await say("whoSaidIt");
          await words();
          await say("whoSaidItPick");
          break;
        case "whatsMissing":
          // Asking again brings the picture back, so the child can watch it fold once more.
          setFold("flat");
          await Promise.all([say("whatsMissingLook"), wait(LOOK_MS)]);
          if (!current()) return;
          if (!reduceMotion) {
            setFold("folding");
            audio.effect("crease");
            await wait(SECOND_FOLD_MS);
            if (!current()) return;
            audio.effect("crease");
            await wait(FOLD_AWAY_MS - SECOND_FOLD_MS);
            if (!current()) return;
          }
          setFold("gone");
          await say("whatsMissing");
          break;
        case "meet":
          // The child's own language first, so the new word has something to mean.
          await introduce(introOf(v.prompt.conceptId));
          await introduce(inLanguage(pack, UI_LANGUAGE));
          await words();
          await wait(400);
          await words();
          break;
        case "sayIt":
          await say("sayIt");
          await words();
          await say(micOn ? "sayItTurn" : "sayItAloud");
          break;
        default:
          await say(lineFor(v));
          await words();
      }
      if (current()) n?.setMood("listening");
    },
    [micOn, pack, reduceMotion, speak, t],
  );

  // Speak each new exercise once the narrator has unfolded.
  const index = session.index;
  useEffect(() => {
    setFold("flat");
    setMayPass(false);
    if (view) setCaption(openingLine(view, t));
    if (!ready || !view) return;
    // A cat meows as its picture unfolds. Only on meeting it: later on, that would give it away.
    const own = view.template === "meet" ? conceptOf(view.prompt.conceptId).sfx : undefined;
    if (own) audio.sound(own);
    const timer = setTimeout(() => void prompt(view), 1300);
    return () => clearTimeout(timer);
    // Only when the exercise changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, index]);

  const respond = async (choice: Choice) => {
    if (answering.current || after || !state) return;
    answering.current = true;
    const mine = ++turn.current;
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
          audio.effect("match");
          narrator.current?.tapReaction();
          return;
        }
        // The child moves on when they're ready: nothing slips away while they're looking at it.
        setPraised(line);
        setAfter(result.next);
        audio.effect("right");
        void narrator.current?.celebrate();
        // The chime rings out before anyone speaks over it.
        await wait(CHIME_MS);
        if (alive.current && turn.current === mine) {
          void narrator.current?.talk(speak(line, state.view.host));
        }
      } else {
        // Gentle retry: Kiko does oops, the right item wiggles, and the prompt repeats.
        setSession(result.next);
        setKikoVisible(true);
        audio.effect("oops");
        await wait(250);
        await Promise.all([
          kiko.current?.oops(),
          kiko.current?.talk(speak(t("lesson.oops"), castFor(JOKERS, wordsIn(state.view)))),
        ]);
        await sayWords(state.view, mine);
        narrator.current?.setMood("listening");
      }
    } finally {
      answering.current = false;
      if (alive.current) setBusy(false);
    }
  };

  /** Next: past a new word, or on from an exercise that's been answered. */
  const moveOn = () => {
    turn.current++;
    audio.stop();
    voice.cancel();
    hearing.current = false;
    setSpeaking("ready");
    if (!after && view?.template === "sayIt") {
      const { next } = answer(session, { type: "say" });
      return next.complete ? finish(next) : setSession(next);
    }
    if (!after) return void respond({ type: "next" });
    if (after.complete) return finish(after);
    setSession(after);
    setAfter(undefined);
  };

  const finish = (done: Session) => {
    const onPath = lesson.id !== SMOOTH_FOLD.id;
    const firstTime = onPath && !learningFor(profile, lang).completedLessons.includes(lesson.id);
    finishLesson({
      lessonId: onPath ? lesson.id : undefined,
      progress: done.progress,
      stickers: done.reward.stickers,
      opener: done.opener,
      bigFold: lesson.kind === "bigFold",
      firstTimeAt: firstTime ? placeOf(lesson) : undefined,
      exercises: session.exercises,
    });
    // The lesson is saved, so leaving the game early loses nothing.
    router.replace({
      pathname: "/game",
      params: {
        lesson: lesson.id,
        words: gameWords(session.exercises, wordsBefore(lesson)).join(),
        stickers: done.reward.stickers.join(),
        crease: firstTime ? lesson.id : "",
      },
    });
  };

  /** Listens until the child has spoken, then plays the word and their own voice, side by side. */
  const sayIt = async () => {
    // A second tap means "I've finished".
    if (hearing.current) return voice.done();
    if (answering.current || view?.template !== "sayIt") return;
    // The child's turn: stop talking over them.
    const mine = ++turn.current;
    audio.stop();
    if (!micOn) return respond({ type: "say" });
    hearing.current = true;
    const current = () => alive.current && turn.current === mine;
    const sayLine = async (key: string) => {
      const line = t(`lesson.${key}`);
      setCaption(line);
      if (after) setPraised(line);
      await narrator.current?.talk(speak(line, view.host));
    };
    let recording: string | undefined;
    try {
      narrator.current?.setMood("listening");
      const heard = await voice.listen(() => current() && setSpeaking("listening"));
      if (heard.kind === "heard") recording = heard.uri;
      if (!current()) return;
      switch (heard.kind) {
        case "off":
          hearing.current = false;
          setMicFailed(true);
          await sayLine("sayItAloud");
          return;
        case "quiet":
          // The child can try again without waiting for the end of the sentence.
          hearing.current = false;
          setSpeaking("ready");
          setMayPass(true);
          audio.effect("unfold");
          await sayLine("sayItQuiet");
          return;
        case "stopped":
          return;
      }
      setSpeaking("playing");
      await chatterbox.current?.say(view.prompt.audio);
      if (current()) await sayLine("sayItYou");
      if (current()) await audio.playRecording(heard.uri);
    } finally {
      if (recording) voice.forget(recording);
      // If the turn has moved on, a newer one may be listening already.
      if (turn.current === mine) {
        hearing.current = false;
        if (alive.current) setSpeaking("ready");
      }
    }
    if (current() && !after) await respond({ type: "say" });
  };

  /** The microphone is off, and a grown-up may not know it could be on. */
  const askGrownUp = () => {
    turn.current++;
    audio.stop();
    away.current = true;
    router.push({ pathname: "/parent/gate", params: { next: "/parent/microphone" } });
  };
  useFocusEffect(
    useCallback(() => {
      if (!away.current) return;
      away.current = false;
      setMicFailed(false);
      setBack((n) => n + 1);
    }, []),
  );
  // Back from the grown-ups' area: ask again, now that the microphone may be on.
  useEffect(() => {
    if (back && view) void prompt(view);
    // Once per return.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [back]);

  const playWord = (w: WordView) => {
    // The child asked for this word, so it goes ahead of the instruction.
    turn.current++;
    void chatterbox.current?.say(w.audio);
  };
  /** Listening again is never an answer. */
  const hearBox = (box: Side, w: WordView) => {
    turn.current++;
    void boxes.current.get(box)?.say(w.audio);
  };
  const tap = (conceptId: ConceptId) => void respond({ type: "tap", conceptId });
  const drop = (word: ConceptId, picture: ConceptId) =>
    void respond({ type: "drop", word, picture });
  const progress = useMemo(() => session.exercises.map((_, i) => i < session.index), [session]);

  if (!view || !state) return null;
  const solved = Boolean(after);
  const common = { disabled: busy || !ready || solved, solved, lang };
  const shown = solved ? finished(state) : state;
  const replay = () => !busy && !hearing.current && void prompt(view);
  const line = kikoVisible ? t("lesson.oops") : solved ? praised : caption;
  // Kiko the frog steps aside when a frog is one of the pictures.
  const joker = castFor(JOKERS, wordsIn(view));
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
        <PaperCharacter
          key={view.host}
          ref={narrator}
          character={view.host}
          mood="wave"
          size={captions ? 92 : 120}
        />
        {kikoVisible && (
          <PaperCharacter key={joker} ref={kiko} character={joker} mood="oops" size={80} />
        )}
        {captions ? (
          <SpeechBubble style={styles.bubble}>
            <SpokenLine>{line}</SpokenLine>
            <View style={styles.saying}>
              {view.template !== "whoSaidIt" && <Chatterbox ref={chatterbox} size={48} />}
              {asked ? (
                <FittedWord
                  word={asked}
                  direction={view.direction}
                  lang={lang}
                  size={26}
                  meaning={state.mistakes > 0 || solved}
                />
              ) : (
                <View style={styles.asked} />
              )}
              <ReplayAudioButton size={64} onPress={replay} />
            </View>
          </SpeechBubble>
        ) : (
          <>
            {view.template !== "whoSaidIt" && <Chatterbox ref={chatterbox} size={92} />}
            <ReplayAudioButton onPress={replay} />
          </>
        )}
      </View>

      <Fit>
        {view.template === "meet" && <Meet {...common} key={index} state={{ ...shown, view }} />}
        {(view.template === "listenTap" || view.template === "shadowMatch") && (
          <ListenTap {...common} state={{ ...shown, view }} onTap={tap} />
        )}
        {view.template === "hideAndSeek" && (
          <HideAndSeek {...common} state={{ ...shown, view }} onTap={tap} />
        )}
        {view.template === "whoSaidIt" && (
          <WhoSaidIt
            {...common}
            state={{ ...shown, view }}
            boxes={boxes.current}
            onHear={hearBox}
            onPick={(box) => void respond({ type: "box", box })}
          />
        )}
        {view.template === "whatsMissing" && (
          <WhatsMissing
            {...common}
            state={{ ...shown, view }}
            fold={fold}
            playWord={playWord}
            onDrop={drop}
          />
        )}
        {view.template === "paperPairs" && (
          <PaperPairs
            {...common}
            state={{ ...shown, view }}
            playWord={playWord}
            onPair={(keys) => void respond({ type: "pair", keys })}
          />
        )}
        {view.template === "dragMatch" && (
          <DragMatch {...common} state={{ ...shown, view }} playWord={playWord} onDrop={drop} />
        )}
        {view.template === "sayIt" && (
          <SayIt
            key={index}
            {...common}
            state={{ ...shown, view }}
            onSay={() => void sayIt()}
            speaking={micOn ? speaking : "aloud"}
            level={voice.level}
            onAskGrownUp={askGrownUp}
          />
        )}
      </Fit>

      <NextBar
        visible={solved || view.template === "meet" || (view.template === "sayIt" && mayPass)}
        onPress={moveOn}
        disabled={!ready}
        label={t(after?.complete ? "lesson.finish" : "lesson.next")}
        showLabel={captions}
      />
    </Screen>
  );
}

/** Shown while the character unfolds, before they speak. */
function openingLine(v: ExerciseView, t: (key: string) => string): string {
  if (v.template === "meet") return introOf(v.prompt.conceptId);
  return t(`lesson.${v.template === "whatsMissing" ? "whatsMissingLook" : lineFor(v)}`);
}

/** What the character says. Sayings are asked about as speech, not as things to find. */
function lineFor(v: ExerciseView): string {
  if (!("prompt" in v) || !sayings.has(v.prompt.conceptId)) return v.template;
  return v.template === "listenTap" ? "findSaying" : v.template;
}

/** An exercise as it looks once answered. */
function finished(state: ExerciseState): ExerciseState {
  return { ...state, highlight: undefined, matched: wordsIn(state.view) };
}

function clipsFor(v: ExerciseView): string[] {
  if ("prompt" in v) return [v.prompt.audio, conceptOf(v.prompt.conceptId).sfx ?? []].flat();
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
    minHeight: 132,
  },
  bubble: { flex: 1 },
  asked: { flex: 1 },
  saying: { flexDirection: "row", alignItems: "center", gap: space.sm },
});
