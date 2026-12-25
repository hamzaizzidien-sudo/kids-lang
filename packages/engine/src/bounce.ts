import type { AgeBandProfile, ConceptId, LanguagePack, Lesson } from "@kids-lang/content-schema";
import { companions } from "./mixer";
import { createRng, shuffle } from "./rng";
import type { ExerciseView, WordView } from "./types";
import { wordView } from "./templates";

/**
 * Bounce, the first end-of-lesson game: hear a word, tap its picture, and the paper bird bounces
 * off it. Every tap bounces the bird, so nobody can lose; knowing the word is what sends it up.
 */
export interface BounceRound {
  prompt: WordView;
  /** Pictures to bounce on, left to right. */
  pads: ConceptId[];
  answer: ConceptId;
}

export interface BounceGame {
  readonly direction: LanguagePack["direction"];
  readonly rounds: readonly BounceRound[];
  readonly index: number;
  /** Wrong pads tapped this round. */
  readonly misses: number;
}

export interface BounceResult {
  correct: boolean;
  /** Right first time: the bird does a somersault. */
  perfect: boolean;
  next: BounceGame;
}

/** About a minute of play, and longer after a Big Fold. */
const ROUNDS = 8;
const LONG_ROUNDS = 12;
/** A new word turns up in this many activities before it is in the game. */
const SEEN_ENOUGH = 3;

/** This lesson's words first, once they've been practised enough, then words from before. */
export function bounceWords(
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

export function createBounce(
  profile: AgeBandProfile,
  lesson: Pick<Lesson, "level" | "kind">,
  pack: LanguagePack,
  words: readonly ConceptId[],
  seed = 1,
): BounceGame | undefined {
  const known = [...new Set(words)].filter((id) => pack.lexemes[id]);
  if (known.length < 2) return undefined;
  const rng = createRng(seed);
  const pads = Math.min(profile.maxChoices, known.length, lesson.level === 1 ? 2 : 3);
  const count = lesson.kind === "bigFold" ? LONG_ROUNDS : ROUNDS;
  // The words that matter most come round again before older ones get a turn.
  const pool = known.slice(0, Math.max(4, Math.ceil(count / 2)));

  const rounds: BounceRound[] = [];
  let bag: ConceptId[] = [];
  while (rounds.length < count) {
    if (!bag.length) {
      bag = shuffle(pool, rng);
      // Never the same word twice running.
      if (bag[0] === rounds.at(-1)?.answer) bag.push(bag.shift()!);
    }
    const answer = bag.shift()!;
    const others = companions(answer, shuffle(pool, rng), known, pack, rng).slice(0, pads - 1);
    rounds.push({
      prompt: wordView(answer, pack, profile),
      pads: shuffle([answer, ...others], rng),
      answer,
    });
  }
  return { direction: pack.direction, rounds, index: 0, misses: 0 };
}

/** The bird lands on a pad. The wrong one is only a small bounce, and the round goes on. */
export function bounceOn(game: BounceGame, pad: ConceptId): BounceResult {
  const round = game.rounds[game.index];
  if (!round || pad !== round.answer) {
    return { correct: false, perfect: false, next: { ...game, misses: game.misses + 1 } };
  }
  return {
    correct: true,
    perfect: game.misses === 0,
    next: { ...game, index: game.index + 1, misses: 0 },
  };
}
