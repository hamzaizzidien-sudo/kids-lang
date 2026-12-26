import { z } from "zod";

// Dotted lowercase ids, e.g. "animal.cat", "greeting.hello".
export const ConceptId = z
  .string()
  .regex(/^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+$/, "expected e.g. animal.cat");
export type ConceptId = z.infer<typeof ConceptId>;

export const Slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "expected a kebab-case slug");

export const CharacterId = z.enum(["guide", "cheerleader", "silly", "calm", "explorer"]);
export type CharacterId = z.infer<typeof CharacterId>;

/** Every character is an animal, which matters when the lesson is about animals. */
export const SPECIES: Record<CharacterId, string> = {
  guide: "otter",
  cheerleader: "rabbit",
  silly: "frog",
  calm: "turtle",
  explorer: "monkey",
};

/**
 * Who can voice a target-language word. The chatterbox (a folded-paper fortune teller) says them
 * all, so an otter never calls itself a cat, and children learn that the chatterbox means "new
 * language". Characters speak the child's own language.
 */
export const WordVoice = z.enum(["chatterbox", ...CharacterId.options]);
export type WordVoice = z.infer<typeof WordVoice>;
export const WORD_VOICE = "chatterbox" satisfies WordVoice;

export const ExerciseTemplate = z.enum([
  "listenTap",
  "whoSaidIt",
  "dragMatch",
  "sayIt",
  "popBubbles",
  "singAlong",
  "storyMoment",
  "meet",
  "paperPairs",
  "hideAndSeek",
  "whatsMissing",
  "shadowMatch",
]);
export type ExerciseTemplate = z.infer<typeof ExerciseTemplate>;

export const AgeBand = z.enum(["3-5", "5-8", "8-12"]);
export type AgeBand = z.infer<typeof AgeBand>;

export const Reward = z.enum([
  "stickers",
  "world",
  "streak",
  "collections",
  "avatarItems",
  "quests",
]);
export type Reward = z.infer<typeof Reward>;

/** Content-root-relative path to an asset, e.g. "audio/es/chatterbox_animal.cat.mp3". */
export const AssetRef = z
  .string()
  .min(1)
  .regex(/^[a-z0-9_./-]+$/i, "expected a relative asset path");

// ---------------------------------------------------------------------------
// Language-neutral

export const Concept = z.strictObject({
  id: ConceptId,
  /** The word in each UI language, for grown-ups and screen readers: { "en-GB": "cat" }. */
  gloss: z.record(z.string(), z.string().min(1)),
  /** How a child meets it, spoken in each UI language before the new word: "Look! A cat!". */
  intro: z.record(z.string(), z.string().min(1)),
  /** A thing can be found, hide or cast a shadow. A saying ("thank you") is something people say. */
  kind: z.enum(["thing", "saying"]).default("thing"),
  art: AssetRef,
  sfx: AssetRef.optional(),
  tags: z.array(z.string().min(1)),
});
export type Concept = z.infer<typeof Concept>;

export const Exercise = z.strictObject({
  id: Slug,
  template: ExerciseTemplate,
  targets: z.array(ConceptId).min(1),
  distractors: z.array(ConceptId).optional(),
  /** The character who gives the instruction. Words themselves are said by the chatterbox. */
  host: CharacterId.default("guide"),
  params: z.record(z.string(), z.unknown()).optional(),
});
export type Exercise = z.infer<typeof Exercise>;
export type ExerciseInput = z.input<typeof Exercise>;

/**
 * new: teaches words. practice: revises the level so far. bigFold: ends a level.
 * The engine mixes the activities, so most lessons don't list exercises.
 */
export const LessonKind = z.enum(["new", "practice", "bigFold"]);
export type LessonKind = z.infer<typeof LessonKind>;

export const Lesson = z
  .strictObject({
    id: Slug,
    unitId: Slug,
    level: z.number().int().min(1).default(1),
    kind: LessonKind.default("new"),
    /** Words met for the first time in this lesson. */
    teaches: z.array(ConceptId).default([]),
    /** Hand-written exercises, for special lessons. Leave out to let the engine mix them. */
    exercises: z.array(Exercise).default([]),
    estimatedMinutes: z.number().positive(),
  })
  .refine((l) => l.kind !== "new" || l.teaches.length > 0 || l.exercises.length > 0, {
    message: 'a "new" lesson must teach at least one word',
    path: ["teaches"],
  });
export type Lesson = z.infer<typeof Lesson>;

export const LessonRef = z.strictObject({ id: Slug });
export type LessonRef = z.infer<typeof LessonRef>;

export const Unit = z.strictObject({
  id: Slug,
  order: z.number().int().nonnegative(),
  /** Why the topic comes at this point in the course. */
  why: z.string().min(1),
  /** UI-language i18n key, not display text. */
  title: z.string().regex(/^[a-z0-9.-]+$/i, "expected an i18n key"),
  theme: z.string().min(1),
  worldArt: AssetRef,
  /** The origami model each level folds into, Level 1 first. */
  models: z.array(AssetRef).default([]),
  lessons: z.array(LessonRef),
  ageBands: z.array(AgeBand).min(1),
});
export type Unit = z.infer<typeof Unit>;

export const AgeBandProfile = z
  .strictObject({
    id: AgeBand,
    showText: z.boolean(),
    maxChoices: z.number().int().min(1),
    allowedTemplates: z.array(ExerciseTemplate).min(1),
    sessionExercises: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
    livesEnabled: z.boolean(),
    timersEnabled: z.boolean(),
    rewards: z.array(Reward),
  })
  .refine((p) => p.sessionExercises[0] <= p.sessionExercises[1], {
    message: "sessionExercises must be [min, max] with min <= max",
    path: ["sessionExercises"],
  });
export type AgeBandProfile = z.infer<typeof AgeBandProfile>;

// ---------------------------------------------------------------------------
// Per language

export const ReviewStatus = z.enum(["draft", "reviewed", "approved"]);
export type ReviewStatus = z.infer<typeof ReviewStatus>;

export const Lexeme = z.strictObject({
  text: z.string().min(1),
  transliteration: z.string().min(1).optional(),
  article: z.string().min(1).optional(),
  gender: z.enum(["m", "f", "n"]).optional(),
  audio: z.partialRecord(WordVoice, AssetRef),
  visemes: z.partialRecord(WordVoice, AssetRef).optional(),
  review: z.strictObject({
    status: ReviewStatus,
    reviewer: z.string().min(1).optional(),
  }),
});
export type Lexeme = z.infer<typeof Lexeme>;

export const LanguagePack = z.strictObject({
  // Open-ended: adding a language is data only.
  lang: z.string().regex(/^[a-z]{2,3}$/, "expected an ISO 639 code"),
  variety: z.string().min(1).optional(),
  /** The language's own name, e.g. "Español", shown on the language picker. */
  name: z.string().min(1).optional(),
  /** What the language is called in each UI language: { "en-GB": "Spanish" }. */
  nameIn: z.record(z.string(), z.string().min(1)),
  /** The language saying its own name, for the language picker. */
  nameAudio: AssetRef.optional(),
  direction: z.enum(["ltr", "rtl"]),
  /**
   * Who says "Look! A cat! In Turkish, we say…": Nilo, or the chatterbox in the voice that says the
   * word. The owner decides for each language, after listening. Left out until they have, and Nilo
   * says it meanwhile.
   */
  introducedBy: z.enum(["guide", "chatterbox"]).optional(),
  lexemes: z.record(ConceptId, Lexeme),
  overrides: z.strictObject({ lessons: z.array(Lesson).optional() }).optional(),
});
export type LanguagePack = z.infer<typeof LanguagePack>;

/** content/manifest.json: which packs ship in this build. */
export const ContentManifest = z.strictObject({
  shippedPacks: z.array(z.string()).min(1),
});
export type ContentManifest = z.infer<typeof ContentManifest>;
