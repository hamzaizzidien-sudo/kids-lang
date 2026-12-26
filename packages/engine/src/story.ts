import type { Story, Unit } from "@kids-lang/content-schema";

type Units = ReadonlyArray<Pick<Unit, "id" | "lessons">>;
type Scene = Pick<Story, "id" | "when" | "unitId">;

const find = (stories: readonly Scene[], when: Story["when"], unitId?: string) =>
  stories.find((s) => s.when === when && s.unitId === unitId)?.id;

/** What to tell before a lesson: the opening, once, and the start of its topic, once. */
export function storiesBefore(
  lessonId: string,
  units: Units,
  stories: readonly Scene[],
  told: readonly string[],
): string[] {
  const unit = units.find((u) => u.lessons.some((l) => l.id === lessonId));
  if (!unit) return [];
  return [find(stories, "opening"), find(stories, "start", unit.id)].filter(
    (id): id is string => id !== undefined && !told.includes(id),
  );
}

/**
 * The end of the topic that has just been finished. Once the child has started the next topic it no
 * longer comes up by itself; it can still be watched from the map.
 */
export function storyAfter(
  completed: readonly string[],
  units: Units,
  stories: readonly Scene[],
  told: readonly string[],
): string | undefined {
  const open = units.filter((u) => u.lessons.length);
  const begun = open.filter((u) => u.lessons.some((l) => completed.includes(l.id))).at(-1);
  if (!begun?.lessons.every((l) => completed.includes(l.id))) return undefined;
  const id = find(stories, "end", begun.id);
  return id && !told.includes(id) ? id : undefined;
}

/** Scenes the child has reached, so they can watch them again: topic by topic, in order. */
export function storiesReached(
  completed: readonly string[],
  units: Units,
  stories: readonly Scene[],
  told: readonly string[],
): string[] {
  const reached = ({ id, when, unitId }: Scene) => {
    if (told.includes(id)) return true;
    const lessons = units.find((u) => u.id === unitId)?.lessons ?? [];
    const done = lessons.filter((l) => completed.includes(l.id)).length;
    if (when === "opening") return completed.length > 0;
    return when === "start" ? done > 0 : done > 0 && done === lessons.length;
  };
  return stories.filter(reached).map((s) => s.id);
}
