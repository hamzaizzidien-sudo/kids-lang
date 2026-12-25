import type { PaperFacet } from "../content/art";
import { mix } from "../map/geometry";
import { SCENERY, type SceneryName } from "../map/scenery";

const f = (points: string, fill: string): PaperFacet => ({ points, fill });

const PLANE: PaperFacet[] = [
  f("4,46 96,30 40,58", "#FFFDF8"),
  f("40,58 96,30 52,82", "#D8E6EE"),
  f("40,58 52,82 44,64", "#A9C4D4"),
  f("4,46 40,58 34,74", "#EAF1F5"),
  f("40,58 34,74 47,69", "#8FB0C4"),
];

/** Who bounces. The paper bird stays at home when "bird" is one of the words. */
export const flyerFor = (words: readonly string[]) =>
  words.some((w) => w.endsWith(".bird")) ? PLANE : SCENERY.crane;

/** From the meadow, up through the blue, to the sunset. */
const SKY = [
  "#A9D98B",
  "#CFE9F2",
  "#B5DFF3",
  "#97CDEE",
  "#8FBDEB",
  "#A9B4E6",
  "#CFA9DA",
  "#F2B3A6",
  "#F9D08B",
] as const;

/** The sky as one creased sheet, in a 100 × 900 box with the ground at the bottom. */
export const SKY_FACETS: PaperFacet[] = SKY.flatMap((color, i) => {
  const [bottom, top] = [900 - i * 100, 800 - i * 100];
  // Each fold leans the other way from the last.
  const [x, tip] = i % 2 ? [0, 62] : [100, 38];
  const far = 100 - x;
  const above = SKY[i + 1] ?? color;
  return [
    f(`${x},${bottom} ${far},${bottom} ${tip},${top}`, color),
    f(`${x},${bottom} ${x},${top} ${tip},${top}`, mix(color, "#FFFFFF", 0.22)),
    f(`${far},${bottom} ${far},${top} ${tip},${top}`, mix(color, above, 0.45)),
  ];
});

/** Things passed on the way up. `at` is the height in the sky, from 0 (the ground) to 1. */
export const PASSING: Array<{ name: SceneryName; x: number; at: number; size: number }> = [
  { name: "mountain", x: 0.76, at: 0.14, size: 150 },
  { name: "tree", x: 0.14, at: 0.13, size: 120 },
  { name: "tulips", x: 0.48, at: 0.115, size: 70 },
  { name: "cloud", x: 0.2, at: 0.31, size: 110 },
  { name: "cloud", x: 0.82, at: 0.42, size: 130 },
  { name: "cloud", x: 0.16, at: 0.54, size: 140 },
  { name: "cloud", x: 0.85, at: 0.65, size: 110 },
  { name: "cloud", x: 0.18, at: 0.76, size: 120 },
  { name: "sun", x: 0.5, at: 0.95, size: 130 },
];

/** The horizon, then paper waves. In a 100 × 100 box. */
export const SEA_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,16 0,16", "#CFE9F2"),
  f("0,0 60,0 0,16", "#E1F2F7"),
  ...["#8FD0E0", "#74C1D8", "#5BAFCC", "#489DBF", "#3A8CB1"].flatMap((color, i) => {
    const top = 14 + i * 17;
    const lean = i % 2 ? 12 : 0;
    const crests = [0, 1, 2, 3, 4].map((n) => n * 25 - lean);
    return [
      f(`-15,${top + 4} 115,${top + 4} 115,${top + 23} -15,${top + 23}`, color),
      ...crests.flatMap((x) => [
        f(`${x},${top + 5} ${x + 12},${top} ${x + 12},${top + 9}`, mix(color, "#FFFFFF", 0.25)),
        f(
          `${x + 12},${top} ${x + 25},${top + 5} ${x + 12},${top + 9}`,
          mix(color, "#1F5F80", 0.12),
        ),
      ]),
    ];
  }),
];

/** Hull colours: middle, dark, light. */
const HULLS = [
  ["#E66A5C", "#C24A43", "#F08A7C"],
  ["#F2C14E", "#D9A02F", "#FBDD7A"],
  ["#A98BD6", "#8668B8", "#C3ABE6"],
  ["#7DBB62", "#5C9A45", "#A0D488"],
] as const;

/** Each boat is folded from different paper. */
export const boatFor = (n: number): PaperFacet[] =>
  SCENERY.boat.map((facet, i) =>
    i < 2 ? facet : { ...facet, fill: HULLS[n % HULLS.length]![i - 2]! },
  );
