import type {
  AgeBandProfile,
  CharacterId,
  ConceptId,
  Exercise,
  LanguagePack,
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
  prompt: word(exercise.targets[0]!, exercise, pack, profile),
});

export const whoSaidIt: TemplateFn = (exercise, pack, profile, rng): WhoSaidItView => {
  const picture = exercise.targets[0]!;
  const decoy = exercise.distractors?.[0];
  const [answer, other] = exercise.speakers;
  if (!decoy || !answer || !other) {
    throw new EngineError(`"${exercise.id}" needs a second word and a second speaker`);
  }
  return {
    ...base(exercise, pack),
    template: "whoSaidIt",
    picture,
    sayings: shuffle(
      [
        { character: answer, word: word(picture, exercise, pack, profile, answer) },
        { character: other, word: word(decoy, exercise, pack, profile, other) },
      ],
      rng,
    ),
    answer,
  };
};

export const whatsMissing: TemplateFn = (exercise, pack, profile, rng): WhatsMissingView => {
  const { choices, answer } = hearAndChoose(exercise, pack, profile, rng);
  return {
    ...base(exercise, pack),
    template: "whatsMissing",
    pictures: choices,
    words: shuffle(choices, rng).map((id) => word(id, exercise, pack, profile)),
    answer,
  };
};

export const paperPairs: TemplateFn = (exercise, pack, profile, rng): PaperPairsView => ({
  ...base(exercise, pack),
  template: "paperPairs",
  cards: shuffle(
    exercise.targets.flatMap((id): PairCard[] => {
      const spoken = word(id, exercise, pack, profile);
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
    words: shuffle(targets, rng).map((id) => word(id, exercise, pack, profile)),
    pictures: shuffle(targets, rng),
  };
};

export const sayIt: TemplateFn = (exercise, pack, profile): SayItView => ({
  ...base(exercise, pack),
  template: "sayIt",
  prompt: word(exercise.targets[0]!, exercise, pack, profile),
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
    prompt: word(answer, exercise, pack, profile),
    choices: shuffle([answer, ...distractors.slice(0, profile.maxChoices - 1)], rng),
    answer,
  };
}

function base(exercise: Exercise, pack: LanguagePack) {
  return {
    exerciseId: exercise.id,
    speaker: exercise.speakers[0]!,
    direction: pack.direction,
    review: false,
  };
}

function word(
  conceptId: ConceptId,
  exercise: Exercise,
  pack: LanguagePack,
  profile: AgeBandProfile,
  speaker: CharacterId = exercise.speakers[0]!,
): WordView {
  const lexeme = pack.lexemes[conceptId];
  if (!lexeme) throw new EngineError(`No "${pack.lang}" lexeme for "${conceptId}"`);
  const audio = lexeme.audio[speaker];
  if (!audio)
    throw new EngineError(`"${pack.lang}" lexeme "${conceptId}" has no audio for "${speaker}"`);
  return {
    conceptId,
    audio,
    ...(profile.showText ? { text: lexeme.text } : {}),
    ...(profile.showText && lexeme.transliteration
      ? { transliteration: lexeme.transliteration }
      : {}),
  };
}
