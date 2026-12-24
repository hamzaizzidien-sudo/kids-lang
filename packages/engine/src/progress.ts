import type { ConceptId, ExerciseTemplate } from "@kids-lang/content-schema";

/**
 * Spaced repetition: each (child, word) climbs steps as the child recalls it on separate days.
 * The higher the step, the longer until it comes back. The app stores one Progress per child
 * and target language.
 */
export interface WordProgress {
  step: number;
  /** Local calendar day (see dayOf) from which the word is ready for revision. */
  dueDay: number;
  /** Day the step last moved, so a word moves at most once a day. Absent until it does. */
  movedDay?: number;
  /** Different activities in which the child has recalled the word first time. */
  activities: readonly ExerciseTemplate[];
}
export type Progress = Readonly<Record<ConceptId, WordProgress>>;

/** Days until a word comes back, by step. Starting values, to be tuned with real play. */
export const GAP_DAYS = [0, 1, 3, 7, 14, 30, 60] as const;
export const KNOWN_STEP = 3;
const MIN_ACTIVITIES = 2;
const STEPS_LOST = 2;
const MAX_STEP = GAP_DAYS.length - 1;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Activities that show whether the child knew the word. The rest are practice only. */
const EVIDENCE: ReadonlySet<ExerciseTemplate> = new Set([
  "listenTap",
  "dragMatch",
  "whoSaidIt",
  "hideAndSeek",
  "whatsMissing",
  "shadowMatch",
]);
export const givesEvidence = (template: ExerciseTemplate) => EVIDENCE.has(template);

/** Local calendar day number, so "tomorrow" starts at midnight and not 24 hours later. */
export function dayOf(now: number): number {
  return Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / DAY_MS);
}

export function isKnown(progress: Progress, conceptId: ConceptId): boolean {
  return (progress[conceptId]?.step ?? 0) >= KNOWN_STEP;
}

/** Notes that the child has met a word, without judging whether they know it. */
export function recordMeeting(progress: Progress, conceptId: ConceptId, now: number): Progress {
  if (progress[conceptId]) return progress;
  return { ...progress, [conceptId]: { step: 0, dueDay: dayOf(now), activities: [] } };
}

/** Records a first try. Retries never count, so callers pass only the first answer. */
export function recordAnswer(
  progress: Progress,
  conceptId: ConceptId,
  template: ExerciseTemplate,
  correct: boolean,
  now: number,
): Progress {
  const met = recordMeeting(progress, conceptId, now);
  if (!givesEvidence(template)) return met;
  const word = met[conceptId]!;
  const today = dayOf(now);

  if (!correct) {
    const step = Math.max(0, word.step - STEPS_LOST);
    return { ...met, [conceptId]: { ...word, step, dueDay: today + 1, movedDay: today } };
  }

  const activities = word.activities.includes(template)
    ? word.activities
    : [...word.activities, template];
  // Up to "known", any new day counts. After that only a word recalled when due has proved more.
  const mayClimb = word.movedDay !== today && (word.step < KNOWN_STEP || word.dueDay <= today);
  if (!mayClimb) return { ...met, [conceptId]: { ...word, activities } };

  const next = Math.min(MAX_STEP, word.step + 1);
  if (next === KNOWN_STEP && activities.length < MIN_ACTIVITIES) {
    return { ...met, [conceptId]: { ...word, activities, dueDay: today + 1, movedDay: today } };
  }
  return {
    ...met,
    [conceptId]: { step: next, dueDay: today + GAP_DAYS[next]!, movedDay: today, activities },
  };
}

/** Words ready to come back, most overdue first. */
export function dueWords(progress: Progress, now: number): ConceptId[] {
  const today = dayOf(now);
  return Object.entries(progress)
    .filter(([, w]) => w.dueDay <= today)
    .sort(([a, x], [b, y]) => x.dueDay - y.dueDay || a.localeCompare(b))
    .map(([id]) => id);
}
