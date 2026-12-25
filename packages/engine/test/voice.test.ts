import { describe, expect, it } from "vitest";
import { finishHearing, hear, newEar, type EarSays } from "../src";

/** Plays a room to the ear: [milliseconds, decibels] stretches, one after another. */
function listen(...stretches: Array<[ms: number, decibels: number]>) {
  let ear = newEar();
  let [at, says, level] = [0, "waiting" as EarSays, 0];
  for (const [ms, decibels] of stretches) {
    for (const end = at + ms; at < end;) {
      at += 60;
      ({ ear, says, level } = hear(ear, decibels, at));
      if (says === "heard" || says === "quiet") return { says, at, ear, level };
    }
  }
  return { says, at, ear, level };
}

describe("hearing a child speak", () => {
  it("hears a word, and stops soon after it ends", () => {
    const { says, at } = listen([1000, -58], [500, -22], [8000, -58]);
    expect(says).toBe("heard");
    expect(at).toBeGreaterThan(2300);
    expect(at).toBeLessThan(2800);
  });

  it.each([
    ["a very short word", [500, -55], [220, -25], [3000, -55]],
    ["a shy, quiet voice", [500, -60], [500, -44], [3000, -60]],
    ["a child who speaks at once", [700, -20], [3000, -55]],
    ["a word with a gap in it", [500, -55], [300, -25], [400, -55], [300, -25], [3000, -55]],
    ["a voice over a noisy room", [800, -34], [500, -14], [3000, -34]],
  ] as Array<[string, ...Array<[number, number]>]>)("hears %s", (_, ...room) => {
    expect(listen(...room).says).toBe("heard");
  });

  it.each([
    ["silence", [9000, -160]],
    ["a steady noisy room", [9000, -28]],
    ["one click", [1000, -60], [60, -10], [9000, -60]],
    ["the thump of the tap", [180, -5], [9000, -60]],
  ] as Array<[string, ...Array<[number, number]>]>)("isn't fooled by %s", (_, ...room) => {
    const { says, at } = listen(...room);
    expect(says).toBe("quiet");
    expect(at).toBeGreaterThan(5500);
  });

  it("doesn't cut a child off mid-word when patience runs out", () => {
    expect(listen([5900, -60], [120, -20]).says).toBe("speaking");
  });

  it("always comes to an end", () => {
    expect(listen([500, -60], [60_000, -15]).at).toBeLessThan(8100);
  });

  it("shows louder voices as higher", () => {
    const quiet = listen([500, -60], [120, -44]).level;
    const loud = listen([500, -60], [120, -20]).level;
    expect(quiet).toBeGreaterThan(0);
    expect(loud).toBeGreaterThan(quiet);
    expect(listen([500, -60]).level).toBe(0);
  });

  it("takes a tap as the end of the word", () => {
    expect(finishHearing(listen([500, -60], [400, -20]).ear)).toBe("heard");
    expect(finishHearing(newEar())).toBe("quiet");
  });
});
