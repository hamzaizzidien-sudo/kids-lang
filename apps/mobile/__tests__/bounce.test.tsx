import { createBounce } from "@kids-lang/engine";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Bounce } from "../src/app/bounce";
import { flyerFor } from "../src/bounce/art";
import { getPack, getProfile } from "../src/content";
import "../src/lib/i18n";
import { SCENERY } from "../src/map/scenery";

jest.mock("expo-router", () => ({
  router: {},
  Redirect: () => null,
  useLocalSearchParams: () => ({}),
}));

const words = ["animal.cat", "animal.dog", "animal.fish"];
const game = createBounce(getProfile("3-5"), { level: 1, kind: "new" }, getPack("tr"), words, 4)!;

describe("Bounce", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

  it("explains itself, forgives a wrong pad, and ends only when the child presses Next", async () => {
    const onLeave = jest.fn();
    await render(<Bounce start={game} lang="tr" captions={false} learning onLeave={onLeave} />);
    expect(screen.queryByTestId(/^pad-/)).toBeNull();
    for (let i = 0; i < 30 && !screen.queryAllByTestId(/^pad-/).length; i++) await pass(1000);

    const [first] = game.rounds;
    for (let i = 0; i < 20 && !screen.queryByTestId("hand"); i++) await pass(1000);
    expect(screen.getByTestId("hand")).toBeTruthy();

    // A wrong pad leaves the same question there.
    await fireEvent.press(
      screen.getByTestId(`pad-${first!.pads.find((p) => p !== first!.answer)}`),
    );
    await pass(1100);
    expect(screen.getByTestId(`pad-${first!.answer}`)).toBeTruthy();

    for (const { answer } of game.rounds) {
      expect(screen.queryByTestId("bounce-next")).toBeNull();
      // Two quick taps are one bounce.
      await fireEvent.press(screen.getByTestId(`pad-${answer}`));
      await fireEvent.press(screen.getByTestId(`pad-${answer}`));
      await pass(1100);
    }
    await pass(60_000);
    expect(onLeave).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("bounce-next"));
    expect(onLeave).toHaveBeenCalled();
  });

  it("sends a paper plane instead of the bird when bird is one of the words", () => {
    expect(flyerFor(words)).toBe(SCENERY.crane);
    expect(flyerFor(["animal.bird"])).not.toBe(SCENERY.crane);
  });
});
