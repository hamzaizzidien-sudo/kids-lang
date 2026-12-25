import { resolve } from "node:path";
import type { Lesson } from "@kids-lang/content-schema";
import { soundsAlike } from "@kids-lang/content-schema";
import { loadContent } from "@kids-lang/content-schema/node";
import { describe, expect, it } from "vitest";
import {
  bounceOn,
  bounceWords,
  createBounce,
  createSession,
  wordsIn,
  type BounceGame,
} from "../src";

const { bundle } = loadContent(resolve(import.meta.dirname, "../../../content"));
const profile = bundle.profiles.find((p) => p.id === "3-5")!;
const course = [...bundle.units]
  .sort((a, b) => a.order - b.order)
  .flatMap((u) => u.lessons.map((ref) => bundle.lessons.find((l) => l.id === ref.id)!));
const es = bundle.packs.find((p) => p.lang === "es")!;
const animals = ["cat", "dog", "fish", "bird", "duck", "horse"].map((a) => `animal.${a}`);
const make = (lesson: Partial<Lesson> = {}, words = animals, seed = 1) =>
  createBounce(profile, { level: 1, kind: "new", ...lesson }, es, words, seed)!;

describe("Bounce", () => {
  it("has a round for each bounce, with 2 pads at level 1 and 3 later", () => {
    expect(make().rounds).toHaveLength(8);
    expect(make().rounds.every((r) => r.pads.length === 2)).toBe(true);
    expect(make({ level: 2 }).rounds.every((r) => r.pads.length === 3)).toBe(true);
    expect(make({ kind: "bigFold" }).rounds).toHaveLength(12);
  });

  it("always offers the word asked for, on either side, and never asks twice running", () => {
    const sides = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const { rounds } = make({}, animals, seed);
      rounds.forEach((r, i) => {
        expect(new Set(r.pads).size).toBe(r.pads.length);
        expect(r.pads).toContain(r.answer);
        expect(r.prompt.conceptId).toBe(r.answer);
        if (i) expect(r.answer).not.toBe(rounds[i - 1]!.answer);
        sides.add(r.pads.indexOf(r.answer));
      });
    }
    expect([...sides].sort()).toEqual([0, 1]);
  });

  it("keeps words that sound alike off the same screen", () => {
    const text = (id: string) => es.lexemes[id]!.text;
    for (let seed = 0; seed < 40; seed++) {
      for (const { pads } of make({}, animals, seed).rounds) {
        expect(soundsAlike(text(pads[0]!), text(pads[1]!))).toBe(false);
      }
    }
  });

  it("goes up on the right pad, and carries on after a wrong one", () => {
    const start = make();
    const { answer, pads } = start.rounds[0]!;
    const slip = bounceOn(
      start,
      pads.find((p) => p !== answer)!,
    );
    expect(slip).toMatchObject({ correct: false, next: { index: 0, misses: 1 } });
    const then = bounceOn(slip.next, answer);
    expect(then).toMatchObject({ correct: true, perfect: false, next: { index: 1, misses: 0 } });
    expect(bounceOn(start, answer).perfect).toBe(true);
    let game: BounceGame = start;
    for (const r of start.rounds) game = bounceOn(game, r.answer).next;
    expect(game.index).toBe(8);
    expect(bounceOn(game, answer).correct).toBe(false);
  });

  it("needs two words this language has", () => {
    expect(createBounce(profile, { level: 1, kind: "new" }, es, ["animal.cat", "x.y"])).toBe(
      undefined,
    );
  });

  it("uses only met words, and new ones once they've been in 3 activities", () => {
    course.forEach((lesson, n) => {
      const met = course.slice(0, n).flatMap((l) => l.teaches);
      for (let seed = 0; seed < 10; seed++) {
        const { exercises } = createSession(profile, lesson, es, {}, { seed, met });
        const words = bounceWords(exercises, met);
        expect(words.length).toBeGreaterThanOrEqual(2);
        for (const id of words.filter((w) => !met.includes(w))) {
          expect(lesson.teaches).toContain(id);
          if (!met.length) continue;
          expect(exercises.filter((v) => wordsIn(v).includes(id)).length).toBeGreaterThan(2);
        }
      }
    });
  });
});
