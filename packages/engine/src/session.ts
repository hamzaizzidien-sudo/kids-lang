import type {
  AgeBandProfile,
  ConceptId,
  ExerciseTemplate,
  LanguagePack,
  Lesson,
} from "@kids-lang/content-schema";
import { pickStickers } from "./album";
import { mixLesson, type PlannedExercise } from "./mixer";
import { recordAnswer, recordMeeting, type Progress } from "./progress";
import { createRng } from "./rng";
import { TEMPLATES } from "./templates";
import { EngineError, type Choice, type ExerciseView, type Feedback } from "./types";

export interface SessionOptions {
  /** Seed for the activity mix, choice order and revision picks. Same inputs + seed = same session. */
  seed?: number;
  /** Epoch ms used for spaced-repetition decay. */
  now?: number;
  /** Words taught in earlier lessons, for choices and revision. */
  met?: readonly ConceptId[];
  /** Words that are things people say, which some activities don't suit. */
  sayings?: ReadonlySet<ConceptId>;
  /** The activity that opened the last lesson (Session.opener), so this one opens differently. */
  lastOpener?: ExerciseTemplate;
  /** The child's stickers so far, so a lesson gives one they need. */
  stickers?: readonly ConceptId[];
}

/** What the screen renders right now. */
export interface ExerciseState {
  view: ExerciseView;
  /** Set after a wrong answer: the item to wiggle until the child gets it. */
  highlight?: ConceptId;
  /** dragMatch and paperPairs: words already matched. */
  matched: ConceptId[];
  /** Wrong answers so far on this exercise. Never ends the lesson. */
  mistakes: number;
}

export interface SessionReward {
  stickers: ConceptId[];
  world: boolean;
}

export interface Session {
  readonly lessonId: string;
  readonly lang: string;
  readonly profile: AgeBandProfile;
  readonly exercises: readonly ExerciseView[];
  readonly index: number;
  readonly current: ExerciseState | undefined;
  readonly complete: boolean;
  /** Updated spaced-repetition scores; persist this when the session ends. */
  readonly progress: Progress;
  readonly reward: SessionReward;
  /** The first activity after any new words are met. */
  readonly opener: ExerciseTemplate | undefined;
  /** Concepts already scored this exercise, so retries don't count twice. */
  readonly scored: readonly ConceptId[];
}

export interface AnswerResult {
  correct: boolean;
  feedback: Feedback;
  next: Session;
}

export function createSession(
  profile: AgeBandProfile,
  lesson: Lesson,
  pack: LanguagePack,
  progress: Progress = {},
  options: SessionOptions = {},
): Session {
  const rng = createRng(options.seed ?? 1);
  const now = options.now ?? Date.now();

  const planned: PlannedExercise[] = lesson.exercises.length
    ? lesson.exercises
        .filter((ex) => TEMPLATES[ex.template] && profile.allowedTemplates.includes(ex.template))
        .map((ex) => ({ ex, review: false }))
    : mixLesson(
        lesson,
        pack,
        profile,
        progress,
        { met: options.met ?? [], sayings: options.sayings, lastOpener: options.lastOpener, now },
        rng,
      );
  const views = planned.map(({ ex, review }) => ({
    ...TEMPLATES[ex.template]!(ex, pack, profile, rng),
    review,
  }));
  if (views.length === 0) throw new EngineError(`Lesson "${lesson.id}" has no runnable exercises`);

  const targets = [...new Set(planned.flatMap(({ ex }) => ex.targets))];
  const reward: SessionReward = {
    stickers: profile.rewards.includes("stickers")
      ? pickStickers(lesson.teaches, targets, options.stickers ?? [], rng)
      : [],
    world: profile.rewards.includes("world"),
  };

  return {
    lessonId: lesson.id,
    lang: pack.lang,
    profile,
    exercises: views,
    index: 0,
    current: freshState(views[0]!),
    complete: false,
    progress,
    reward,
    opener: views.find((v) => v.template !== "meet")?.template,
    scored: [],
  };
}

/**
 * Apply one answer. Wrong answers never end the lesson: the same exercise repeats with the
 * correct item highlighted. Only first tries count towards knowing a word.
 */
export function answer(session: Session, choice: Choice, now: number = Date.now()): AnswerResult {
  const state = session.current;
  if (!state) throw new EngineError("Session is already complete");
  const { view } = state;

  switch (view.template) {
    case "meet": {
      if (choice.type !== "next") throw wrongChoice(view.template, choice);
      const next = advance(practised(session, [view.prompt.conceptId], now));
      return { correct: true, feedback: "carry-on", next };
    }

    case "listenTap":
    case "shadowMatch":
    case "hideAndSeek": {
      if (choice.type !== "tap") throw wrongChoice(view.template, choice);
      const correct = choice.conceptId === view.answer;
      const scored = score(session, view.answer, correct, now);
      return correct
        ? { correct, feedback: "celebrate", next: advance(scored) }
        : { correct, feedback: "oops-retry", next: retry(scored, view.answer) };
    }

    case "dragMatch": {
      if (choice.type !== "drop") throw wrongChoice(view.template, choice);
      if (
        !view.words.some((w) => w.conceptId === choice.word) ||
        state.matched.includes(choice.word)
      ) {
        throw new EngineError(`"${choice.word}" is not an unmatched word in this exercise`);
      }
      const correct = choice.word === choice.picture;
      const scored = score(session, choice.word, correct, now);
      if (!correct) return { correct, feedback: "oops-retry", next: retry(scored, choice.word) };
      const matched = [...state.matched, choice.word];
      const next =
        matched.length === view.words.length
          ? advance(scored)
          : { ...scored, current: { ...state, matched, highlight: undefined } };
      return { correct, feedback: "celebrate", next };
    }

    case "whoSaidIt": {
      if (choice.type !== "box") throw wrongChoice(view.template, choice);
      const correct = choice.box === view.answer;
      const scored = score(session, view.picture, correct, now);
      return correct
        ? { correct, feedback: "celebrate", next: advance(scored) }
        : { correct, feedback: "oops-retry", next: retry(scored, view.picture) };
    }

    case "whatsMissing": {
      if (choice.type !== "drop") throw wrongChoice(view.template, choice);
      const correct = choice.word === view.answer;
      const scored = score(session, view.answer, correct, now);
      return correct
        ? { correct, feedback: "celebrate", next: advance(scored) }
        : { correct, feedback: "oops-retry", next: retry(scored, view.answer) };
    }

    case "paperPairs": {
      if (choice.type !== "pair") throw wrongChoice(view.template, choice);
      const [a, b] = choice.keys.map((key) => view.cards.find((c) => c.key === key));
      if (!a || !b || a === b) throw new EngineError("A pair needs two different cards");
      const conceptId = a.word.conceptId;
      if (state.matched.includes(conceptId) || state.matched.includes(b.word.conceptId)) {
        throw new EngineError("That card is already paired");
      }
      // Turning over the wrong card is how the game works, so it is never a mistake.
      if (conceptId !== b.word.conceptId) {
        return { correct: false, feedback: "carry-on", next: session };
      }
      const matched = [...state.matched, conceptId];
      const seen = practised(session, [conceptId], now);
      const next =
        matched.length * 2 === view.cards.length
          ? advance(seen)
          : { ...seen, current: { ...state, matched } };
      return { correct: true, feedback: "celebrate", next };
    }

    case "sayIt": {
      if (choice.type !== "say") throw wrongChoice(view.template, choice);
      // The attempt is what we reward. Recognition is unreliable for young voices, so it
      // neither blocks progress nor counts towards knowing the word.
      const next = advance(practised(session, [view.prompt.conceptId], now));
      return { correct: true, feedback: "celebrate", next };
    }
  }
}

function freshState(view: ExerciseView): ExerciseState {
  return { view, matched: [], mistakes: 0 };
}

function advance(session: Session): Session {
  const index = session.index + 1;
  const view = session.exercises[index];
  return {
    ...session,
    index,
    current: view ? freshState(view) : undefined,
    complete: !view,
    scored: [],
  };
}

function retry(session: Session, highlight: ConceptId): Session {
  const state = session.current!;
  return { ...session, current: { ...state, highlight, mistakes: state.mistakes + 1 } };
}

function score(session: Session, conceptId: ConceptId, correct: boolean, now: number): Session {
  if (session.scored.includes(conceptId)) return session;
  return {
    ...session,
    progress: recordAnswer(
      session.progress,
      conceptId,
      session.current!.view.template,
      correct,
      now,
    ),
    scored: [...session.scored, conceptId],
  };
}

/** The child worked with these words, but nothing showed whether they know them. */
function practised(session: Session, ids: readonly ConceptId[], now: number): Session {
  const progress = ids.reduce((p, id) => recordMeeting(p, id, now), session.progress);
  return { ...session, progress };
}

function wrongChoice(template: string, choice: Choice): EngineError {
  return new EngineError(`A "${choice.type}" choice does not fit a ${template} exercise`);
}
