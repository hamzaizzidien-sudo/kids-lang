import type { ConceptId } from "@kids-lang/content-schema";
import type { Rng } from "./rng";

/**
 * The sticker album: one sticker for each word. A word's second sticker turns the first one
 * shiny, so there is always something to collect and a page can always be filled.
 */
export type StickerState = "none" | "plain" | "shiny";

export function stickerState(stickers: readonly ConceptId[], id: ConceptId): StickerState {
  const count = stickers.filter((s) => s === id).length;
  return count > 1 ? "shiny" : count ? "plain" : "none";
}

/** What a lesson gives: every new word's sticker, or else one that isn't shiny yet. */
export function pickStickers(
  teaches: readonly ConceptId[],
  practised: readonly ConceptId[],
  owned: readonly ConceptId[],
  rng: Rng,
): ConceptId[] {
  const missing = teaches.filter((id) => stickerState(owned, id) === "none");
  if (missing.length) return missing;
  const choices = (["none", "plain", "shiny"] as const)
    .map((state) => practised.filter((id) => stickerState(owned, id) === state))
    .find((ids) => ids.length);
  return choices ? [choices[Math.floor(rng() * choices.length)]!] : [];
}

/** Special stickers for milestones, e.g. "words.10", "chain.7", "topic.animals", "shiny". */
export type BadgeId = string;
const WORDS = [5, 10, 25, 50, 100];
const CHAINS = [7, 30, 50, 100];

/** Every special sticker a child could earn from the course as it is built today. */
export const badgesIn = (words: number, topics: readonly string[]): BadgeId[] => [
  ...topics.map((id) => `topic.${id}`),
  ...WORDS.filter((n) => n <= words).map((n) => `words.${n}`),
  ...CHAINS.map((n) => `chain.${n}`),
  "shiny",
];

export interface Milestones {
  /** Words the child has shown they know, in their best language. */
  known: number;
  longestChain: number;
  finishedTopics: readonly string[];
  /** A whole page of shiny stickers. */
  shinyPage: boolean;
}

export function isReached(badge: BadgeId, reached: Milestones): boolean {
  const [kind, value = ""] = badge.split(".");
  if (kind === "topic") return reached.finishedTopics.includes(value);
  if (kind === "words") return reached.known >= Number(value);
  if (kind === "chain") return reached.longestChain >= Number(value);
  return reached.shinyPage;
}
