import type {
  CharacterId,
  ConceptId,
  ExerciseTemplate,
  LanguagePack,
} from "@kids-lang/content-schema";

export class EngineError extends Error {
  override name = "EngineError";
}

/** One word in the target language, ready to show and play. */
export interface WordView {
  conceptId: ConceptId;
  /** Audio ref (content-root relative), in the chatterbox's voice. */
  audio: string;
  /** Only present when the age band shows text. */
  text?: string;
  transliteration?: string;
}

interface BaseView {
  exerciseId: string;
  template: ExerciseTemplate;
  /** The character giving the instruction, in the child's own language. */
  host: CharacterId;
  /** From the target pack: render target-language text in this direction. */
  direction: LanguagePack["direction"];
  /** True when the engine mixed this exercise in as spaced-repetition review. */
  review: boolean;
}

/** Hear a word, tap the matching picture. */
export interface ListenTapView extends BaseView {
  template: "listenTap";
  prompt: WordView;
  /** Pictures to tap, in display order. Includes the answer. */
  choices: ConceptId[];
  answer: ConceptId;
}

/** Drag each spoken word onto its picture. */
export interface DragMatchView extends BaseView {
  template: "dragMatch";
  /** Draggable word tokens, in display order. */
  words: WordView[];
  /** Drop-target pictures, in display order. */
  pictures: ConceptId[];
}

/** Hear a word and say it. Every attempt is rewarded; recognition never blocks. */
export interface SayItView extends BaseView {
  template: "sayIt";
  prompt: WordView;
}

/** A new word unfolds: see it, hear it, tap to carry on. Not a test. */
export interface MeetView extends BaseView {
  template: "meet";
  prompt: WordView;
}

/** Hear a word, pick its folded-paper shadow. */
export interface ShadowMatchView extends BaseView {
  template: "shadowMatch";
  prompt: WordView;
  choices: ConceptId[];
  answer: ConceptId;
}

/** Hear a word, find it peeking out from behind the folded hills. */
export interface HideAndSeekView extends BaseView {
  template: "hideAndSeek";
  prompt: WordView;
  /** Who is hiding, in hiding-place order. Includes the answer. */
  choices: ConceptId[];
  answer: ConceptId;
}

/** Two chatterboxes each say a word; tap the one that named the picture. */
export type Side = "left" | "right";

export interface WhoSaidItView extends BaseView {
  template: "whoSaidIt";
  picture: ConceptId;
  sayings: Array<{ box: Side; word: WordView }>;
  answer: Side;
}

/** One picture folds away; put the right spoken word in the gap. */
export interface WhatsMissingView extends BaseView {
  template: "whatsMissing";
  /** Every picture, in display order. */
  pictures: ConceptId[];
  words: WordView[];
  answer: ConceptId;
}

export interface PairCard {
  key: string;
  kind: "sound" | "picture";
  word: WordView;
}

/** Flip cards to pair a spoken word with its picture. */
export interface PaperPairsView extends BaseView {
  template: "paperPairs";
  cards: PairCard[];
}

export type ExerciseView =
  | MeetView
  | ListenTapView
  | DragMatchView
  | SayItView
  | ShadowMatchView
  | HideAndSeekView
  | WhoSaidItView
  | WhatsMissingView
  | PaperPairsView;

export type Choice =
  | { type: "next" }
  | { type: "box"; box: Side }
  | { type: "pair"; keys: readonly [string, string] }
  | { type: "tap"; conceptId: ConceptId }
  | { type: "drop"; word: ConceptId; picture: ConceptId }
  /** A "Say it!" attempt. `heard` is optional on-device recognition output; it never decides progress. */
  | { type: "say"; heard?: string };

/** "carry-on" is for moments with no right or wrong, such as two cards that don't pair. */
export type Feedback = "celebrate" | "oops-retry" | "carry-on";
