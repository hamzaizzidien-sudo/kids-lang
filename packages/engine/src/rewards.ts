import type { AgeBandProfile } from "@kids-lang/content-schema";
import { createRng, shuffle } from "./rng";
import type { ExerciseView } from "./types";

/**
 * Stars, the paper chain, gift boxes and missions. The rules never take anything away: a chain
 * that runs out is finished and hung up, a box is never empty, and rewards stop after a few
 * lessons so that nobody is pulled into playing all day (UK Children's Code).
 */
export type MissionId = "lessons" | "games" | "find" | "chain" | "say";

/** What a mission asks for. All three can be done in two lessons. */
export const MISSION_GOALS: Readonly<Record<MissionId, number>> = {
  lessons: 2,
  games: 2,
  find: 10,
  chain: 1,
  say: 2,
};
export type Tally = Partial<Record<MissionId, number>>;

export interface Chain {
  /** One for each day with a lesson. */
  links: number;
  lastDay?: number;
  /** Each holds the chain together over one missed day, by itself. */
  clips: number;
  /** Rest days taken in this week. */
  week: number;
  rested: number;
  /** Chains that are finished and hung up, by length. */
  finished: readonly number[];
}

/** What the latest lesson and its game brought, for the screens that show it. */
export interface Earned {
  stars: number;
  link: boolean;
  clip: boolean;
  /** A clip was used, and the chain held over a missed day. */
  held: boolean;
  /** A special paper for a milestone in the chain. */
  special?: string;
  missions: readonly MissionId[];
  /** Special stickers for the album. */
  badges: readonly string[];
}

export interface Today {
  day: number;
  lessons: number;
  missions: readonly MissionId[];
  tally: Tally;
}

/** Days a week a family means to play. The rest are rest days, and never break the chain. */
export type ChainGoal = 3 | 5 | 7;

export interface Rewards {
  stars: number;
  /** Papers and scenery, bought or given. */
  items: readonly string[];
  chain: Chain;
  goal: ChainGoal;
  /** Gift boxes still to open. */
  boxes: number;
  /** Special stickers earned, kept for good. */
  badges: readonly string[];
  today?: Today;
  earned: Earned;
}

export type Gift =
  { kind: "stars"; stars: number } | { kind: "clip" } | { kind: "item"; item: string };

/** Starting numbers, to be tuned with real play. */
export const STARS = { lesson: 10, bigFold: 20, mission: 5, box: 25 } as const;
export const PRICES = { paper: 50, scenery: 150 } as const;
/** After this many lessons in a day the child can play on, but Mina suggests a rest. */
export const LESSONS_A_DAY = 3;
const MISSIONS_A_DAY = 3;
const LINKS_PER_CLIP = 7;
const MOST_CLIPS = 2;
const LESSONS_PER_BOX = 4;
/** Chain length → the special paper it unlocks. */
export const MILESTONES: Readonly<Record<number, string>> = {
  7: "paper.gold",
  30: "paper.rainbow",
  50: "paper.night",
  100: "paper.crystal",
};

const NOTHING: Earned = {
  stars: 0,
  link: false,
  clip: false,
  held: false,
  missions: [],
  badges: [],
};
export const NEW_REWARDS: Rewards = {
  stars: 0,
  items: [],
  chain: { links: 0, clips: 0, week: 0, rested: 0, finished: [] },
  goal: 5,
  boxes: 0,
  badges: [],
  earned: NOTHING,
};

/** Weeks start on a Monday. Day 0 was a Thursday. */
const weekOf = (day: number) => Math.floor((day + 3) / 7);

/** Today's three missions: the same all day, and different for each child. */
export function missionsFor(day: number, child: string): MissionId[] {
  const salt = [...child].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 100_003, 7);
  const all = Object.keys(MISSION_GOALS) as MissionId[];
  return shuffle(all, createRng(day * 101 + salt)).slice(0, MISSIONS_A_DAY);
}

/** Today so far, or a fresh start if the day has changed. */
export function todayFor(rewards: Rewards, day: number, child: string): Today {
  if (rewards.today?.day === day) return rewards.today;
  return { day, lessons: 0, missions: missionsFor(day, child), tally: {} };
}

export const missionDone = (id: MissionId, tally: Tally) => (tally[id] ?? 0) >= MISSION_GOALS[id];

const NOT_FINDING: ReadonlySet<string> = new Set(["meet", "dragMatch", "paperPairs"]);

/** What a lesson's activities count towards. */
export function tallyOf(exercises: readonly ExerciseView[]): Tally {
  const tally = { say: 0, find: 0 };
  for (const v of exercises) {
    if (v.template === "sayIt") tally.say++;
    else if (!NOT_FINDING.has(v.template)) tally.find++;
  }
  return tally;
}

/** Gets the chain as far as today: first with rest days, then with clips. */
function bridge(chain: Chain, day: number, goal: ChainGoal) {
  const { lastDay } = chain;
  let { clips, week, rested } = chain;
  let holds = true;
  for (let d = (lastDay ?? day) + 1; d < day && holds; d++) {
    if (weekOf(d) !== week) [week, rested] = [weekOf(d), 0];
    if (rested < 7 - goal) rested++;
    else if (clips > 0) clips--;
    else holds = false;
  }
  if (!holds || weekOf(day) !== week) [week, rested] = [weekOf(day), 0];
  return { clips, week, rested, holds };
}

/** Adds today's link. A chain that has run out is hung up, and a new one starts. */
export function addLink(chain: Chain, day: number, goal: ChainGoal): Chain {
  // A clock that has gone backwards costs nothing.
  if (chain.lastDay !== undefined && day <= chain.lastDay) return chain;
  const { holds, week, rested, ...bridged } = bridge(chain, day, goal);
  let { clips } = bridged;
  if (!holds) {
    const finished = [...chain.finished, chain.links];
    return { links: 1, lastDay: day, clips, week, rested, finished };
  }
  const links = chain.links + 1;
  if (links % LINKS_PER_CLIP === 0) clips = Math.min(MOST_CLIPS, clips + 1);
  return { ...chain, links, lastDay: day, clips, week, rested };
}

export const longestChain = ({ links, finished }: Chain) => Math.max(links, ...finished);

export interface LessonDone {
  profile: Pick<AgeBandProfile, "rewards">;
  day: number;
  /** Which child, so two children get different missions. */
  child: string;
  bigFold: boolean;
  /** Its place in the topic, from 0, the first time it's finished. */
  firstTimeAt?: number;
  exercises: readonly ExerciseView[];
}

export function rewardLesson(before: Rewards, done: LessonDone): Rewards {
  const { profile, day, bigFold, firstTimeAt, exercises } = done;
  const has = (reward: AgeBandProfile["rewards"][number]) => profile.rewards.includes(reward);
  const today = todayFor(before, day, done.child);
  const lessons = today.lessons + 1;
  const next: Rewards = { ...before, today: { ...today, lessons }, earned: NOTHING };

  if (has("collections")) {
    if (lessons <= LESSONS_A_DAY) {
      const stars = bigFold ? STARS.bigFold : STARS.lesson;
      next.stars += stars;
      next.earned = { ...next.earned, stars };
    }
    if (firstTimeAt !== undefined && (firstTimeAt + 1) % LESSONS_PER_BOX === 0) next.boxes++;
  }
  if (has("streak")) {
    const chain = addLink(before.chain, day, before.goal);
    if (chain !== before.chain) {
      const special = MILESTONES[chain.links];
      const isNew = special && !before.items.includes(special) ? special : undefined;
      next.chain = chain;
      if (isNew) next.items = [...next.items, isNew];
      const { holds, clips } = bridge(before.chain, day, before.goal);
      const clip = holds && chain.clips > clips;
      const held = holds && clips < before.chain.clips;
      next.earned = { ...next.earned, link: true, clip, held, special: isNew };
    }
  }
  return has("quests")
    ? count(next, { ...tallyOf(exercises), lessons: 1, chain: Number(next.earned.link) })
    : next;
}

/** Adds any special stickers that are new. */
export function addBadges(rewards: Rewards, badges: readonly string[]): Rewards {
  const fresh = badges.filter((id) => !rewards.badges.includes(id));
  if (!fresh.length) return rewards;
  const earned = { ...rewards.earned, badges: [...rewards.earned.badges, ...fresh] };
  return { ...rewards, badges: [...rewards.badges, ...fresh], earned };
}

/** The game was played to its end. */
export function rewardGame(
  before: Rewards,
  { profile, rounds }: Pick<LessonDone, "profile"> & { rounds: number },
): Rewards {
  return profile.rewards.includes("quests") ? count(before, { games: 1, find: rounds }) : before;
}

/** Counts towards today's missions, and pays for any that are now done. */
function count(rewards: Rewards, more: Tally): Rewards {
  const { today, earned } = rewards;
  if (!today || today.lessons > LESSONS_A_DAY) return rewards;
  const tally: Tally = { ...today.tally };
  for (const [id, n] of Object.entries(more) as Array<[MissionId, number]>) {
    tally[id] = (tally[id] ?? 0) + n;
  }
  const finished = today.missions.filter(
    (id) => missionDone(id, tally) && !missionDone(id, today.tally),
  );
  return {
    ...rewards,
    stars: rewards.stars + finished.length * STARS.mission,
    today: { ...today, tally },
    earned: { ...earned, missions: [...earned.missions, ...finished] },
  };
}

export const priceOf = (item: string): number =>
  item.startsWith("scenery.") ? PRICES.scenery : PRICES.paper;

/** Swaps stars for something. Nothing happens if there aren't enough yet. */
export function buy(rewards: Rewards, item: string): Rewards {
  const price = priceOf(item);
  if (rewards.items.includes(item) || rewards.stars < price) return rewards;
  return { ...rewards, stars: rewards.stars - price, items: [...rewards.items, item] };
}

/** What's in the three boxes. Every one is worth having, whichever the child picks. */
export function giftsFor(rewards: Rewards, shop: readonly string[], seed: number): Gift[] {
  const rng = createRng(seed);
  const [first, second] = shuffle(
    shop.filter((id) => !rewards.items.includes(id)),
    rng,
  );
  const stars: Gift = { kind: "stars", stars: STARS.box };
  const item = (id?: string): Gift => (id ? { kind: "item", item: id } : stars);
  const third: Gift = rewards.chain.clips < MOST_CLIPS ? { kind: "clip" } : item(second);
  return shuffle([item(first), stars, third], rng);
}

export function openBox(rewards: Rewards, gift: Gift): Rewards {
  if (!rewards.boxes) return rewards;
  const next = { ...rewards, boxes: rewards.boxes - 1 };
  if (gift.kind === "stars") return { ...next, stars: next.stars + gift.stars };
  if (gift.kind === "item") {
    return { ...next, items: [...new Set([...next.items, gift.item])] };
  }
  const clips = Math.min(MOST_CLIPS, next.chain.clips + 1);
  return { ...next, chain: { ...next.chain, clips } };
}
