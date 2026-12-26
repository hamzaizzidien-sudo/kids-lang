import { describe, expect, it } from "vitest";
import { storiesBefore, storiesReached, storyAfter } from "../src";

const units = ["a", "b", "c"].map((id) => ({
  id,
  lessons: id === "c" ? [] : [{ id: `${id}-1` }, { id: `${id}-2` }],
}));
const stories = [
  { id: "opening", when: "opening" as const },
  { id: "a-start", when: "start" as const, unitId: "a" },
  { id: "a-end", when: "end" as const, unitId: "a" },
  { id: "b-start", when: "start" as const, unitId: "b" },
];

describe("the story", () => {
  it("opens the course, then each topic, once", () => {
    expect(storiesBefore("a-1", units, stories, [])).toEqual(["opening", "a-start"]);
    expect(storiesBefore("a-1", units, stories, ["opening"])).toEqual(["a-start"]);
    expect(storiesBefore("a-2", units, stories, ["opening", "a-start"])).toEqual([]);
    expect(storiesBefore("nowhere", units, stories, [])).toEqual([]);
  });

  it("starts from where a child already is, without telling what they've passed", () => {
    expect(storiesBefore("b-2", units, stories, [])).toEqual(["opening", "b-start"]);
  });

  it("ends a topic when its last lesson is done, and only until the next one is begun", () => {
    expect(storyAfter([], units, stories, [])).toBeUndefined();
    expect(storyAfter(["a-1"], units, stories, [])).toBeUndefined();
    expect(storyAfter(["a-1", "a-2"], units, stories, [])).toBe("a-end");
    expect(storyAfter(["a-1", "a-2"], units, stories, ["a-end"])).toBeUndefined();
    expect(storyAfter(["a-1", "a-2", "b-1"], units, stories, [])).toBeUndefined();
    // A topic without an ending yet.
    expect(storyAfter(["a-1", "a-2", "b-1", "b-2"], units, stories, [])).toBeUndefined();
  });

  it("can be watched again as far as the child has come", () => {
    const again = (done: string[], told: string[] = []) =>
      storiesReached(done, units, stories, told);
    expect(again([])).toEqual([]);
    expect(again([], ["opening", "a-start"])).toEqual(["opening", "a-start"]);
    expect(again(["a-1"])).toEqual(["opening", "a-start"]);
    expect(again(["a-1", "a-2"])).toEqual(["opening", "a-start", "a-end"]);
  });
});
