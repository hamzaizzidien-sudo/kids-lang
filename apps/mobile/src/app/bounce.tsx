import {
  Chatterbox,
  PaperCharacter,
  type CharacterController,
  type ChatterboxController,
} from "@kids-lang/characters";
import type { ConceptId } from "@kids-lang/content-schema";
import { bounceOn, castFor, createBounce, type BounceGame } from "@kids-lang/engine";
import {
  HoldToExit,
  NextBar,
  ReplayAudioButton,
  SpeechBubble,
  SpokenLine,
  colors,
  radius,
  space,
} from "@kids-lang/ui";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Polygon } from "react-native-svg";
import { PASSING, SKY_FACETS, flyerFor } from "../bounce/art";
import { Pad, SPRING_HEIGHT } from "../bounce/Pad";
import { FLIGHT_MS, LAND_MS, RISE_MS, useFlight } from "../bounce/useFlight";
import { findLesson, getPack, getProfile } from "../content";
import { PaperArt } from "../content/art";
import { Word } from "../lesson/Word";
import { audio, lineRef } from "../lib/audio";
import { Screen } from "../lib/Screen";
import { learningFor, useActiveProfile, useApp } from "../lib/store";
import { SCENERY } from "../map/scenery";

const FLYER = 104;
/** Where the flyer rests, from the top of the scene. */
const REST = 0.36;
/** The sky is this many scenes tall. */
const SKY_SCENES = 3;
/** A child who isn't sure gets the word again, and a hand on the right picture. */
const HELP_MS = 7000;
/** Lessons finished before Nilo stops explaining the game in full. */
const LEARNING_GAMES = 2;

type Params = { lesson?: string; words?: string; sticker?: string; crease?: string };

/** Bounce: hear a word, tap its picture, and the paper bird flies higher. It can't be lost. */
export default function BounceScreen() {
  const { lesson: lessonId = "", words = "", sticker, crease } = useLocalSearchParams<Params>();
  const profile = useActiveProfile();
  const captions = useApp((s) => s.captions);
  const lang = profile?.lang;
  const [game] = useState(() => {
    const lesson = findLesson(lessonId);
    if (!profile || !lang || !lesson) return undefined;
    const band = getProfile(profile.ageBand);
    const shown = { ...band, showText: band.showText || captions };
    return createBounce(shown, lesson, getPack(lang), words.split(","), Date.now());
  });

  const reward = { pathname: "/reward", params: { sticker, crease } } as const;
  if (!lang || !game) return <Redirect href={reward} />;
  const learning = learningFor(profile, lang).completedLessons.length <= LEARNING_GAMES;
  return (
    <Bounce
      start={game}
      lang={lang}
      captions={captions}
      learning={learning}
      onLeave={() => router.replace(reward)}
    />
  );
}

export function Bounce({
  start,
  lang,
  captions,
  learning,
  onLeave,
}: {
  start: BounceGame;
  lang: string;
  captions: boolean;
  /** Still new to the game: explain it, and show the first tap. */
  learning: boolean;
  onLeave: () => void;
}) {
  const { t } = useTranslation();
  const [game, setGame] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [help, setHelp] = useState(false);
  const [landed, setLanded] = useState<{ pad: ConceptId; times: number }>();
  const [scene, setScene] = useState({ width: 0, height: 0 });
  const chatterbox = useRef<ChatterboxController>(null);
  const nilo = useRef<CharacterController>(null);
  const friend = useRef<CharacterController>(null);
  const alive = useRef(true);
  const flying = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const { bounce, flyer, sky } = useFlight(scene.height * (SKY_SCENES - 1));
  const round = game.rounds[game.index];
  const words = [...new Set(start.rounds.flatMap((r) => r.pads))];
  const intro = t(learning ? "bounce.intro" : "bounce.again");
  const cheer = castFor(["cheerleader", "guide"], words);

  const later = (ms: number, fn: () => void) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  };

  useEffect(() => {
    alive.current = true;
    const running = timers.current;
    void audio.preload([
      ...start.rounds.map((r) => r.prompt.audio),
      ...["bounce", "right"].map((name) => `audio/sfx/${name}.mp3`),
      lineRef(intro, "guide"),
      lineRef(t("bounce.top"), cheer),
    ]);
    later(1300, async () => {
      await nilo.current?.talk(lineRef(intro, "guide"));
      if (!alive.current) return;
      await nilo.current?.disappear();
      if (alive.current) setPlaying(true);
    });
    return () => {
      alive.current = false;
      running.forEach(clearTimeout);
      audio.stop();
    };
    // Once per game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sayWord = async () => {
    if (round) await chatterbox.current?.say(round.prompt.audio);
  };

  // Each round: the word, then help if nothing happens for a while. There is no time limit.
  useEffect(() => {
    if (!playing || !round) return;
    let on = true;
    const say = () => void sayWord();
    const first = setTimeout(async () => {
      await sayWord();
      if (on && learning && game.index === 0) setHelp(true);
    }, 350);
    const nudge = setInterval(() => {
      setHelp(true);
      say();
    }, HELP_MS);
    return () => {
      on = false;
      clearTimeout(first);
      clearInterval(nudge);
    };
    // Again after a wrong pad, so the word is repeated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, game]);

  const padSize = round && round.pads.length > 2 ? Math.min(108, (scene.width - 56) / 3) : 132;

  const land = (pad: ConceptId) => {
    if (flying.current || !round) return;
    flying.current = true;
    audio.stop();
    setHelp(false);
    const { correct, perfect, next } = bounceOn(game, pad);
    const slot = scene.width / round.pads.length;
    const rest = scene.height * REST;
    bounce({
      x: slot * (round.pads.indexOf(pad) + 0.5) - scene.width / 2,
      drop: scene.height - space.md - SPRING_HEIGHT - padSize - FLYER * 0.4 - rest,
      rise: correct ? rest * 0.7 : 0,
      spin: perfect,
      altitude: next.index / game.rounds.length,
      last: next.index === game.rounds.length,
    });
    later(LAND_MS, () => {
      audio.effect("bounce");
      if (correct) audio.effect("right");
      setLanded((was) => ({ pad, times: (was?.times ?? 0) + 1 }));
    });
    later(LAND_MS + RISE_MS, () => {
      setGame(next);
      if (correct) setLanded(undefined);
    });
    later(FLIGHT_MS, () => {
      flying.current = false;
      if (next.index < next.rounds.length) return;
      void friend.current?.celebrate();
      void friend.current?.talk(lineRef(t("bounce.top"), cheer));
    });
  };

  const replay = () => {
    if (round && playing) void sayWord();
    else if (round) void nilo.current?.talk(lineRef(intro, "guide"));
    else void friend.current?.talk(lineRef(t("bounce.top"), cheer));
  };

  const caption = (line: string) =>
    captions && (
      <SpeechBubble below>
        <SpokenLine size={20}>{line}</SpokenLine>
      </SpeechBubble>
    );

  return (
    <Screen>
      <View style={styles.top}>
        <HoldToExit onExit={onLeave} label={t("lesson.exit")} />
        <Pressable onPress={replay} style={styles.word} accessibilityLabel="Chatterbox">
          <Chatterbox ref={chatterbox} size={72} />
          {playing && round && (
            <Word
              word={round.prompt}
              direction={game.direction}
              lang={lang}
              size={28}
              meaning={game.misses > 0}
            />
          )}
        </Pressable>
        <ReplayAudioButton size={64} onPress={replay} />
      </View>

      <View
        style={styles.scene}
        onLayout={({ nativeEvent: { layout } }) =>
          setScene({ width: layout.width, height: layout.height })
        }
      >
        <Animated.View
          style={[styles.sky, { height: scene.height * SKY_SCENES }, sky]}
          pointerEvents="none"
        >
          <Svg width="100%" height="100%" viewBox="0 0 100 900" preserveAspectRatio="none">
            {SKY_FACETS.map(({ points, fill }) => (
              <Polygon key={points} points={points} fill={fill} stroke={fill} strokeWidth={0.4} />
            ))}
          </Svg>
          {PASSING.map(({ name, x, at, size }) => (
            <View
              key={`${name}-${at}`}
              style={{
                position: "absolute",
                left: x * scene.width - size / 2,
                bottom: at * scene.height * SKY_SCENES - size / 2,
              }}
            >
              <PaperArt facets={SCENERY[name]} size={size} />
            </View>
          ))}
        </Animated.View>

        <Animated.View
          style={[styles.flyer, { top: scene.height * REST - FLYER / 2 }, flyer]}
          pointerEvents="none"
        >
          <PaperArt facets={flyerFor(words)} size={FLYER} />
        </Animated.View>

        <View style={styles.ground} pointerEvents="box-none">
          {!playing && (
            <View style={styles.host}>
              {caption(intro)}
              <PaperCharacter ref={nilo} character="guide" mood="wave" size={130} />
            </View>
          )}
          {playing && round && (
            <View style={styles.pads} pointerEvents="box-none">
              {round.pads.map((id) => (
                <View key={`${game.index}-${id}`} style={styles.slot} pointerEvents="box-none">
                  <Pad
                    conceptId={id}
                    size={padSize}
                    landed={landed?.pad === id ? landed.times : 0}
                    wiggle={game.misses > 0 && id === round.answer}
                    hand={help && id === round.answer}
                    onPress={() => land(id)}
                  />
                </View>
              ))}
            </View>
          )}
          {!round && (
            <View style={styles.host}>
              {caption(t("bounce.top"))}
              <PaperCharacter ref={friend} character={cheer} mood="celebrating" size={140} />
              <View style={styles.next}>
                <NextBar
                  onPress={onLeave}
                  label={t("lesson.next")}
                  showLabel={captions}
                  testID="bounce-next"
                />
              </View>
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: space.md },
  word: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    minHeight: 80,
  },
  scene: {
    flex: 1,
    overflow: "hidden",
    borderRadius: radius.card,
    borderWidth: 2,
    borderColor: colors.ink,
    backgroundColor: colors.sky,
  },
  sky: { position: "absolute", left: 0, right: 0, bottom: 0 },
  flyer: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  ground: { position: "absolute", left: 0, right: 0, bottom: 0 },
  host: { alignItems: "center", gap: space.sm, paddingHorizontal: space.md },
  pads: { flexDirection: "row", paddingBottom: space.md },
  slot: { flex: 1, alignItems: "center" },
  next: { alignSelf: "stretch", paddingBottom: space.md },
});
