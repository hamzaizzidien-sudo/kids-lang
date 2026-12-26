import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Scene, stillOf, valueAt, type ScenePart } from "../src";
import { loadContent } from "../src/node";

const content = resolve(import.meta.dirname, "../../../content");
const { bundle } = loadContent(content);
const scenes = readdirSync(join(content, "art"))
  .filter((f) => f.endsWith(".json"))
  .map((f) => [f, JSON.parse(readFileSync(join(content, "art", f), "utf8"))] as const);

describe("moving pictures", () => {
  it("of the story are all well formed", () => {
    const dir = join(content, "art/story");
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
      const { error } = Scene.safeParse(JSON.parse(readFileSync(join(dir, name), "utf8")));
      expect(error?.message, name).toBeUndefined();
    }
  });

  it("are all well formed, and every word has one", () => {
    for (const [name, json] of scenes) {
      const { error } = Scene.safeParse(json);
      expect(error?.message, name).toBeUndefined();
    }
    expect(bundle.concepts.filter((c) => !c.art.endsWith(".json")).map((c) => c.id)).toEqual([]);
  });

  it("loop without a jump, unless the piece is out of sight", () => {
    const jumps: string[] = [];
    const look = (name: string, { move = {}, parts = [] }: ScenePart, hidden = false) => {
      const ends = (k: keyof typeof move) => [move[k]?.[0]?.[1] ?? 0, move[k]?.at(-1)?.[1] ?? 0];
      const unseen = hidden || (Boolean(move.o) && ends("o").every((v) => v === 0));
      for (const key of ["x", "y", "r", "s"] as const) {
        const [first, last] = ends(key) as [number, number];
        // The sun's rays and the ball of wool are the same after a whole turn.
        const turn = key === "r" && (last - first) % 30 === 0;
        if (!unseen && !turn && Math.abs(first - last) > 1) jumps.push(`${name} ${key}`);
      }
      parts.forEach((p) => look(name, p, unseen));
    };
    for (const [name, json] of scenes) (json as Scene).parts.forEach((p) => look(name, p));
    expect(jumps).toEqual([]);
  });

  it("eases between keys", () => {
    const track: [number, number][] = [
      [0.2, 10],
      [0.4, 20],
    ];
    expect([0, 0.2, 0.3, 0.4, 1].map((t) => Math.round(valueAt(track, t, 0)))).toEqual([
      10, 10, 15, 20, 20,
    ]);
    expect(valueAt(undefined, 0.5, 7)).toBe(7);
  });

  it("makes a still that carries limbs along and leaves out the backdrop", () => {
    const arm: ScenePart = { facets: [["50,50 60,50 60,60", "#000000"]] };
    const scene: Scene = {
      seconds: 1,
      still: 0.5,
      backdrop: [{ facets: [["0,0 100,0 100,100", "#ffffff"]] }],
      parts: [
        {
          move: {
            x: [
              [0, 10],
              [1, 10],
            ],
            r: [
              [0, 90],
              [1, 90],
            ],
          },
          pivot: [50, 50],
          parts: [arm],
        },
        {
          move: {
            o: [
              [0, 0],
              [1, 0],
            ],
          },
          facets: [["0,0 1,0 1,1", "#ff0000"]],
        },
      ],
    };
    expect(stillOf(scene)).toEqual([{ points: "60,50 60,60 50,60", fill: "#000000" }]);
  });

  it("folds a piece flat on to its foot", () => {
    const h: [number, number][] = [
      [0, 0.1],
      [1, 0.1],
    ];
    const tree: ScenePart = {
      pivot: [50, 90],
      move: { h },
      facets: [["40,90 60,90 50,10", "#000000"]],
    };
    const [flat] = stillOf({ seconds: 1, still: 0, backdrop: [], parts: [tree] });
    expect(flat!.points).toBe("40,90 60,90 50,82");
  });
});
