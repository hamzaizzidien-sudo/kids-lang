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
  stillAsked,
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

describe("Peekaboo and Night light", () => {
  it.each(["peekaboo", "lantern"] as const)("%s has 6 rounds, and never hides a saying", (kind) => {
    const words = [...animals, "greeting.hello", "greeting.no"];
    const game = createGame(kind, {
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

describe("the shop and the band", () => {
  const [shop, band] = (["shop", "band"] as const).map((k) => make({}, animals, 3, k)) as [
    WordGame,
    WordGame,
  ];
  const second = (game: WordGame) => playRound(game, game.rounds[0]!.answer).next;

  it("start with one word, then ask for two", () => {
    for (const { rounds } of [shop, band]) {
      expect(rounds.map((r) => r.asks.length)).toEqual([1, 2, 2, 2, 2, 2]);
      for (const r of rounds) {
        expect(new Set(r.asks).size).toBe(r.asks.length);
        expect(r.asks[0]).toBe(r.answer);
        for (const id of r.asks) expect(r.choices).toContain(id);
      }
    }
  });

  it("always leave something on the shelf, even with only 2 words", () => {
    for (const words of [animals, animals.slice(0, 2)]) {
      for (const r of make({ level: 3 }, words, 1, "shop").rounds) {
        expect(r.asks.length).toBeLessThan(r.choices.length);
      }
    }
    expect(make({ level: 3 }, animals, 1, "band").rounds.at(-1)!.asks).toHaveLength(3);
  });

  it("take shopping in any order, but a tune only in the right one", () => {
    const bought = playRound(second(shop), shop.rounds[1]!.asks[1]!);
    expect(bought).toMatchObject({ correct: true, next: { index: 1 } });
    expect(stillAsked(bought.next)).toEqual([shop.rounds[1]!.asks[0]]);
    // The same thing isn't wanted twice.
    expect(playRound(bought.next, shop.rounds[1]!.asks[1]!).correct).toBe(false);
    expect(playRound(bought.next, shop.rounds[1]!.asks[0]!).next.index).toBe(2);

    const [one, two] = band.rounds[1]!.asks as [string, string];
    expect(playRound(second(band), two).correct).toBe(false);
    const started = playRound(second(band), one).next;
    // A slip keeps what's already been played.
    expect(stillAsked(playRound(started, one).next)).toEqual([two]);
    expect(playRound(started, two).next).toMatchObject({ index: 2, found: [] });
  });
});

describe("which game", () => {
  const topic = [...Array(7).fill("new"), "bigFold"] as Array<Lesson["kind"]>;
  // The first topic is things to say.
  const topics = [...Array(6).keys()].map((n) =>
    topic.map((kind, place) => gameFor({ kind }, place, n > 0, n)),
  );

  it("opens the course and ends every Big Fold with Bounce", () => {
    expect(topics[0]![0]).toBe("bounce");
    expect(topics.every((games) => games[7] === "bounce")).toBe(true);
  });

  it("is never the same twice in a topic, or two lessons running", () => {
    for (const games of topics) {
      expect(new Set(games.slice(0, 7)).size).toBe(7);
    }
    topics.flat().forEach((g, i, all) => i && expect(g).not.toBe(all[i - 1]));
  });

  it("gets round to every game in 3 topics", () => {
    const met = new Set(topics.slice(0, 3).flat());
    expect([...GAME_KINDS].filter((kind) => !met.has(kind))).toEqual([]);
  });

  it("never hides sayings", () => {
    for (let n = 0; n < 6; n++) {
      const games = topic.map((kind, place) => gameFor({ kind }, place, false, n));
      expect(games).not.toContain("peekaboo");
      expect(games).not.toContain("lantern");
    }
  });
});
