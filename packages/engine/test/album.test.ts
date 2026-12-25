import { describe, expect, it } from "vitest";
import { badgesIn, createRng, isReached, pickStickers, stickerState } from "../src";

describe("the sticker album", () => {
  const rng = createRng(3);

  it("gives every new word, then turns stickers shiny one at a time", () => {
    expect(pickStickers(["a", "b"], ["a", "b", "c"], [], rng)).toEqual(["a", "b"]);
    expect(pickStickers(["a", "b"], ["a", "b"], ["a"], rng)).toEqual(["b"]);
    const owned = ["a", "b", "c"];
    for (let i = 0; i < 3; i++) {
      const [id, ...more] = pickStickers([], ["a", "b", "c"], owned, rng);
      expect(more).toEqual([]);
      expect(stickerState(owned, id!)).toBe("plain");
      owned.push(id!);
      expect(stickerState(owned, id!)).toBe("shiny");
    }
    // Nothing left to improve: still a sticker, never an empty hand.
    expect(pickStickers([], ["a"], owned, rng)).toEqual(["a"]);
    expect(pickStickers([], [], owned, rng)).toEqual([]);
  });

  it("only offers milestones the course can reach", () => {
    const badges = badgesIn(30, ["animals"]);
    expect(badges).toEqual(expect.arrayContaining(["topic.animals", "words.25", "chain.100"]));
    expect(badges).not.toContain("words.50");
    expect(badgesIn(200, [])).toContain("words.100");
  });

  it("knows when each milestone is reached", () => {
    const none = { known: 0, longestChain: 0, finishedTopics: [], shinyPage: false };
    const all = { known: 25, longestChain: 100, finishedTopics: ["animals"], shinyPage: true };
    for (const badge of badgesIn(30, ["animals"])) {
      expect(isReached(badge, none)).toBe(false);
      expect(isReached(badge, all)).toBe(true);
    }
    expect(isReached("words.10", { ...none, known: 9 })).toBe(false);
  });
});
