import { resolve } from "node:path";
import type { Lesson } from "@kids-lang/content-schema";
import { soundsAlike } from "@kids-lang/content-schema";
import { loadContent } from "@kids-lang/content-schema/node";
import { describe, expect, it } from "vitest";
import {
  GAME_KINDS,
  createGame,
  createSession,
  gameFor,
  gameWords,
  playRound,
  wordsIn,
  type GameKind,
  type WordGame,
} from "../src";

const { bundle } = loadContent(resolve(import.meta.dirname, "../../../content"));
const profile = bundle.profiles.find((p) => p.id === "3-5")!;
const course = [...bundle.units]
  .sort((a, b) => a.order - b.order)
  .flatMap((u) => u.lessons.map((ref) => bundle.lessons.find((l) => l.id === ref.id)!));
const es = bundle.packs.find((p) => p.lang === "es")!;
const animals = ["cat", "dog", "fish", "bird", "duck", "horse"].map((a) => `animal.${a}`);
const make = (lesson: Partial<Lesson> = {}, words = animals, seed = 1, kind: GameKind = "bounce") =>
  createGame(kind, {
    profile,
    lesson: { level: 1, kind: "new", ...lesson },
    pack: es,
    words,
    seed,
  })!;

describe("Bounce", () => {
  it("has a round for each bounce, with 2 pads at level 1 and 3 later", () => {
    expect(make().rounds).toHaveLength(8);
    expect(make().rounds.every((r) => r.choices.length === 2)).toBe(true);
    expect(make({ level: 2 }).rounds.every((r) => r.choices.length === 3)).toBe(true);
    expect(make({ kind: "bigFold" }).rounds).toHaveLength(12);
  });

  it("always offers the word asked for, on either side, and never asks twice running", () => {
    const sides = new Set<number>();
    for (let seed = 0; seed < 40; seed++) {
      const { rounds } = make({}, animals, seed);
      rounds.forEach((r, i) => {
        expect(new Set(r.choices).size).toBe(r.choices.length);
        expect(r.choices).toContain(r.answer);
        expect(r.prompt.conceptId).toBe(r.answer);
        if (i) expect(r.answer).not.toBe(rounds[i - 1]!.answer);
        sides.add(r.choices.indexOf(r.answer));
      });
    }
    expect([...sides].sort()).toEqual([0, 1]);
  });

  it("keeps words that sound alike off the same screen", () => {
    const text = (id: string) => es.lexemes[id]!.text;
    for (let seed = 0; seed < 40; seed++) {
      for (const { choices } of make({}, animals, seed).rounds) {
        expect(soundsAlike(text(choices[0]!), text(choices[1]!))).toBe(false);
      }
    }
  });

  it("goes up on the right pad, and carries on after a wrong one", () => {
    const start = make();
    const { answer, choices } = start.rounds[0]!;
    const slip = playRound(
      start,
      choices.find((p) => p !== answer)!,
    );
    expect(slip).toMatchObject({ correct: false, next: { index: 0, misses: 1 } });
    const then = playRound(slip.next, answer);
    expect(then).toMatchObject({ correct: true, perfect: false, next: { index: 1, misses: 0 } });
    expect(playRound(start, answer).perfect).toBe(true);
    let game: WordGame = start;
    for (const r of start.rounds) game = playRound(game, r.answer).next;
    expect(game.index).toBe(8);
    expect(playRound(game, answer).correct).toBe(false);
  });

  it("needs two words this language has", () => {
    const lesson = { level: 1, kind: "new" } as const;
    const words = ["animal.cat", "x.y"];
    expect(createGame("bounce", { profile, lesson, pack: es, words })).toBeUndefined();
  });

  it("uses only met words, and new ones once they've been in 3 activities", () => {
    course.forEach((lesson, n) => {
      const met = course.slice(0, n).flatMap((l) => l.teaches);
      for (let seed = 0; seed < 10; seed++) {
        const { exercises } = createSession(profile, lesson, es, {}, { seed, met });
        const words = gameWords(exercises, met);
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

describe("Peekaboo", () => {
  it("has 6 rounds behind up to 3 flaps, and never hides a saying", () => {
    const words = [...animals, "greeting.hello", "greeting.no"];
    const game = createGame("peekaboo", {
      profile,
      lesson: { level: 1, kind: "new" },
      pack: es,
      words,
      sayings: new Set(["greeting.hello", "greeting.no"]),
    })!;
    expect(game.rounds).toHaveLength(6);
    expect(game.rounds.every((r) => r.choices.length === 3)).toBe(true);
    // Each flap can say who is behind it.
    for (const id of game.rounds.flatMap((r) => r.choices)) {
      expect(id).toMatch(/^animal/);
      expect(game.words[id]!.audio).toBeTruthy();
    }
  });
});

describe("Paper boats", () => {
  it("sends 4 boats to each sea, at least one to every island, never the same twice running", () => {
    for (let seed = 0; seed < 40; seed++) {
      for (const words of [animals, animals.slice(0, 3), animals.slice(0, 2)]) {
        const { rounds } = make({}, words, seed, "boats");
        expect(rounds).toHaveLength(8);
        for (const sea of [rounds.slice(0, 4), rounds.slice(4)]) {
          const islands = sea[0]!.choices;
          expect(sea.every((r) => r.choices === islands)).toBe(true);
          expect(new Set(sea.map((r) => r.answer))).toEqual(new Set(islands));
        }
        rounds.forEach((r, i) => i && expect(r.answer).not.toBe(rounds[i - 1]!.answer));
      }
    }
  });
});

describe("every game", () => {
  it.each(GAME_KINDS)("%s asks for a picture that's there, with 2 words or more", (kind) => {
    for (let seed = 0; seed < 30; seed++) {
      for (const words of [animals, animals.slice(0, 3), animals.slice(0, 2)]) {
        const game = make({}, words, seed, kind);
        expect(game.rounds.length).toBeGreaterThanOrEqual(6);
        game.rounds.forEach((r, i) => {
          expect(r.choices).toContain(r.answer);
          expect(new Set(r.choices).size).toBe(r.choices.length);
          expect(r.choices.length).toBeLessThanOrEqual(3);
          if (i) expect(r.answer).not.toBe(game.rounds[i - 1]!.answer);
        });
      }
    }
  });
});

describe("Paper planes", () => {
  it("changes only the wish that came true", () => {
    const { rounds } = make({}, animals, 5, "planes");
    rounds.slice(1).forEach((r, i) => {
      const before = rounds[i]!;
      r.choices.forEach((id, n) => {
        if (before.choices[n] === before.answer) expect(id).not.toBe(before.answer);
        else expect(id).toBe(before.choices[n]);
      });
    });
  });
});

describe("which game", () => {
  const topic = [...Array(7).fill("new"), "bigFold"] as Array<Lesson["kind"]>;
  it("is a different one for all 8 lessons of a topic with things to hide", () => {
    const orders = [1, 2, 3].map((n) => topic.map((kind, i) => gameFor({ kind }, i, true, n)));
    for (const games of orders) {
      expect(new Set(games)).toEqual(new Set(GAME_KINDS));
      expect(games[7]).toBe("bounce");
    }
    expect(new Set(orders.map((o) => o.join())).size).toBe(3);
  });

  it("never hides sayings, or repeats two lessons running", () => {
    const games = topic.map((kind, place) => gameFor({ kind }, place, false));
    games.forEach((g, i) => i && expect(g).not.toBe(games[i - 1]));
    expect(games).not.toContain("peekaboo");
    expect(new Set(games).size).toBe(7);
  });
});
