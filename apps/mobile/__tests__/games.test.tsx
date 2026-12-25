import { createGame, type GameKind, type WordGame } from "@kids-lang/engine";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { getPack, getProfile } from "../src/content";
import { Boats } from "../src/games/Boats";
import { Bounce } from "../src/games/Bounce";
import { Dragon } from "../src/games/Dragon";
import { Fly } from "../src/games/Fly";
import { Peekaboo } from "../src/games/Peekaboo";
import { Planes } from "../src/games/Planes";
import { Tower } from "../src/games/Tower";
import { Treasure } from "../src/games/Treasure";
import { flyerFor } from "../src/games/art";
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
      await fireEvent.press(screen.getByTestId(id + wrong));
      // Long enough for a clip that never reports finishing.
      await pass(12_000);
      expect(screen.getByTestId(id + first!.answer)).toBeTruthy();

      for (const { answer } of game.rounds) {
        expect(screen.queryByTestId("game-next")).toBeNull();
        // Two quick taps are one answer.
        await fireEvent.press(screen.getByTestId(id + answer));
        await fireEvent.press(screen.getByTestId(id + answer));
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
      for (; taps < 2500 && !screen.queryByTestId("game-next"); taps++) {
        const choices = screen.queryAllByTestId(new RegExp(`^${id}`));
        if (choices.length)
          await fireEvent.press(choices[(taps * 7 + (taps >> 3)) % choices.length]!);
        await pass(90);
      }
      expect(screen.getByTestId("game-next")).toBeTruthy();
    },
  );

  it("sends a paper plane instead of the bird when bird is one of the words", () => {
    expect(flyerFor(words)).toBe(SCENERY.crane);
    expect(flyerFor(["animal.bird"])).not.toBe(SCENERY.crane);
  });
});
