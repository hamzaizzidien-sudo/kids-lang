import {
  WORD_VOICE,
  type AgeBandProfile,
  type ConceptId,
  type Exercise,
  type LanguagePack,
} from "@kids-lang/content-schema";
import { shuffle, type Rng } from "../rng";
import {
  EngineError,
  type DragMatchView,
  type ExerciseView,
  type HideAndSeekView,
  type ListenTapView,
  type MeetView,
  type PairCard,
  type PaperPairsView,
  type SayItView,
  type ShadowMatchView,
  type Side,
  type WhatsMissingView,
  type WhoSaidItView,
  type WordView,
} from "../types";

export type TemplateFn = (
  exercise: Exercise,
  pack: LanguagePack,
  profile: AgeBandProfile,
  rng: Rng,
) => ExerciseView;

export const listenTap: TemplateFn = (exercise, pack, profile, rng): ListenTapView => ({
  ...base(exercise, pack),
  template: "listenTap",
  ...hearAndChoose(exercise, pack, profile, rng),
});

export const shadowMatch: TemplateFn = (exercise, pack, profile, rng): ShadowMatchView => ({
  ...base(exercise, pack),
  template: "shadowMatch",
  ...hearAndChoose(exercise, pack, profile, rng),
});

export const hideAndSeek: TemplateFn = (exercise, pack, profile, rng): HideAndSeekView => ({
  ...base(exercise, pack),
  template: "hideAndSeek",
  ...hearAndChoose(exercise, pack, profile, rng),
});

export const meet: TemplateFn = (exercise, pack, profile): MeetView => ({
  ...base(exercise, pack),
  template: "meet",
  prompt: wordView(exercise.targets[0]!, pack, profile),
});

export const whoSaidIt: TemplateFn = (exercise, pack, profile, rng): WhoSaidItView => {
  const picture = exercise.targets[0]!;
  const decoy = exercise.distractors?.[0];
  if (!decoy) throw new EngineError(`"${exercise.id}" needs a second word`);
  const words = shuffle([picture, decoy], rng).map((id) => wordView(id, pack, profile));
  const sides: Side[] = ["left", "right"];
  return {
    ...base(exercise, pack),
    template: "whoSaidIt",
    picture,
    sayings: words.map((w, i) => ({ box: sides[i]!, word: w })),
    answer: sides[words.findIndex((w) => w.conceptId === picture)]!,
  };
};

export const whatsMissing: TemplateFn = (exercise, pack, profile, rng): WhatsMissingView => {
  const { choices, answer } = hearAndChoose(exercise, pack, profile, rng);
  return {
    ...base(exercise, pack),
    template: "whatsMissing",
    pictures: choices,
    words: shuffle(choices, rng).map((id) => wordView(id, pack, profile)),
    answer,
  };
};

export const paperPairs: TemplateFn = (exercise, pack, profile, rng): PaperPairsView => ({
  ...base(exercise, pack),
  template: "paperPairs",
  cards: shuffle(
    exercise.targets.flatMap((id): PairCard[] => {
      const spoken = wordView(id, pack, profile);
      return [
        { key: `sound-${id}`, kind: "sound", word: spoken },
        { key: `picture-${id}`, kind: "picture", word: spoken },
      ];
    }),
    rng,
  ),
});

export const dragMatch: TemplateFn = (exercise, pack, profile, rng): DragMatchView => {
  const targets = exercise.targets.slice(0, profile.maxChoices);
  return {
    ...base(exercise, pack),
    template: "dragMatch",
    words: shuffle(targets, rng).map((id) => wordView(id, pack, profile)),
    pictures: shuffle(targets, rng),
  };
};

export const sayIt: TemplateFn = (exercise, pack, profile): SayItView => ({
  ...base(exercise, pack),
  template: "sayIt",
  prompt: wordView(exercise.targets[0]!, pack, profile),
});

/** Templates the engine can run today. Others are skipped until built. */
export const TEMPLATES: Partial<Record<Exercise["template"], TemplateFn>> = {
  listenTap,
  dragMatch,
  sayIt,
  meet,
  shadowMatch,
  hideAndSeek,
  whoSaidIt,
  whatsMissing,
  paperPairs,
};

function hearAndChoose(exercise: Exercise, pack: LanguagePack, profile: AgeBandProfile, rng: Rng) {
  const answer = exercise.targets[0]!;
  const distractors = (exercise.distractors ?? []).filter((d) => d !== answer);
  return {
    prompt: wordView(answer, pack, profile),
    choices: shuffle([answer, ...distractors.slice(0, profile.maxChoices - 1)], rng),
    answer,
  };
}

function base(exercise: Exercise, pack: LanguagePack) {
  return {
    exerciseId: exercise.id,
    host: exercise.host,
    direction: pack.direction,
    review: false,
  };
}

/** A word ready to show and play. Text comes along only where the age band shows it. */
export function wordView(
  conceptId: ConceptId,
  pack: LanguagePack,
  profile: AgeBandProfile,
): WordView {
  const lexeme = pack.lexemes[conceptId];
  if (!lexeme) throw new EngineError(`No "${pack.lang}" lexeme for "${conceptId}"`);
  const audio = lexeme.audio[WORD_VOICE];
  if (!audio)
    throw new EngineError(
      `"${pack.lang}" lexeme "${conceptId}" has no audio for the ${WORD_VOICE}`,
    );
  return {
    conceptId,
    audio,
    ...(profile.showText ? { text: lexeme.text } : {}),
    ...(profile.showText && lexeme.transliteration
      ? { transliteration: lexeme.transliteration }
      : {}),
  };
}
