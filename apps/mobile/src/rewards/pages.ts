import type { Lesson, Unit } from "@kids-lang/content-schema";
import { badgesIn } from "@kids-lang/engine";

/** One page of the album for each topic that's built, with a place for each of its words. */
export function albumPages(units: readonly Unit[], lessons: Iterable<Lesson>) {
  const teaches = new Map([...lessons].map((l) => [l.id, l.teaches]));
  return units
    .filter((u) => u.lessons.length)
    .map((unit) => ({
      unit,
      words: [...new Set(unit.lessons.flatMap((l) => teaches.get(l.id) ?? []))],
    }));
}

/** The special stickers those pages make possible. */
export const badgesOn = (pages: ReturnType<typeof albumPages>) =>
  badgesIn(
    new Set(pages.flatMap((p) => p.words)).size,
    pages.map((p) => p.unit.id),
  );
