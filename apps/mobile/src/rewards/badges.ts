import type { ConceptId } from "@kids-lang/content-schema";
import {
  isKnown,
  isReached,
  longestChain,
  stickerState,
  type BadgeId,
  type Progress,
  type Rewards,
} from "@kids-lang/engine";
import { lessons, units } from "../content";
import { albumPages, badgesOn } from "./pages";

export const PAGES = albumPages(units, lessons.values());
export const BADGES = badgesOn(PAGES);

interface Learnt {
  progress: Progress;
  completedLessons: readonly string[];
  stickers: readonly ConceptId[];
}

/** The special stickers a child has reached. Ones already earned are kept, whatever happens. */
export function badgesFor(learning: Record<string, Learnt>, rewards: Rewards): BadgeId[] {
  const langs = Object.values(learning);
  const reached = {
    known: Math.max(
      0,
      ...langs.map((l) => Object.keys(l.progress).filter((id) => isKnown(l.progress, id)).length),
    ),
    longestChain: longestChain(rewards.chain),
    finishedTopics: PAGES.filter(({ unit }) =>
      langs.some((l) => unit.lessons.every(({ id }) => l.completedLessons.includes(id))),
    ).map(({ unit }) => unit.id),
    shinyPage: PAGES.some(({ words }) =>
      langs.some((l) => words.every((id) => stickerState(l.stickers, id) === "shiny")),
    ),
  };
  return BADGES.filter((id) => rewards.badges.includes(id) || isReached(id, reached));
}

/** The words that finished lessons taught, for players from before every word had a sticker. */
export const taughtIn = (completed: readonly string[]) =>
  completed.flatMap((id) => lessons.get(id)?.teaches ?? []);
