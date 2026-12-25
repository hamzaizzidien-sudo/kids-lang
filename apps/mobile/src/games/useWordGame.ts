import type { CharacterController, ChatterboxController } from "@kids-lang/characters";
import { castFor, stillAsked, type WordGame } from "@kids-lang/engine";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { audio, lineRef, type Effect } from "../lib/audio";

export interface GameProps {
  start: WordGame;
  lang: string;
  captions: boolean;
  /** Still new to the game: explain it, and show the first tap. */
  learning: boolean;
  /** The last round is over. */
  onFinish: () => void;
  onLeave: () => void;
}

/** A child who isn't sure gets the word again, and a hand on the right picture. */
const HELP_MS = 7000;

/**
 * What every end-of-lesson game shares: Nilo explains it, the chatterbox says each word, a child
 * who waits gets help, and a friend cheers at the end. There is no time limit.
 */
export function useWordGame(
  { start, learning, onFinish }: GameProps,
  /** Sounds the game plays. */
  effects: readonly Effect[],
  /** Runs before each word. */
  beforeWord?: (game: WordGame) => Promise<void>,
) {
  const { t } = useTranslation();
  const [game, setGame] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [help, setHelp] = useState(false);
  const chatterbox = useRef<ChatterboxController>(null);
  const nilo = useRef<CharacterController>(null);
  const friend = useRef<CharacterController>(null);
  const alive = useRef(true);
  /**
   * One answer at a time, however fast the taps. A game that does something before each word
   * starts busy, and is the one to say when the child can answer.
   */
  const busy = useRef(Boolean(beforeWord));
  /** Goes up whenever the chatterbox starts or is stopped, so an old list isn't carried on. */
  const saying = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  const round = game.rounds[game.index];
  const words = Object.keys(start.words);
  const intro = t(`games.${start.kind}.${learning ? "intro" : "again"}`);
  const top = t("games.top");
  const cheer = castFor(["cheerleader", "guide"], words);

  /** Stops if the child leaves. */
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
      ...Object.values(start.words).map((w) => w.audio),
      ...[...effects, "right"].map((name) => `audio/sfx/${name}.mp3`),
      lineRef(intro, "guide"),
      lineRef(top, cheer),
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
  }, []);

  /** What's being asked for. Games never say any other word, so it's always clear what to find. */
  const sayWord = async () => {
    const mine = ++saying.current;
    for (const id of stillAsked(game)) {
      if (!alive.current || saying.current !== mine) return;
      await chatterbox.current?.say(game.words[id]!.audio);
    }
  };

  // Each round: the word, then help if nothing happens for a while.
  useEffect(() => {
    if (!playing || !round) return;
    let on = true;
    const first = setTimeout(async () => {
      await beforeWord?.(game);
      // Part of the way through a list, the child is remembering the rest.
      if (!on || (game.found.length && !game.misses)) return;
      await sayWord();
      if (on && learning && game.index === 0) setHelp(true);
    }, 350);
    const nudge = setInterval(() => {
      if (busy.current) return;
      setHelp(true);
      void sayWord();
    }, HELP_MS);
    return () => {
      on = false;
      clearTimeout(first);
      clearInterval(nudge);
    };
    // Again after a wrong picture, so the word is repeated.
  }, [playing, game]);

  /** The last round is over. */
  const celebrate = () => {
    onFinish();
    audio.effect("hooray");
    void friend.current?.celebrate();
    later(1600, () => void friend.current?.talk(lineRef(top, cheer)));
  };

  return {
    game,
    round,
    playing,
    /** Show the child where to tap. */
    help,
    intro,
    top,
    cheer,
    busy,
    alive,
    refs: { chatterbox, nilo, friend },
    later,
    sayWord,
    /** The child has answered: no more talking over it. */
    hush: () => {
      saying.current++;
      audio.stop();
      setHelp(false);
    },
    commit: setGame,
    celebrate,
    /** After an answer has played out: the next word, the same one again, or the end. */
    goOn: (ms: number, next: WordGame, alongside?: () => void) =>
      later(ms, () => {
        busy.current = false;
        alongside?.();
        setGame(next);
        if (next.index === next.rounds.length) celebrate();
      }),
    replay: () => {
      if (round && playing) void sayWord();
      else if (round) void nilo.current?.talk(lineRef(intro, "guide"));
      else void friend.current?.talk(lineRef(top, cheer));
    },
  };
}

export type PlayingGame = ReturnType<typeof useWordGame>;
