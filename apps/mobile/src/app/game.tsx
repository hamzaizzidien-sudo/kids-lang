import { createGame, gameFor, type GameKind } from "@kids-lang/engine";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentType } from "react";
import { findLesson, getPack, getProfile, sayings, units } from "../content";
import { Boats } from "../games/Boats";
import { Bounce } from "../games/Bounce";
import { Peekaboo } from "../games/Peekaboo";
import type { GameProps } from "../games/useWordGame";
import { learningFor, useActiveProfile, useApp } from "../lib/store";

const GAMES: Record<GameKind, ComponentType<GameProps>> = {
  bounce: Bounce,
  peekaboo: Peekaboo,
  boats: Boats,
};
/** Goes at a game before Nilo stops explaining it in full. */
const LEARNING_GAMES = 2;

/** The game that ends a lesson on the path. */
function gameAfter(lessonId: string): GameKind {
  const lesson = findLesson(lessonId);
  const refs = units.find((u) => u.id === lesson?.unitId)?.lessons ?? [];
  const taught = refs.flatMap((r) => findLesson(r.id)?.teaches ?? []);
  const place = refs.findIndex((r) => r.id === lessonId);
  const canHide = taught.filter((id) => !sayings.has(id)).length * 2 > taught.length;
  return gameFor(lesson ?? { kind: "bigFold" }, place, canHide);
}

type Params = { lesson?: string; words?: string; stickers?: string; crease?: string };

/** The game at the end of a lesson. It can't be lost. */
export default function GameScreen() {
  const { lesson: lessonId = "", words = "", stickers, crease } = useLocalSearchParams<Params>();
  const profile = useActiveProfile();
  const captions = useApp((s) => s.captions);
  const finishGame = useApp((s) => s.finishGame);
  const lang = profile?.lang;
  const [game] = useState(() => {
    const lesson = findLesson(lessonId);
    if (!profile || !lang || !lesson) return undefined;
    const band = getProfile(profile.ageBand);
    const options = {
      profile: { ...band, showText: band.showText || captions },
      lesson,
      pack: getPack(lang),
      words: words.split(","),
      sayings,
      seed: Date.now(),
    };
    return createGame(gameAfter(lessonId), options) ?? createGame("bounce", options);
  });

  const reward = { pathname: "/reward", params: { lesson: lessonId, stickers, crease } } as const;
  if (!lang || !game) return <Redirect href={reward} />;
  const { completedLessons } = learningFor(profile, lang);
  const goes = completedLessons.filter((id) => gameAfter(id) === game.kind).length;
  const Game = GAMES[game.kind];
  return (
    <Game
      start={game}
      lang={lang}
      captions={captions}
      learning={goes <= LEARNING_GAMES}
      onFinish={() => finishGame(game.rounds.length)}
      onLeave={() => router.replace(reward)}
    />
  );
}
