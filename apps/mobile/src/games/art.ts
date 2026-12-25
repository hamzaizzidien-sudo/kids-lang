import type { PaperFacet } from "../content/art";
import { mix } from "../map/geometry";
import { SCENERY, type SceneryName } from "../map/scenery";

const f = (points: string, fill: string): PaperFacet => ({ points, fill });

export const PLANE: PaperFacet[] = [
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

/** Night over the rooftops, for building up to the moon. In a 100 × 100 box. */
export const NIGHT_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#3B4A86"),
  f("0,0 70,0 0,62", "#34427A"),
  f("100,0 100,58 40,30", "#43549A"),
  f("0,62 40,30 100,58 100,100 0,100", "#5667AE"),
  f("0,78 30,58 62,80 100,62 100,100 0,100", "#7082C6"),
  f("30,58 62,80 40,100 0,100 0,78", "#8293D3"),
];

export const MOON: PaperFacet[] = [
  f("50,4 82,18 50,50", "#FFF4C9"),
  f("82,18 96,50 50,50", "#FBE39B"),
  f("96,50 82,82 50,50", "#F2CF6D"),
  f("82,82 50,96 50,50", "#E9BF55"),
  f("50,96 18,82 50,50", "#F2CF6D"),
  f("18,82 4,50 50,50", "#FBE39B"),
  f("4,50 18,18 50,50", "#FFF0B8"),
  f("18,18 50,4 50,50", "#FFF8DC"),
  f("62,26 72,32 66,42 57,36", "#EBCB74"),
  f("28,56 40,58 36,70 26,68", "#E3BC57"),
];

/** Front, side and top of each box in the tower. */
const BOX_PAPERS = [
  ["#F08A7C", "#C95C4E", "#F9BDB3"],
  ["#F2C14E", "#C9982A", "#FBDD7A"],
  ["#5FB5AD", "#37877F", "#9BD6CF"],
  ["#A98BD6", "#7F61B4", "#CDB9EC"],
  ["#8CC86F", "#5F9E45", "#B9E29E"],
] as const;
/** A box with room for a picture on the front. */
export const boxFor = (n: number): PaperFacet[] => {
  const [front, side, top] = BOX_PAPERS[n % BOX_PAPERS.length]!;
  return [
    f("2,16 84,16 84,98 2,98", front),
    f("84,16 98,4 98,84 84,98", side),
    f("2,16 16,4 98,4 84,16", top),
  ];
};

/** The parade ground, seen from above. */
export const FIELD_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#F7DFA6"),
  f("0,0 60,0 0,40", "#FBEAC1"),
  f("60,0 100,0 100,34", "#F3D38D"),
  f("0,40 60,0 100,34 52,66", "#F9E5B4"),
  f("0,40 52,66 20,100 0,100", "#F1CE85"),
  f("52,66 100,34 100,100 20,100", "#F5D898"),
];

/** The dragon, looking right. */
export const DRAGON: PaperFacet[] = [
  f("18,20 32,2 42,26", "#F2C14E"),
  f("42,24 58,4 62,30", "#DFA02D"),
  f("4,52 20,22 46,50", "#E66A5C"),
  f("20,22 62,26 46,50", "#F08A7C"),
  f("62,26 80,44 46,50", "#F6A79B"),
  f("4,52 46,50 28,86", "#C24A43"),
  f("46,50 80,44 98,60 56,66", "#F08A7C"),
  f("46,50 56,66 28,86", "#D9574B"),
  f("56,66 98,60 88,74 58,78", "#E66A5C"),
  f("28,86 56,66 58,78 46,92", "#C24A43"),
  f("64,78 72,76 69,86", "#FFFDF8"),
  f("78,76 86,74 83,83", "#FFFDF8"),
  f("44,32 58,34 54,46 44,44", "#FFFDF8"),
  f("50,36 57,37 55,45 50,43", "#2B1D16"),
  f("86,58 92,59 89,63", "#7E2B27"),
];

const TAIL_PAPERS = ["#F2C14E", "#5FB5AD", "#A98BD6", "#8CC86F", "#6CA9DE", "#F6A79B"];
export const tailPaper = (n: number) => TAIL_PAPERS[n % TAIL_PAPERS.length]!;

/** An old map, folded and opened out again. */
export const MAP_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#F3E2BE"),
  f("0,0 33,0 33,50 0,50", "#F8EBCF"),
  f("66,0 100,0 100,50 66,50", "#EBD5A9"),
  f("33,50 66,50 66,100 33,100", "#F7E8C8"),
  f("66,50 100,50 100,100 66,100", "#E8D09F"),
  f("0,70 18,62 26,84 8,100 0,100", "#B9DCE4"),
  f("0,70 18,62 12,82", "#D3EBF0"),
  f("80,0 100,0 100,16 88,12", "#B9E29E"),
];

/** The treasure chest, shut or open. */
export const chestFacets = (open: boolean): PaperFacet[] => [
  ...(open
    ? [
        f("10,40 22,6 86,6 92,40", "#8A5A3A"),
        f("18,38 28,12 80,12 85,38", "#5E3A24"),
        f("20,50 34,26 46,48", "#FBDD7A"),
        f("38,50 54,20 66,50", "#F2C14E"),
        f("56,50 72,28 84,50", "#FCE79C"),
      ]
    : [f("10,46 20,18 84,18 92,46", "#A8714A"), f("20,18 84,18 50,46 10,46", "#BC8559")]),
  f("8,46 94,46 90,92 12,92", "#A8714A"),
  f("8,46 50,46 12,92", "#BC8559"),
  f("94,46 90,92 64,92", "#8A5A3A"),
  f("22,46 32,46 32,92 24,92", "#F2C14E"),
  f("70,46 80,46 78,92 70,92", "#D9A02F"),
  f("43,42 59,42 59,62 51,68 43,62", "#FBDD7A"),
  f("49,48 53,48 54,58 48,58", "#5E3A24"),
];

/** Open sky over paper hills. */
export const HILLS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#BFE3F2"),
  f("0,0 64,0 0,58", "#D6EEF7"),
  f("100,0 100,70 52,40", "#AEDAEE"),
  f("0,76 28,60 60,78 100,58 100,100 0,100", "#A9D98B"),
  f("0,76 28,60 40,100 0,100", "#B9E29E"),
  f("60,78 100,58 100,100 72,100", "#8CCB76"),
];
