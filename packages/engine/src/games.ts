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
] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export interface GameRound {
  prompt: WordView;
  /** Pictures to choose from, left to right. */
  choices: ConceptId[];
  answer: ConceptId;
}

export interface WordGame {
  readonly kind: GameKind;
  readonly direction: LanguagePack["direction"];
  readonly rounds: readonly GameRound[];
  /** Every word in the game. */
  readonly words: Readonly<Record<ConceptId, WordView>>;
  readonly index: number;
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
  /** Words that are things people say. They are never hidden, so Peekaboo leaves them out. */
  sayings?: ReadonlySet<ConceptId>;
  seed?: number;
}

/**
 * Which game ends a lesson, from its place in the topic. A topic has 8 lessons and there are 8
 * games, so none comes round twice in a topic. A Big Fold always ends with a long Bounce.
 */
export function gameFor(
  lesson: Pick<Lesson, "kind">,
  place: number,
  /** Whether the topic has things to hide, rather than things to say. */
  canHide: boolean,
  /** The topic's place in the course, so that each one has its own order. */
  topic = 0,
): GameKind {
  if (lesson.kind === "bigFold") return "bounce";
  // Sayings are never hidden, so Bounce opens those topics instead of Peekaboo.
  if (!canHide) return (["bounce", ...REST] as const)[Math.max(0, place) % 7]!;
  return (["peekaboo", ...REST] as const)[(Math.max(0, place) + topic * 3) % 7]!;
}
const REST = ["boats", "planes", "tower", "dragon", "treasure", "fly"] as const;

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
    (id) => pack.lexemes[id] && !(kind === "peekaboo" && sayings?.has(id)),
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

  function round(answer: ConceptId, choices: ConceptId[]): GameRound {
    return { prompt: wordView(answer, pack, profile), choices, answer };
  }

  const used = [...new Set(rounds.flatMap((r) => r.choices))];
  return {
    kind,
    direction: pack.direction,
    rounds,
    words: Object.fromEntries(used.map((id) => [id, wordView(id, pack, profile)])),
    index: 0,
    misses: 0,
  };
}

/** The child picks a picture. The wrong one costs nothing, and the round goes on. */
export function playRound(game: WordGame, choice: ConceptId): RoundResult {
  const round = game.rounds[game.index];
  if (!round || choice !== round.answer) {
    return { correct: false, perfect: false, next: { ...game, misses: game.misses + 1 } };
  }
  return {
    correct: true,
    perfect: game.misses === 0,
    next: { ...game, index: game.index + 1, misses: 0 },
  };
}
