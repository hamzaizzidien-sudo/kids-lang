import { GAME_KINDS, createGame, dayOf, gameFor, type GameKind } from "@kids-lang/engine";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState, type ComponentType } from "react";
import { SMOOTH_FOLD, findLesson, getPack, getProfile, sayings, units } from "../content";
import { Boats } from "../games/Boats";
import { Bounce } from "../games/Bounce";
import { Dragon } from "../games/Dragon";
import { Fly } from "../games/Fly";
import { Peekaboo } from "../games/Peekaboo";
import { Planes } from "../games/Planes";
import { Tower } from "../games/Tower";
import { Treasure } from "../games/Treasure";
import { Frogs } from "../games/Frogs";
import { Pond } from "../games/Pond";
import { Lantern } from "../games/Lantern";
import { Garden } from "../games/Garden";
import { Safari } from "../games/Safari";
import { Marble } from "../games/Marble";
import { Shop } from "../games/Shop";
import { Band } from "../games/Band";
import type { GameProps } from "../games/useWordGame";
import { useActiveProfile, useApp } from "../lib/store";

const GAMES: Record<GameKind, ComponentType<GameProps>> = {
  bounce: Bounce,
  peekaboo: Peekaboo,
  boats: Boats,
  planes: Planes,
  tower: Tower,
  dragon: Dragon,
  treasure: Treasure,
  fly: Fly,
  frogs: Frogs,
  pond: Pond,
  lantern: Lantern,
  garden: Garden,
  safari: Safari,
  marble: Marble,
  shop: Shop,
  band: Band,
};
/** Goes at a game before Nilo stops explaining it in full. */
const LEARNING_GAMES = 2;

/** The game that ends a lesson. */
function gameAfter(lessonId: string): GameKind {
  // Revision can be played every day, so its game changes every day.
  if (lessonId === SMOOTH_FOLD.id) return GAME_KINDS[dayOf(Date.now()) % GAME_KINDS.length]!;
  const lesson = findLesson(lessonId);
  const topic = units.findIndex((u) => u.id === lesson?.unitId);
  const refs = units.find((u) => u.id === lesson?.unitId)?.lessons ?? [];
  const taught = refs.flatMap((r) => findLesson(r.id)?.teaches ?? []);
  const place = refs.findIndex((r) => r.id === lessonId);
  const canHide = taught.filter((id) => !sayings.has(id)).length * 2 > taught.length;
  return gameFor(lesson ?? { kind: "bigFold" }, place, canHide, topic);
}

type Params = {
  lesson?: string;
  words?: string;
  stickers?: string;
  crease?: string;
  try?: GameKind;
};

/** The game at the end of a lesson, or one a grown-up is trying (`try`). It can't be lost. */
export default function GameScreen() {
  const {
    lesson: lessonId = "",
    words = "",
    stickers,
    crease,
    try: trying,
  } = useLocalSearchParams<Params>();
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
    return createGame(trying ?? gameAfter(lessonId), options) ?? createGame("bounce", options);
  });

  const reward = { pathname: "/reward", params: { lesson: lessonId, stickers, crease } } as const;
  if (!lang || !game) return <Redirect href={reward} />;
  const Game = GAMES[game.kind];
  return (
    <Game
      start={game}
      lang={lang}
      captions={captions}
      learning={Boolean(trying) || (profile?.played[game.kind] ?? 0) < LEARNING_GAMES}
      onFinish={() => !trying && finishGame(game.kind, game.rounds.length)}
      onLeave={() => (trying ? router.back() : router.replace(reward))}
    />
  );
}
