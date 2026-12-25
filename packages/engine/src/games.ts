import type { AgeBandProfile, ConceptId, LanguagePack, Lesson } from "@kids-lang/content-schema";
import { companions } from "./mixer";
import { createRng, shuffle } from "./rng";
import type { ExerciseView, WordView } from "./types";
import { wordView } from "./templates";

/**
 * The games that end a lesson. Each round says a word and offers a few pictures. They are played
 * differently, but nobody can lose any of them, and a wrong picture only means another go.
 */
export const GAME_KINDS = [
  "bounce",
  "peekaboo",
  "boats",
  "planes",
  "tower",
  "dragon",
  "treasure",
  "fly",
  "frogs",
  "pond",
  "lantern",
  "garden",
  "safari",
  "marble",
  "shop",
  "band",
] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export interface GameRound {
  prompt: WordView;
  /** Pictures to choose from, left to right. */
  choices: ConceptId[];
  answer: ConceptId;
  /** Every word asked for, in order. The shop and the band ask for a short list. */
  asks: ConceptId[];
}

export interface WordGame {
  readonly kind: GameKind;
  readonly direction: LanguagePack["direction"];
  readonly rounds: readonly GameRound[];
  /** Every word in the game. */
  readonly words: Readonly<Record<ConceptId, WordView>>;
  readonly index: number;
  /** What has been found from this round's list. */
  readonly found: readonly ConceptId[];
  /** Wrong pictures chosen this round. */
  readonly misses: number;
}

export interface RoundResult {
  correct: boolean;
  /** Right first time. */
  perfect: boolean;
  next: WordGame;
}

export interface GameOptions {
  profile: AgeBandProfile;
  lesson: Pick<Lesson, "level" | "kind">;
  pack: LanguagePack;
  words: readonly ConceptId[];
  /** Words that are things people say. They are never hidden, so `HIDING` games leave them out. */
  sayings?: ReadonlySet<ConceptId>;
  seed?: number;
}

/** Games that hide their pictures, which a saying never is. */
const HIDING: ReadonlySet<GameKind> = new Set(["peekaboo", "lantern"]);
/** The order children meet them in. The hiding games come after the first topic's 7. */
const TURNS = [
  "boats",
  "frogs",
  "planes",
  "garden",
  "tower",
  "pond",
  "dragon",
  "peekaboo",
  "safari",
  "marble",
  "treasure",
  "band",
  "lantern",
  "shop",
  "fly",
] as const satisfies readonly GameKind[];
/** Lessons in a topic that take turns. The eighth is the Big Fold. */
const PER_TOPIC = 7;

/**
 * Which game ends a lesson. They take turns through the whole course, so a topic never has one
 * twice and most come back every other topic. A Big Fold always ends with a long Bounce.
 */
export function gameFor(
  lesson: Pick<Lesson, "kind">,
  place: number,
  /** Whether the topic has things to hide, rather than things to say. */
  canHide: boolean,
  /** The topic's place in the course. */
  topic = 0,
): GameKind {
  const turn = topic * PER_TOPIC + Math.max(0, place);
  // Bounce is the easiest, so it's also the very first.
  if (lesson.kind === "bigFold" || turn === 0) return "bounce";
  const games = TURNS.filter((kind) => canHide || !HIDING.has(kind));
  return games[turn % games.length]!;
}

/** About a minute of play, and longer after a Big Fold. */
const ROUNDS = 8;
const LONG_ROUNDS = 12;
/** For games where each round takes longer. */
const SLOW_ROUNDS = 6;
const SEAS = 2;
/** Boats to each sea. */
const BOATS = 4;
/** A new word turns up in this many activities before it is in a game. */
const SEEN_ENOUGH = 3;

/** This lesson's words first, once they've been practised enough, then words from before. */
export function gameWords(
  exercises: readonly ExerciseView[],
  met: readonly ConceptId[],
): ConceptId[] {
  const seen = new Map<ConceptId, number>();
  for (const id of exercises.flatMap(wordsIn)) seen.set(id, (seen.get(id) ?? 0) + 1);
  const often = [...seen.keys()].sort((a, b) => seen.get(b)! - seen.get(a)!);
  const ready = often.filter((id) => met.includes(id) || seen.get(id)! >= SEEN_ENOUGH);
  const words = [...ready, ...met.filter((id) => !ready.includes(id))];
  // The very first lesson has only its own two words to play with.
  return words.length >= 2 ? words : often;
}

/** Every word in an activity, whether asked about or only beside the answer. */
export function wordsIn(v: ExerciseView): ConceptId[] {
  if ("choices" in v) return v.choices;
  if ("pictures" in v) return v.pictures;
  if ("sayings" in v) return v.sayings.map((s) => s.word.conceptId);
  if ("cards" in v) return [...new Set(v.cards.map((c) => c.word.conceptId))];
  return [v.prompt.conceptId];
}

export function createGame(kind: GameKind, options: GameOptions): WordGame | undefined {
  const { profile, lesson, pack, words, sayings, seed = 1 } = options;
  const known = [...new Set(words)].filter(
    (id) => pack.lexemes[id] && !(HIDING.has(kind) && sayings?.has(id)),
  );
  if (known.length < 2) return undefined;
  const rng = createRng(seed);
  const long = lesson.kind === "bigFold";
  const rounds = {
    bounce: () => bounceRounds(long ? LONG_ROUNDS : ROUNDS, lesson.level === 1 ? 2 : 3),
    peekaboo: () => bounceRounds(SLOW_ROUNDS, 3),
    boats: () => seas(),
    planes: () => wishes(),
    tower: () => bounceRounds(ROUNDS, 3),
    dragon: () => bounceRounds(ROUNDS, 3),
    treasure: () => bounceRounds(SLOW_ROUNDS, 3),
    fly: () => bounceRounds(SLOW_ROUNDS, lesson.level === 1 ? 2 : 3),
    frogs: () => bounceRounds(ROUNDS, 3),
    pond: () => bounceRounds(ROUNDS, 3),
    lantern: () => bounceRounds(SLOW_ROUNDS, 3),
    garden: () => bounceRounds(ROUNDS, 3),
    safari: () => bounceRounds(ROUNDS, 3),
    marble: () => bounceRounds(SLOW_ROUNDS, lesson.level === 1 ? 2 : 3),
    // One thing is always left on the shelf, so the last can't be found by elimination.
    shop: () => lists(1),
    band: () => lists(0),
  }[kind]();

  /** Pictures to go beside the answer: never sound-alikes while there are other words. */
  function around(answer: ConceptId, pool: readonly ConceptId[], count: number): ConceptId[] {
    const most = Math.min(profile.maxChoices, known.length, count);
    const others = companions(answer, shuffle(pool, rng), known, pack, rng).slice(0, most - 1);
    return shuffle([answer, ...others], rng);
  }

  function bounceRounds(count: number, choices: number): GameRound[] {
    // The words that matter most come round again before older ones get a turn.
    const pool = known.slice(0, Math.max(4, Math.ceil(count / 2)));
    const made: GameRound[] = [];
    let bag: ConceptId[] = [];
    while (made.length < count) {
      if (!bag.length) {
        bag = shuffle(pool, rng);
        // Never the same word twice running.
        if (bag[0] === made.at(-1)?.answer) bag.push(bag.shift()!);
      }
      const answer = bag.shift()!;
      made.push(round(answer, around(answer, pool, choices)));
    }
    return made;
  }

  /** A sea keeps its islands while the boats come, so the child learns what lives where. */
  function seas(): GameRound[] {
    const made: GameRound[] = [];
    const pool = known.slice(0, 6);
    for (let sea = 0; sea < SEAS; sea++) {
      const choices = around(pool[sea % pool.length]!, pool, 3);
      let boats = shuffle(choices, rng);
      if (boats[0] === made.at(-1)?.answer) boats = [...boats.slice(1), boats[0]!];
      // One island gets a second boat, so the last can't be found by elimination.
      while (boats.length < BOATS) boats.push(boats[boats.length - choices.length]!);
      made.push(...boats.map((answer) => round(answer, choices)));
    }
    return made;
  }

  /** Friends who each want something. Whoever gets their wish thinks of something new. */
  function wishes(): GameRound[] {
    const pool = known.slice(0, 6);
    let choices = around(pool[0]!, pool, 3);
    const made: GameRound[] = [];
    while (made.length < ROUNDS) {
      const last = made.at(-1)?.answer;
      const answer = shuffle(choices, rng).find((id) => id !== last)!;
      made.push(round(answer, choices));
      const others = choices.filter((id) => id !== answer);
      const fresh = around(
        answer,
        pool.filter((id) => !choices.includes(id)),
        2,
      ).find((id) => id !== answer && !others.includes(id));
      if (fresh) choices = choices.map((id) => (id === answer ? fresh : id));
    }
    return made;
  }

  /** One word to begin with, then a short list to remember. */
  function lists(spare: number): GameRound[] {
    return bounceRounds(SLOW_ROUNDS, 3).map((r, i) => {
      const longest = i === 0 ? 1 : lesson.level === 1 || i < 3 ? 2 : 3;
      const others = shuffle(
        r.choices.filter((id) => id !== r.answer),
        rng,
      );
      const most = Math.min(longest, r.choices.length - spare);
      return { ...r, asks: [r.answer, ...others].slice(0, most) };
    });
  }

  function round(answer: ConceptId, choices: ConceptId[]): GameRound {
    return { prompt: wordView(answer, pack, profile), choices, answer, asks: [answer] };
  }

  const used = [...new Set(rounds.flatMap((r) => r.choices))];
  return {
    kind,
    direction: pack.direction,
    rounds,
    words: Object.fromEntries(used.map((id) => [id, wordView(id, pack, profile)])),
    index: 0,
    found: [],
    misses: 0,
  };
}

/** The words still being asked for this round, in order. */
export const stillAsked = (game: WordGame): ConceptId[] =>
  game.rounds[game.index]?.asks.filter((id) => !game.found.includes(id)) ?? [];

/** The child picks a picture. The wrong one costs nothing, and the round goes on. */
export function playRound(game: WordGame, choice: ConceptId): RoundResult {
  const left = stillAsked(game);
  // A tune has an order. Shopping doesn't.
  const correct = game.kind === "shop" ? left.includes(choice) : choice === left[0];
  if (!correct) {
    return { correct, perfect: false, next: { ...game, misses: game.misses + 1 } };
  }
  return {
    correct,
    perfect: game.misses === 0,
    next:
      left.length > 1
        ? { ...game, found: [...game.found, choice], misses: 0 }
        : { ...game, index: game.index + 1, found: [], misses: 0 },
  };
}
