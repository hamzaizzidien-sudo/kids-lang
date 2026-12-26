import { createSession, type Progress } from "@kids-lang/engine";
import { validateContent, hasErrors } from "@kids-lang/content-schema";
import {
  COURSE,
  SMOOTH_FOLD,
  paperArt,
  concepts,
  getPack,
  getProfile,
  lessons,
  manifest,
  packs,
  profiles,
  sayings,
  units,
  wordsBefore,
} from "../src/content";

describe("bundled content", () => {
  it("ships every pack in the manifest and validates", () => {
    expect([...packs.keys()].sort()).toEqual([...manifest.shippedPacks].sort());
    const issues = validateContent(
      {
        manifest,
        concepts: [...concepts.values()],
        units,
        lessons: [...lessons.values()],
        profiles: [...profiles.values()],
        packs: [...packs.values()],
      },
      { allowDraft: true },
    );
    expect(hasErrors(issues)).toBe(false);
  });

  it("draws every concept, and nothing in it is left to an emoji", () => {
    for (const concept of concepts.values()) {
      expect(paperArt[concept.art]!.length).toBeGreaterThan(5);
    }
  });

  it("knows which words come before each lesson", () => {
    const at = (id: string) => wordsBefore(lessons.get(id)!);
    expect(at("animals-1-1")).toEqual([]);
    expect(at("animals-1-3")).toEqual(["animal.cat", "animal.fish", "animal.dog", "animal.bird"]);
    expect(at("animals-1-8")).toHaveLength(10);
    expect(wordsBefore(SMOOTH_FOLD)).toEqual([]);
  });

  it("runs the course in order: Hello, Family, Animals, then Food", () => {
    expect(COURSE).toHaveLength(32);
    expect([0, 8, 16, 24].map((i) => COURSE[i])).toEqual([
      "hello-1-1",
      "family-1-1",
      "animals-1-1",
      "food-1-1",
    ]);
  });

  // Acceptance: every lesson can be built in any language by switching only the pack.
  it.each(manifest.shippedPacks)("builds every lesson in %s, ending with revision", (lang) => {
    const met: Progress = Object.fromEntries(
      [...concepts.keys()].map((id) => [id, { step: 1, dueDay: 0, activities: [] }]),
    );
    for (const lesson of [...lessons.values(), SMOOTH_FOLD]) {
      const s = createSession(getProfile("3-5"), lesson, getPack(lang), met, {
        met: wordsBefore(lesson),
        sayings,
      });
      expect(s.exercises).toHaveLength(5 + lesson.teaches.length);
      expect(s.exercises.some((e) => e.review)).toBe(true);
    }
  });
});
