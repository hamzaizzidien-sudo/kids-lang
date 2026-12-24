import {
  MIXER_SPEAKERS,
  type AgeBandProfile,
  type ConceptId,
  type Exercise,
  type ExerciseTemplate,
  type LanguagePack,
  type Lesson,
} from "@kids-lang/content-schema";
import { dayOf, dueWords, givesEvidence, type Progress } from "./progress";
import { shuffle, type Rng } from "./rng";
import { EngineError } from "./types";

export interface PlannedExercise {
  ex: Exercise;
  review: boolean;
}

export interface MixOptions {
  /** Words from earlier lessons. */
  met: readonly ConceptId[];
  /** The activity that opened the last lesson, so this one opens differently. */
  lastOpener?: ExerciseTemplate;
  now: number;
}

/** Activities the mixer can use, before the age band has its say. "meet" is added separately. */
export const MIXABLE: readonly ExerciseTemplate[] = [
  "listenTap",
  "dragMatch",
  "sayIt",
  "paperPairs",
  "hideAndSeek",
  "whoSaidIt",
  "whatsMissing",
  "shadowMatch",
];

/** A backlog this big earns new-word lessons a second revision activity. */
const MANY_DUE = 5;
const PRACTICE_REVISION = 3;

/**
 * Builds a varied lesson. No activity repeats, speaking is always included, lessons in a row
 * open differently, and revision words turn up at random points.
 */
export function mixLesson(
  lesson: Lesson,
  pack: LanguagePack,
  profile: AgeBandProfile,
  progress: Progress,
  options: MixOptions,
  rng: Rng,
): PlannedExercise[] {
  const speakable = (id: ConceptId) =>
    MIXER_SPEAKERS.every((speaker) => pack.lexemes[id]?.audio[speaker]);
  for (const id of lesson.teaches) {
    if (!speakable(id)) throw new EngineError(`"${pack.lang}" has no word or audio for "${id}"`);
  }
  const isNew = lesson.kind === "new";
  const met = [...new Set([...options.met, ...Object.keys(progress)])].filter(
    (id) => speakable(id) && !lesson.teaches.includes(id),
  );
  // Practice and Big Folds draw on the unit; anything else the child has met is revision.
  const unitWords = options.met.filter((id) => met.includes(id));
  const focus = shuffle(isNew ? lesson.teaches : unitWords.length ? unitWords : met, rng);
  const everything = [...new Set([...focus, ...met])];
  if (everything.length < 2) {
    throw new EngineError(`Lesson "${lesson.id}" needs at least 2 words to mix`);
  }

  const order = pickTemplates(profile, options.lastOpener, rng);
  const due = dueWords(progress, options.now).filter((id) => met.includes(id));
  const wanted = isNew
    ? due.length >= MANY_DUE
      ? 2
      : 1
    : lesson.kind === "practice"
      ? PRACTICE_REVISION
      : order.length;
  const revisionPool = lesson.kind === "bigFold" ? focus : met;
  const revision = pickRevision(revisionPool, progress, options.now, wanted, rng);
  const revisionAt = placeRevision(order, revision, progress, isNew, rng);

  let turn = 0;
  const planned = order.map((template, i): PlannedExercise => {
    const revised = revisionAt.get(i);
    const target = revised ?? focus[turn++ % focus.length]!;
    const others = [
      ...focus.filter((id) => id !== target),
      ...shuffle(
        met.filter((id) => id !== target && !focus.includes(id)),
        rng,
      ),
    ];
    return {
      ex: buildExercise(
        `${i + 1}-${template.toLocaleLowerCase("en")}`,
        template,
        target,
        others,
        profile,
        rng,
      ),
      review: revised !== undefined,
    };
  });

  const meetings = lesson.teaches.map((id, i): PlannedExercise => ({
    ex: { id: `meet-${i + 1}`, template: "meet", targets: [id], speakers: ["guide"] },
    review: false,
  }));
  return [...meetings, ...planned];
}

function pickTemplates(
  profile: AgeBandProfile,
  lastOpener: ExerciseTemplate | undefined,
  rng: Rng,
): ExerciseTemplate[] {
  const allowed = MIXABLE.filter((t) => profile.allowedTemplates.includes(t));
  if (allowed.length === 0) throw new EngineError(`No activities allowed for ${profile.id}`);
  const [count] = profile.sessionExercises;
  const listening = shuffle(
    allowed.filter((t) => t !== "sayIt"),
    rng,
  );
  const speaks = allowed.includes("sayIt");
  const chosen = listening.slice(0, count - (speaks ? 1 : 0));
  // Listen before speaking, and don't open the same way twice running.
  const opener = chosen.find((t) => t !== lastOpener) ?? chosen[0];
  const rest: ExerciseTemplate[] = chosen.filter((t) => t !== opener);
  if (speaks) rest.push("sayIt");
  return [...(opener ? [opener] : []), ...shuffle(rest, rng)];
}

/** Random, weighted towards the most overdue. Words not due yet only fill spare places. */
function pickRevision(
  pool: readonly ConceptId[],
  progress: Progress,
  now: number,
  count: number,
  rng: Rng,
): ConceptId[] {
  const today = dayOf(now);
  const due = dueWords(progress, now).filter((id) => pool.includes(id));
  const picked: ConceptId[] = [];
  while (picked.length < count && due.length) {
    const weights = due.map((id) => 1 + today - progress[id]!.dueDay);
    let roll = rng() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (i < due.length - 1 && (roll -= weights[i]!) >= 0) i++;
    picked.push(...due.splice(i, 1));
  }
  const spare = shuffle(
    pool.filter((id) => !picked.includes(id)),
    rng,
  ).sort((a, b) => (progress[a]?.step ?? 0) - (progress[b]?.step ?? 0));
  return [...picked, ...spare.slice(0, count - picked.length)];
}

/** Gives each revision word a random slot, favouring activities it hasn't been recalled in. */
function placeRevision(
  order: readonly ExerciseTemplate[],
  words: readonly ConceptId[],
  progress: Progress,
  isNew: boolean,
  rng: Rng,
): Map<number, ConceptId> {
  // A new-word lesson opens with a new word.
  const slots = shuffle(
    order.map((_, i) => i).filter((i) => !isNew || i > 0),
    rng,
  );
  const placed = new Map<number, ConceptId>();
  for (const word of words) {
    const free = slots.filter((i) => !placed.has(i));
    const seen = progress[word]?.activities ?? [];
    const slot =
      free.find((i) => givesEvidence(order[i]!) && !seen.includes(order[i]!)) ??
      free.find((i) => givesEvidence(order[i]!)) ??
      free[0];
    if (slot !== undefined) placed.set(slot, word);
  }
  return placed;
}

function buildExercise(
  id: string,
  template: ExerciseTemplate,
  target: ConceptId,
  others: readonly ConceptId[],
  profile: AgeBandProfile,
  rng: Rng,
): Exercise {
  const choices = others.slice(0, profile.maxChoices - 1);
  switch (template) {
    case "dragMatch":
      return { id, template, targets: [target, ...choices], speakers: ["guide"] };
    case "paperPairs":
      return { id, template, targets: [target, others[0]!], speakers: ["guide"] };
    case "whoSaidIt":
      return {
        id,
        template,
        targets: [target],
        distractors: [others[0]!],
        speakers: shuffle(MIXER_SPEAKERS, rng),
      };
    case "sayIt":
      return { id, template, targets: [target], speakers: ["cheerleader"] };
    default:
      return { id, template, targets: [target], distractors: choices, speakers: ["guide"] };
  }
}
