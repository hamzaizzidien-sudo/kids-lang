import {
  MILESTONES,
  MISSION_GOALS,
  NEW_REWARDS,
  createSession,
  isKnown,
  dayOf,
  tallyOf,
  type Rewards,
} from "@kids-lang/engine";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router } from "expo-router";
import Album from "../src/app/album";
import Earned from "../src/app/earned";
import GiftScreen from "../src/app/gift";
import Missions from "../src/app/missions";
import MyWorld from "../src/app/my-world";
import { COURSE, findLesson, getPack, getProfile, sayings, wordsBefore } from "../src/content";
import "../src/lib/i18n";
import { enGB } from "../src/lib/strings";
import { useApp } from "../src/lib/store";
import { BADGES, PAGES, badgesFor } from "../src/rewards/badges";
import { PATTERNS, SHOP, isPaper, pieceArt } from "../src/rewards/art";

jest.mock("expo-router", () => ({
  router: { replace: jest.fn(), dismissTo: jest.fn(), push: jest.fn() },
  useLocalSearchParams: () => ({ crease: "hello-1-4" }),
  Redirect: () => null,
}));

const child = () => useApp.getState().profiles[0]!;
const start = (rewards: Partial<Rewards>) =>
  act(() => {
    useApp.setState({ profiles: [], activeId: undefined });
    const { addProfile, selectProfile } = useApp.getState();
    selectProfile(addProfile("Bee", "silly"));
    useApp.setState((s) => ({
      profiles: s.profiles.map((p) => ({ ...p, rewards: { ...NEW_REWARDS, ...rewards } })),
    }));
  });

describe("rewards", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => jest.useRealTimers());

  it("has art and a name for everything a child can own", () => {
    for (const item of [...SHOP, ...Object.values(MILESTONES)]) {
      expect(enGB.items).toHaveProperty([item]);
      expect(isPaper(item) ? PATTERNS[item] : pieceArt(item)).toBeTruthy();
    }
    expect(SHOP.some((item) => Object.values(MILESTONES).includes(item))).toBe(false);
  });

  it("asks only for missions that any two lessons in a row can finish", () => {
    const tallies = COURSE.map((id) => {
      const lesson = findLesson(id)!;
      const runs = [1, 2, 3, 4, 5].map((seed) => {
        const met = wordsBefore(lesson);
        const options = { seed, met, sayings };
        const s = createSession(getProfile("3-5"), lesson, getPack("es"), {}, options);
        return tallyOf(s.exercises);
      });
      const least = (k: "find" | "say") => Math.min(...runs.map((r) => r[k] ?? 0));
      return { id, say: least("say"), find: least("find") };
    });
    const short = tallies.slice(1).flatMap((b, i) => {
      const a = tallies[i]!;
      // Every game has at least 6 rounds of finding.
      const find = a.find + b.find + 12;
      return [
        ...(a.say + b.say < MISSION_GOALS.say ? [`${a.id} say`] : []),
        ...(find < MISSION_GOALS.find ? [`${a.id} find`] : []),
      ];
    });
    expect(short).toEqual([]);
  });

  it("shows the stars, then the gift box, then the map", async () => {
    await start({ stars: 20, boxes: 1, earned: { ...NEW_REWARDS.earned, stars: 20, link: true } });
    const { unmount } = await render(<Earned />);
    expect(screen.getByTestId("stars")).toHaveTextContent("20");
    await fireEvent.press(screen.getByTestId("earned-next"));
    expect(router.replace).toHaveBeenCalledWith(expect.objectContaining({ pathname: "/gift" }));
    await unmount();

    await render(<GiftScreen />);
    expect(screen.queryByTestId("gift-next")).toBeNull();
    await fireEvent.press(screen.getByTestId("gift-box-1"));
    // One box each: the others stay shut.
    await fireEvent.press(screen.getByTestId("gift-box-2"));
    expect(child().rewards.boxes).toBe(0);
    const { stars, items, chain } = child().rewards;
    expect(stars - 20 + items.length + chain.clips).toBeGreaterThan(0);
    await fireEvent.press(screen.getByTestId("gift-next"));
    expect(router.dismissTo).toHaveBeenCalledWith({
      pathname: "/world",
      params: { crease: "hello-1-4" },
    });
  });

  it("lets a child try anything, get what they can, and never spends twice", async () => {
    await start({ stars: 60 });
    await render(<MyWorld />);
    await fireEvent(screen.getByTestId("my-world"), "layout", {
      nativeEvent: { layout: { width: 340, height: 300 } },
    });
    await fireEvent.press(screen.getByTestId("item-scenery.boat"));
    expect(screen.queryByTestId("get-it")).toBeNull();
    await fireEvent.press(screen.getByTestId("item-paper.stars"));
    expect(screen.getByTestId("sky-paper.stars")).toBeTruthy();
    expect(child().rewards.stars).toBe(60);
    await fireEvent.press(screen.getByTestId("get-it"));
    expect(child()).toMatchObject({
      rewards: { stars: 10, items: ["paper.stars"] },
      world: { paper: "paper.stars" },
    });
    // Its own paper comes off and goes back on for nothing.
    await fireEvent.press(screen.getByTestId("item-paper.stars"));
    expect(child().world.paper).toBeUndefined();
    await fireEvent.press(screen.getByTestId("item-paper.stars"));
    expect(child()).toMatchObject({ rewards: { stars: 10 }, world: { paper: "paper.stars" } });
  });

  it("shows three missions", async () => {
    const missions = ["lessons", "say", "find"] as const;
    const day = dayOf(Date.now());
    await start({ today: { day, lessons: 2, missions, tally: { lessons: 2 } } });
    await render(<Missions />);
    for (const id of missions) expect(screen.getByTestId(`mission-${id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mission-say"));
    await fireEvent.press(screen.getByTestId("missions-next"));
    expect(router.dismissTo).toHaveBeenCalledWith("/world");
  });

  it("can fill every page of the album from the lessons alone, and keeps special stickers", () => {
    let stickers: string[] = [];
    for (const id of COURSE) {
      const lesson = findLesson(id)!;
      const options = { seed: 2, met: wordsBefore(lesson), sayings, stickers };
      const s = createSession(getProfile("3-5"), lesson, getPack("fr"), {}, options);
      expect(s.reward.stickers.length).toBeGreaterThan(0);
      stickers = [...stickers, ...s.reward.stickers];
    }
    for (const { words } of PAGES) expect(words.filter((w) => !stickers.includes(w))).toEqual([]);

    const known = { step: 3, dueDay: 0, activities: [] };
    const progress = Object.fromEntries(PAGES[0]!.words.slice(0, 5).map((w) => [w, known]));
    expect(isKnown(progress, PAGES[0]!.words[0]!)).toBe(true);
    const fr = { progress, completedLessons: COURSE.slice(0, 8), stickers };
    const topic = `topic.${PAGES[0]!.unit.id}`;
    expect(badgesFor({ fr }, NEW_REWARDS)).toEqual([topic, "words.5"]);
    // Forgetting words later takes nothing away.
    const kept = { ...NEW_REWARDS, badges: ["words.5"] };
    expect(badgesFor({}, kept)).toEqual(["words.5"]);
  });

  it("turns the album's pages, and shows a sticker's word when it's tapped", async () => {
    await start({ badges: ["chain.7"] });
    const [first] = PAGES;
    await act(() => {
      useApp.getState().setLanguage("tr");
      const stickers = [first!.words[0]!];
      useApp.getState().finishLesson({ progress: {}, bigFold: false, exercises: [], stickers });
    });
    await render(<Album />);
    await fireEvent.press(screen.getByTestId(`sticker-${first!.words[1]}`));
    expect(screen.queryByTestId("chosen")).toBeNull();
    await fireEvent.press(screen.getByTestId(`sticker-${first!.words[0]}`));
    expect(screen.getByTestId("chosen")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("page-back"));
    for (const id of BADGES) expect(screen.getByTestId(`badge-${id}`)).toBeTruthy();
    await fireEvent.press(screen.getByTestId("badge-chain.7"));
    await fireEvent.press(screen.getByTestId("page-next"));
    expect(screen.getByTestId(`sticker-${first!.words[0]}`)).toBeTruthy();
  });
});
