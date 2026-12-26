import { z } from "zod";
import { AssetRef, CharacterId, ConceptId, Slug } from "./schemas";

const Mood = z.enum(["wave", "listening", "thinking", "celebrating", "oops"]);

/** One of our own characters, standing in the picture. Positions are out of 100. */
const Guest = z.strictObject({
  who: CharacterId,
  mood: Mood,
  /** The middle of the character, and where their feet are. */
  x: z.number(),
  y: z.number(),
  size: z.number().positive(),
  /** Seconds before they unfold. */
  after: z.number().min(0).default(0),
});

/** One moving picture, and what is said over it. */
export const StoryPage = z.strictObject({
  art: AssetRef,
  line: z.record(z.string(), z.string().min(1)),
  /** A word the child has learned, said by the chatterbox to finish the line. */
  word: ConceptId.optional(),
  /** Effects, and the second at which each is heard. */
  sounds: z.array(z.strictObject({ name: z.string().min(1), at: z.number().min(0) })).default([]),
  cast: z.array(Guest).default([]),
  /** Keeps moving while it waits, instead of stopping on its last moment. */
  loop: z.boolean().default(false),
});
export type StoryPage = z.infer<typeof StoryPage>;

/** A short scene of the story behind the course: the opening, or either end of a topic. */
export const Story = z
  .strictObject({
    id: Slug,
    when: z.enum(["opening", "start", "end"]),
    /** The topic it belongs to. The opening has none. */
    unitId: Slug.optional(),
    teller: CharacterId,
    /** The still picture on its button. */
    cover: AssetRef,
    pages: z.array(StoryPage).min(1).max(4),
  })
  .refine((s) => (s.when === "opening") === !s.unitId, {
    message: "every scene but the opening belongs to a topic",
    path: ["unitId"],
  });
export type Story = z.infer<typeof Story>;
