import type { AgeBandProfile } from "@kids-lang/content-schema";
import { describe, expect, it } from "vitest";
import {
  NEW_REWARDS,
  addBadges,
  addLink,
  buy,
  giftsFor,
  longestChain,
  missionsFor,
  openBox,
  rewardGame,
  rewardLesson,
  todayFor,
  type ChainGoal,
  type LessonDone,
  type Rewards,
} from "../src";

const profile: Pick<AgeBandProfile, "rewards"> = {
  rewards: ["stickers", "world", "streak", "collections", "quests"],
};
/** A Monday. */
const MONDAY = 4;
const lesson = (day: number, more: Partial<LessonDone> = {}): LessonDone => ({
  profile,
  day,
  child: "bee",
  bigFold: false,
  exercises: [],
  ...more,
});
const chainOver = (days: number[], goal: ChainGoal) =>
  days.reduce((chain, d) => addLink(chain, MONDAY + d, goal), NEW_REWARDS.chain);
const range = (n: number, from = 0) => Array.from({ length: n }, (_, i) => from + i);

describe("stars", () => {
  it("come from lessons, with more for a Big Fold, and stop after 3 lessons a day", () => {
    let r = rewardLesson(NEW_REWARDS, lesson(MONDAY));
    expect(r).toMatchObject({ stars: 10, earned: { stars: 10 } });
    r = rewardLesson(r, lesson(MONDAY, { bigFold: true }));
    r = rewardLesson(r, lesson(MONDAY));
    expect(r.earned.stars).toBe(10);
    const enough = r.stars;
    r = rewardGame(rewardLesson(r, lesson(MONDAY)), { profile, rounds: 50 });
    expect(r.stars).toBe(enough);
    expect(r.earned).toMatchObject({ stars: 0, missions: [] });
    expect(rewardLesson(r, lesson(MONDAY + 1)).stars).toBeGreaterThan(enough);
  });

  it("buy papers and scenery, once, and only when there are enough", () => {
    const rich: Rewards = { ...NEW_REWARDS, stars: 210 };
    const one = buy(rich, "scenery.boat");
    expect(one).toMatchObject({ stars: 60, items: ["scenery.boat"] });
    expect(buy(one, "scenery.boat")).toBe(one);
    expect(buy(one, "scenery.sun")).toBe(one);
    expect(buy(one, "paper.dots").stars).toBe(10);
  });

  it("follow the age band", () => {
    const none = { rewards: ["stickers"] as AgeBandProfile["rewards"] };
    const r = rewardLesson(NEW_REWARDS, lesson(MONDAY, { profile: none, firstTimeAt: 3 }));
    expect(rewardGame(r, { profile: none, rounds: 9 })).toMatchObject({
      stars: 0,
      boxes: 0,
      chain: { links: 0 },
    });
  });
});

describe("the paper chain", () => {
  it("grows by one link a day, however many lessons", () => {
    expect(chainOver([0, 0, 1, 1, 1], 7).links).toBe(2);
    expect(chainOver([3, 1], 7)).toMatchObject({ links: 1, finished: [] });
  });

  it("lets rest days pass, by the family's goal", () => {
    // Play five days, take the weekend off.
    expect(chainOver([0, 1, 2, 3, 4, 7, 8], 5)).toMatchObject({ links: 7, finished: [] });
    // Three days a week, every week.
    expect(chainOver([0, 2, 4, 7, 9, 11, 14], 3)).toMatchObject({ links: 7, finished: [] });
    expect(chainOver([0, 1, 5], 5)).toMatchObject({ links: 1, finished: [2] });
  });

  it("uses a clip for a missed day, earned every 7 links and kept to 2", () => {
    const week = chainOver(range(7), 7);
    expect(week).toMatchObject({ links: 7, clips: 1 });
    expect(addLink(week, MONDAY + 8, 7)).toMatchObject({ links: 8, clips: 0, finished: [] });
    expect(chainOver(range(28), 7).clips).toBe(2);
  });

  it("says when a clip held it together", () => {
    let r = NEW_REWARDS;
    for (const d of range(7)) r = rewardLesson(r, lesson(MONDAY + d));
    r = { ...r, goal: 7 };
    r = rewardLesson(r, lesson(MONDAY + 8));
    expect(r).toMatchObject({ chain: { links: 8, clips: 0 }, earned: { held: true, clip: false } });
    expect(rewardLesson(r, lesson(MONDAY + 9)).earned.held).toBe(false);
    expect(rewardLesson(r, lesson(MONDAY + 30)).earned).toMatchObject({ link: true, held: false });
  });

  it("is hung up when it runs out, never lost", () => {
    const back = chainOver([...range(10), 60], 7);
    expect(back).toMatchObject({ links: 1, finished: [10] });
    expect(longestChain(back)).toBe(10);
  });

  it("unlocks a special paper at 7 links, once", () => {
    let r = NEW_REWARDS;
    for (const d of range(7)) r = rewardLesson(r, lesson(MONDAY + d));
    expect(r.earned).toMatchObject({ link: true, clip: true, special: "paper.gold" });
    for (const d of range(7, 40)) r = rewardLesson(r, lesson(MONDAY + d));
    expect(r.earned.special).toBeUndefined();
    expect(r.items).toEqual(["paper.gold"]);
  });
});

describe("missions", () => {
  it("are 3 different ones, the same all day, changing between days and children", () => {
    const days = range(30).map((d) => missionsFor(d, "bee").join());
    expect(days.every((m) => new Set(m.split(",")).size === 3)).toBe(true);
    expect(new Set(days).size).toBeGreaterThan(8);
    expect(missionsFor(3, "bee").join()).toBe(days[3]);
    expect(range(30).some((d) => missionsFor(d, "kit").join() !== days[d])).toBe(true);
  });

  it("pay 5 stars each, once, and start again the next day", () => {
    let r: Rewards = {
      ...NEW_REWARDS,
      today: { day: MONDAY, lessons: 0, missions: ["lessons", "games", "find"], tally: {} },
    };
    r = rewardGame(rewardLesson(r, lesson(MONDAY)), { profile, rounds: 8 });
    expect(r).toMatchObject({ stars: 10, earned: { missions: [] } });
    r = rewardGame(rewardLesson(r, lesson(MONDAY)), { profile, rounds: 8 });
    expect(r).toMatchObject({ stars: 35, earned: { missions: ["lessons", "games", "find"] } });
    r = rewardGame(rewardLesson(r, lesson(MONDAY)), { profile, rounds: 8 });
    expect(r).toMatchObject({ stars: 45, earned: { missions: [] } });
    r = { ...r, today: { ...r.today!, missions: ["chain", "say", "find"], tally: {} } };
    expect(rewardLesson(r, lesson(MONDAY)).earned.missions).toEqual([]);
    expect(
      rewardLesson(
        { ...r, today: { ...r.today!, day: MONDAY + 1, lessons: 0 } },
        lesson(MONDAY + 1),
      ).earned.missions,
    ).toEqual(["chain"]);
    expect(todayFor(r, MONDAY + 1, "bee")).toMatchObject({ lessons: 0, tally: {} });
  });
});

it("adds each special sticker once, and never drops one", () => {
  const one = addBadges(NEW_REWARDS, ["words.5"]);
  expect(one).toMatchObject({ badges: ["words.5"], earned: { badges: ["words.5"] } });
  expect(addBadges(one, ["words.5"])).toBe(one);
  const later = addBadges(rewardLesson(one, lesson(MONDAY)), ["chain.7"]);
  expect(later).toMatchObject({ badges: ["words.5", "chain.7"], earned: { badges: ["chain.7"] } });
});

describe("gift boxes", () => {
  const shop = ["paper.dots", "paper.checks", "scenery.boat"];

  it("come after lessons 4 and 8, the first time", () => {
    const boxes = (firstTimeAt?: number) =>
      rewardLesson(NEW_REWARDS, lesson(MONDAY, { firstTimeAt })).boxes;
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(boxes)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
    expect(boxes()).toBe(0);
  });

  it("always hold something good, and never something the child has", () => {
    for (const [items, clips] of [
      [[], 0],
      [["paper.dots"], 2],
      [shop, 2],
    ] as Array<[string[], number]>) {
      const chain = { ...NEW_REWARDS.chain, clips };
      const before: Rewards = { ...NEW_REWARDS, items, chain, boxes: 1 };
      for (let seed = 0; seed < 20; seed++) {
        const gifts = giftsFor(before, shop, seed);
        expect(gifts).toHaveLength(3);
        for (const gift of gifts) {
          const after = openBox(before, gift);
          expect(after.boxes).toBe(0);
          const worth = (r: Rewards) => r.stars + r.items.length + r.chain.clips;
          expect(worth(after)).toBeGreaterThan(worth(before));
          expect(openBox(after, gift)).toBe(after);
        }
      }
    }
  });
});

it("a week of play with missed days only ever goes up", () => {
  let r: Rewards = { ...NEW_REWARDS, goal: 7 };
  let place = 0;
  // Two lessons a day. Day 7 is missed after a clip was earned, then a long gap from day 10.
  for (const d of [...range(7), 8, 9, 16]) {
    for (let i = 0; i < 2; i++) {
      const before = r;
      r = rewardLesson(r, lesson(MONDAY + d, { firstTimeAt: place++ % 8 }));
      r = rewardGame(r, { profile, rounds: 8 });
      expect(r.stars).toBeGreaterThan(before.stars);
      expect(longestChain(r.chain)).toBeGreaterThanOrEqual(longestChain(before.chain));
    }
  }
  expect(r.chain).toMatchObject({ links: 1, finished: [9] });
  expect(r).toMatchObject({ boxes: 5, items: ["paper.gold"] });
  // Enough for something new every couple of days.
  expect(r.stars).toBeGreaterThan(250);
});
