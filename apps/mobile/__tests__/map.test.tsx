import { render, screen } from "@testing-library/react-native";
import { units } from "../src/content";
import { NODE_GAP, along, foldRegion, lessonStops, lit, mix } from "../src/map/geometry";
import { ClosedTopic, OpenTopic } from "../src/map/TopicRegion";

const animals = units.find((u) => u.id === "animals")!;

describe("map geometry", () => {
  const stops = lessonStops(8, 390);
  const stretches = foldRegion(stops, 390, 1600);

  it("puts 8 lessons and a model down the path, all on screen", () => {
    expect(stops).toHaveLength(9);
    for (const { x } of stops) {
      expect(x).toBeGreaterThan(55);
      expect(x).toBeLessThan(335);
    }
    expect(stops[1]!.y - stops[0]!.y).toBe(NODE_GAP);
  });

  it("joins every stretch to the next, and covers the sheet to its edges", () => {
    expect(stretches).toHaveLength(10);
    stretches.slice(1).forEach((s, i) => expect(s.from).toEqual(stretches[i]!.to));
    const xs = stretches.flatMap((s) =>
      s.facets.flatMap((f) => f.points.split(" ").map((p) => Number(p.split(",")[0]))),
    );
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([0, 390]);
    expect(foldRegion(stops, 390, 1600)).toEqual(stretches);
  });

  it("lights the two sides of the crease differently", () => {
    const { facets } = stretches[3]!;
    const mean = (part: typeof facets) => part.reduce((sum, f) => sum + f.light, 0) / part.length;
    expect(mean(facets.slice(0, 4))).toBeGreaterThan(mean(facets.slice(4)) + 0.2);
  });

  it("follows a finger along the line, clamped to its ends", () => {
    const [a, b] = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ];
    expect(along(a, b, { x: 50, y: 30 })).toBeCloseTo(0.5);
    expect(along(a, b, { x: -20, y: 0 })).toBe(0);
    expect(along(a, b, { x: 500, y: 0 })).toBe(1);
  });

  it("mixes and lights paper colours", () => {
    expect(mix("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(lit("#808080", 1, 1)).toBe("#ffffff");
    expect(lit("#808080", 0, 1)).toBe("#808080");
  });
});

describe("topics on the map", () => {
  const show = (
    completed: string[],
    current?: string,
    pending?: { lesson: number; onCreased: () => void },
  ) =>
    render(
      <OpenTopic
        unit={animals}
        width={390}
        completed={completed}
        current={current}
        pending={pending}
        onPlay={jest.fn()}
      />,
    );
  const locked = (n: number) =>
    screen.getByTestId(`lesson-animals-1-${n}`).props.accessibilityState.disabled;

  it("opens only the next lesson, and keeps finished ones open", async () => {
    await show(["animals-1-1", "animals-1-2"], "animals-1-3");
    expect([1, 2, 3, 4].map(locked)).toEqual([false, false, false, true]);
  });

  it("holds the next lesson until its crease is made", async () => {
    await show(["animals-1-1"], "animals-1-2", { lesson: 0, onCreased: jest.fn() });
    expect(screen.getByTestId("crease")).toBeTruthy();
    expect(locked(2)).toBe(true);
  });

  it("keeps a topic closed until the path reaches it", async () => {
    await show([], "hello-1-1");
    expect([1, 2, 8].map(locked)).toEqual([true, true, true]);
  });

  it("shows topics still to come", async () => {
    await render(<ClosedTopic unit={units[4]!} width={390} seed={1} />);
    expect(screen.getByLabelText(/Coming soon/i)).toBeTruthy();
  });
});
