import { createGame, createRng, type GameKind, type WordGame } from "@kids-lang/engine";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { getPack, getProfile } from "../src/content";
import { audio } from "../src/lib/audio";
import { Frogs } from "../src/games/Frogs";
import { Pond } from "../src/games/Pond";
import { Lantern } from "../src/games/Lantern";
import { Garden } from "../src/games/Garden";
import { Safari } from "../src/games/Safari";
import { Marble } from "../src/games/Marble";
import { Shop } from "../src/games/Shop";
import { Band } from "../src/games/Band";
import { Boats } from "../src/games/Boats";
import { Bounce } from "../src/games/Bounce";
import { Dragon } from "../src/games/Dragon";
import { Fly } from "../src/games/Fly";
import { Peekaboo } from "../src/games/Peekaboo";
import { Planes } from "../src/games/Planes";
import { Tower } from "../src/games/Tower";
import { Treasure } from "../src/games/Treasure";
import { flyerFor, hopperFor } from "../src/games/art";
import "../src/lib/i18n";
import { SCENERY } from "../src/map/scenery";

const words = ["animal.cat", "animal.dog", "animal.fish"];
const make = (kind: GameKind) =>
  createGame(kind, {
    profile: getProfile("3-5"),
    lesson: { level: 1, kind: "new" },
    pack: getPack("tr"),
    words,
    seed: 4,
  })!;

const GAMES = [
  ["bounce", Bounce, "pad-"],
  ["peekaboo", Peekaboo, "flap-"],
  ["boats", Boats, "island-"],
  ["planes", Planes, "friend-"],
  ["tower", Tower, "box-"],
  ["dragon", Dragon, "treat-"],
  ["treasure", Treasure, "place-"],
  ["fly", Fly, "gap-"],
  ["frogs", Frogs, "lily-"],
  ["pond", Pond, "fish-"],
  ["lantern", Lantern, "hidden-"],
  ["garden", Garden, "pot-"],
  ["safari", Safari, "walker-"],
  ["marble", Marble, "cup-"],
  ["shop", Shop, "shelf-"],
  ["band", Band, "drum-"],
] as const;

describe("end-of-lesson games", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  // In small steps, because the screen only updates at the end of each one.
  const pass = async (ms: number) => {
    for (let left = ms; left > 0; left -= 500) {
      await act(async () => void (await jest.advanceTimersByTimeAsync(Math.min(500, left))));
    }
  };

  /** Chooses a picture, the way each game asks for it. */
  const choose = async (kind: GameKind, testID: string) => {
    await fireEvent.press(screen.getByTestId(testID));
    // The lantern lights it up first, and the marble has to be let go.
    if (kind === "lantern") {
      await pass(500);
      await fireEvent.press(screen.getByTestId(testID));
    }
    if (kind === "marble") await fireEvent.press(screen.getByTestId("marble"));
  };

  const measure = () =>
    fireEvent(screen.getByTestId("scene"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 389, height: 460 } },
    });

  it.each(GAMES)(
    "%s explains itself, forgives a wrong picture, and ends only when the child presses Next",
    async (kind, Game, id) => {
      const game: WordGame = make(kind);
      const onLeave = jest.fn();
      const onFinish = jest.fn();
      await render(
        <Game
          start={game}
          lang="tr"
          captions={false}
          learning
          onFinish={onFinish}
          onLeave={onLeave}
        />,
      );
      await measure();
      const choices = new RegExp(`^${id}`);
      expect(screen.queryByTestId(choices)).toBeNull();
      for (let i = 0; i < 30 && !screen.queryAllByTestId(choices).length; i++) await pass(1000);

      const [first] = game.rounds;
      for (let i = 0; i < 20 && !screen.queryByTestId("hand"); i++) await pass(1000);
      expect(screen.getByTestId("hand")).toBeTruthy();

      // A wrong picture leaves the same question there.
      const wrong = first!.choices.find((c) => c !== first!.answer)!;
      await choose(kind, id + wrong);
      // Long enough for a clip that never reports finishing.
      await pass(12_000);
      expect(screen.getByTestId(id + first!.answer)).toBeTruthy();

      for (const word of game.rounds.flatMap((r) => r.asks)) {
        expect(screen.queryByTestId("game-next")).toBeNull();
        // Two quick taps are one answer.
        await choose(kind, id + word);
        await fireEvent.press(screen.getByTestId(id + word));
        await pass(8000);
      }
      await pass(20_000);
      expect(onLeave).not.toHaveBeenCalled();
      expect(onFinish).toHaveBeenCalledTimes(1);
      await fireEvent.press(screen.getByTestId("game-next"));
      expect(onLeave).toHaveBeenCalled();
    },
  );

  it.each(GAMES)(
    "%s never gets stuck, however fast and carelessly it's tapped",
    async (kind, Game, id) => {
      await render(
        <Game
          start={make(kind)}
          lang="tr"
          captions={false}
          learning
          onFinish={() => {}}
          onLeave={() => {}}
        />,
      );
      await measure();
      let taps = 0;
      const random = createRng(7);
      for (; taps < 2500 && !screen.queryByTestId("game-next"); taps++) {
        const choices = screen.queryAllByTestId(new RegExp(`^${id}`));
        if (choices.length) await fireEvent.press(choices[Math.floor(random() * choices.length)]!);
        const marble = screen.queryByTestId("marble");
        if (marble && taps % 3 === 0) await fireEvent.press(marble);
        await pass(90);
      }
      expect(screen.getByTestId("game-next")).toBeTruthy();
    },
    // Hundreds of taps.
    30_000,
  );

  const playing = async (kind: GameKind, id: string) => {
    const [, Game] = GAMES.find(([k]) => k === kind)!;
    const game = make(kind);
    const onLeave = jest.fn();
    await render(
      <Game
        start={game}
        lang="tr"
        captions={false}
        learning
        onFinish={jest.fn()}
        onLeave={onLeave}
      />,
    );
    await measure();
    const choices = new RegExp(`^${id}`);
    for (let i = 0; i < 30 && !screen.queryAllByTestId(choices).length; i++) await pass(1000);
    return game;
  };

  it("grows a flower by holding, or with a few taps, but not with one", async () => {
    const [first, second] = (await playing("garden", "pot-")).rounds;
    const pot = () => screen.getByTestId(`pot-${first!.answer}`);
    const tap = async () => {
      await fireEvent(pot(), "pressIn");
      await pass(60);
      await fireEvent(pot(), "pressOut");
      await fireEvent.press(pot());
    };
    await tap();
    await pass(4000);
    // Still the first round, whose words can be the same as the next one's.
    expect(screen.getByTestId(`pot-${first!.answer}`)).toBeTruthy();
    await tap();
    await tap();
    await pass(4000);
    await fireEvent(screen.getByTestId(`pot-${second!.answer}`), "pressIn");
    await pass(4000);
    // A second flower has opened, without letting go.
    expect(screen.getByTestId("tally-2")).toBeTruthy();
  });

  it("shows what's in the dark before anything can be chosen", async () => {
    const [first] = (await playing("lantern", "hidden-")).rounds;
    await fireEvent.press(screen.getByTestId(`hidden-${first!.answer}`));
    await pass(3000);
    expect(screen.getByTestId("tally-0")).toBeTruthy();
  });

  it("can be played with the camera alone, and a press is never wasted", async () => {
    const { rounds } = await playing("safari", "walker-");
    const click = jest.spyOn(audio, "effect");
    for (let i = 0; i < 80 && !screen.queryByTestId("game-next"); i++) {
      const before = click.mock.calls.filter(([name]) => name === "camera").length;
      if (screen.queryByTestId("camera")) {
        await fireEvent.press(screen.getByTestId("camera"));
        expect(click.mock.calls.filter(([name]) => name === "camera")).toHaveLength(before + 1);
      }
      // Quick, impatient presses still get there.
      await pass(2000);
    }
    expect(screen.getByTestId("game-next")).toBeTruthy();
    expect(rounds).toHaveLength(8);
  }, 30_000);

  it("never uses an animal that's one of the words", () => {
    expect(hopperFor(["animal.frog"])).not.toBe(hopperFor(words));
  });

  it("sends a paper plane instead of the bird when bird is one of the words", () => {
    expect(flyerFor(words)).toBe(SCENERY.crane);
    expect(flyerFor(["animal.bird"])).not.toBe(SCENERY.crane);
  });
});
