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

/** A pond from above, with darker water nearer the child. */
export const POND_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#8FD0D6"),
  f("0,0 58,0 0,44", "#A9DDE0"),
  f("58,0 100,0 100,36", "#9CD6DB"),
  f("0,44 58,0 100,36 46,64", "#83C8D0"),
  f("0,44 46,64 0,86", "#74BEC8"),
  f("100,36 46,64 100,84", "#6DB7C2"),
  f("0,86 46,64 100,84 100,100 0,100", "#A9D98B"),
  f("0,86 46,64 30,100 0,100", "#B9E29E"),
  f("100,84 46,64 66,100 100,100", "#8CCB76"),
];

export const LILY: PaperFacet[] = [
  f("50,50 50,6 88,24", "#7DBB62"),
  f("50,50 88,24 98,56", "#6BAE4A"),
  f("50,50 98,56 78,90", "#5C9E3D"),
  f("50,50 78,90 38,96", "#6BAE4A"),
  f("50,50 38,96 6,74", "#7DBB62"),
  f("50,50 6,74 6,34", "#8CCB76"),
  f("50,50 6,34 30,14", "#A0D488"),
];

/** An origami jumping frog, from behind. */
const FROG: PaperFacet[] = [
  f("30,56 2,66 14,92 38,82", "#4F9A3F"),
  f("70,56 98,66 86,92 62,82", "#438936"),
  f("28,34 8,30 18,48", "#6BAE4A"),
  f("72,34 92,30 82,48", "#5C9E3D"),
  f("50,8 26,34 50,46", "#A0D488"),
  f("50,8 74,34 50,46", "#7DBB62"),
  f("26,34 50,46 50,84 24,74", "#7DBB62"),
  f("74,34 50,46 50,84 76,74", "#5C9E3D"),
  f("24,74 50,62 50,94", "#6BAE4A"),
  f("76,74 50,62 50,94", "#4F9A3F"),
  f("30,12 42,10 40,24 30,24", "#FFFDF8"),
  f("58,10 70,12 70,24 60,24", "#FFFDF8"),
  f("33,12 40,11 38,19 33,19", "#2B1D16"),
  f("60,11 67,12 67,19 62,19", "#2B1D16"),
];
/** A grasshopper jumps instead when "frog" is one of the words. */
const GRASSHOPPER: PaperFacet[] = [
  f("40,60 10,30 22,86", "#D9A02F"),
  f("60,60 90,30 78,86", "#C9982A"),
  f("50,6 34,28 50,40", "#FBDD7A"),
  f("50,6 66,28 50,40", "#F2C14E"),
  f("34,28 50,40 50,96 36,70", "#F2C14E"),
  f("66,28 50,40 50,96 64,70", "#DFA02D"),
  f("36,14 32,0 40,10", "#C9982A"),
  f("64,14 68,0 60,10", "#C9982A"),
  f("38,16 46,15 44,25", "#2B1D16"),
  f("62,16 54,15 56,25", "#2B1D16"),
];
export const hopperFor = (words: readonly string[]) =>
  words.some((w) => w.endsWith(".frog")) ? GRASSHOPPER : FROG;

const PETALS = [
  ["#F6A79B", "#E66A5C", "#FBDD7A"],
  ["#FBDD7A", "#E3B23A", "#E66A5C"],
  ["#CDB9EC", "#A98BD6", "#FBDD7A"],
  ["#A9D5F2", "#6CA9DE", "#FFFDF8"],
] as const;
/** A flower opened out flat, in one of 4 papers. */
export const flowerFor = (n: number): PaperFacet[] => {
  const [light, dark, middle] = PETALS[n % PETALS.length]!;
  return [
    f("50,50 32,24 50,2", light),
    f("50,50 50,2 68,24", dark),
    f("50,50 76,32 98,50", light),
    f("50,50 98,50 76,68", dark),
    f("50,50 68,76 50,98", light),
    f("50,50 50,98 32,76", dark),
    f("50,50 24,68 2,50", light),
    f("50,50 2,50 24,32", dark),
    f("50,36 64,50 50,64 36,50", middle),
  ];
};

/** Under the water, for fishing. */
export const DEEP_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#5BAFCC"),
  f("0,0 100,0 100,12 0,12", "#CFE9F2"),
  f("0,12 40,12 0,52", "#8FD0E0"),
  f("40,12 100,12 100,40", "#74C1D8"),
  f("0,52 40,12 100,40 54,74", "#67B8D2"),
  f("0,52 54,74 0,92", "#489DBF"),
  f("100,40 54,74 100,90", "#4DA3C4"),
  f("0,92 54,74 100,90 100,100 0,100", "#E9C67E"),
  f("0,92 54,74 34,100 0,100", "#F2D79B"),
];

const FISH_PAPERS = [
  ["#F9BDB3", "#F08A7C", "#E66A5C"],
  ["#FBDD7A", "#F2C14E", "#D9A02F"],
  ["#CDB9EC", "#A98BD6", "#8668B8"],
] as const;
/** A fish swimming right, with a flat side to hold a picture. */
export const fishFor = (n: number): PaperFacet[] => {
  const [light, mid, dark] = FISH_PAPERS[n % FISH_PAPERS.length]!;
  return [
    f("18,50 0,22 8,50", dark),
    f("18,50 8,50 0,78", mid),
    f("44,18 60,4 70,20", dark),
    f("12,50 40,16 56,50", mid),
    f("40,16 78,20 56,50", light),
    f("78,20 98,48 56,50", mid),
    f("12,50 56,50 40,84", dark),
    f("40,84 56,50 78,80", mid),
    f("78,80 56,50 98,48", light),
    f("84,32 92,36 86,42", "#2B1D16"),
  ];
};

export const HOOK: PaperFacet[] = [
  f("44,0 58,0 58,58 44,58", "#FFFDF8"),
  f("44,58 58,58 66,78 54,92", "#EADFC9"),
  f("54,92 66,78 34,78 24,92", "#D9CBB0"),
  f("24,92 34,78 32,60 14,64", "#FFFDF8"),
  f("14,64 32,60 26,44", "#E66A5C"),
];

/** Trees at night. */
export const FOREST_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#263060"),
  f("0,0 62,0 0,40", "#2C3870"),
  f("0,96 14,34 30,96", "#1F294F"),
  f("14,34 30,96 22,96", "#1A2343"),
  f("26,96 44,22 62,96", "#212C55"),
  f("44,22 62,96 50,96", "#1B2547"),
  f("58,96 76,38 92,96", "#1F294F"),
  f("76,38 92,96 80,96", "#1A2343"),
  f("0,88 40,80 100,90 100,100 0,100", "#182040"),
];
/** The pool of light around the lantern. */
export const GLOW: PaperFacet[] = [
  f("50,0 85,15 50,50", "#FBE9B0"),
  f("85,15 100,50 50,50", "#F9E2A0"),
  f("100,50 85,85 50,50", "#F6DA90"),
  f("85,85 50,100 50,50", "#F3D285"),
  f("50,100 15,85 50,50", "#F6DA90"),
  f("15,85 0,50 50,50", "#F9E2A0"),
  f("0,50 15,15 50,50", "#FBE9B0"),
  f("15,15 50,0 50,50", "#FDF1C8"),
];
export const LANTERN: PaperFacet[] = [
  f("38,12 50,2 62,12 58,14 50,8 42,14", "#C9982A"),
  f("26,24 50,12 74,24", "#E66A5C"),
  f("50,12 74,24 50,24", "#C24A43"),
  f("24,26 40,26 40,82 28,82", "#FBDD7A"),
  f("40,26 60,26 60,82 40,82", "#FFF4C9"),
  f("60,26 76,26 72,82 60,82", "#F2C14E"),
  f("50,40 58,58 50,70 42,58", "#F08A7C"),
  f("24,82 76,82 68,96 32,96", "#C24A43"),
];

/** A flower bed under an open sky. */
export const GARDEN_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#CFE9F2"),
  f("0,0 60,0 0,46", "#E1F2F7"),
  f("0,52 34,42 70,54 100,44 100,100 0,100", "#A9D98B"),
  f("0,52 34,42 22,76 0,76", "#B9E29E"),
  f("70,54 100,44 100,76 82,76", "#8CCB76"),
  f("0,78 100,74 100,100 0,100", "#B98A62"),
  f("0,78 52,76 30,100 0,100", "#C99B72"),
];
export const POT: PaperFacet[] = [
  f("2,4 98,4 98,20 2,20", "#E98B62"),
  f("50,4 98,4 98,20", "#D2744B"),
  f("8,20 92,20 82,98 18,98", "#DE7F56"),
  f("92,20 82,98 62,98", "#C2663F"),
  f("8,20 40,20 18,98", "#EC9A74"),
];
/** Tipped over to pour, with its spout at the left. */
export const CAN: PaperFacet[] = [
  f("2,62 16,48 26,62 12,76", "#2F8A82"),
  f("20,56 52,42 48,62", "#5FB5AD"),
  f("44,24 86,6 98,48 58,70", "#5FB5AD"),
  f("44,24 86,6 64,38", "#9BD6CF"),
  f("86,6 98,48 64,38", "#37877F"),
  f("60,14 70,0 84,2 88,8 80,8 72,7 66,12", "#C9982A"),
];

/** Dry grass and far hills, for taking photos. */
export const SAVANNA_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#F9E5B4"),
  f("0,0 64,0 0,42", "#FDF1D2"),
  f("0,46 26,32 52,48", "#E7B98A"),
  f("26,32 52,48 30,48", "#D9A673"),
  f("46,48 78,28 100,46", "#E0AF7E"),
  f("78,28 100,46 74,47", "#CF9A67"),
  f("0,46 100,46 100,100 0,100", "#E3C26B"),
  f("0,46 58,46 0,74", "#EBCF82"),
  f("100,52 100,100 40,100", "#D3AE55"),
];
export const CAMERA: PaperFacet[] = [
  f("30,24 38,10 62,10 70,24", "#37877F"),
  f("4,24 96,24 96,88 4,88", "#5FB5AD"),
  f("4,24 50,24 4,60", "#9BD6CF"),
  f("96,40 96,88 56,88", "#37877F"),
  f("50,30 72,38 78,57 70,77 50,84 30,77 22,57 28,38", "#FFFDF8"),
  f("50,38 66,44 70,57 64,71 50,76 36,71 30,57 34,44", "#2B1D16"),
  f("44,46 54,46 46,58", "#8FBDEB"),
  f("80,29 90,29 90,37 80,37", "#F2C14E"),
];
/** Little legs, so a picture can walk. */
export const LEGS: PaperFacet[] = [
  f("26,0 38,0 34,70 24,70", "#6B5A50"),
  f("16,70 34,70 34,96 12,96", "#E66A5C"),
  f("62,0 74,0 76,70 66,70", "#6B5A50"),
  f("60,70 78,70 78,96 56,96", "#E66A5C"),
];

/** The wall behind the marble run. */
export const WALL_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#DCEBE4"),
  f("0,0 50,0 0,36", "#E8F3EE"),
  f("50,0 100,0 100,40", "#D1E4DB"),
  f("0,36 50,0 100,40 48,72", "#DFEEE7"),
  f("0,36 48,72 0,100", "#D3E6DD"),
  f("48,72 100,40 100,100", "#C6DDD2"),
];
export const marbleFor = (n: number): PaperFacet[] => {
  const [light, dark] = PETALS[n % PETALS.length]!;
  return [
    f("50,4 84,18 50,50", light),
    f("84,18 96,50 50,50", dark),
    f("96,50 82,84 50,50", dark),
    f("82,84 50,96 50,50", dark),
    f("50,96 18,84 50,50", light),
    f("18,84 4,50 50,50", light),
    f("4,50 18,18 50,50", light),
    f("18,18 50,4 50,50", "#FFFDF8"),
  ];
};

/** Inside the paper shop. */
export const SHOP_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#FBEAC1"),
  f("0,0 46,0 0,60", "#FDF3D8"),
  f("100,20 100,70 50,46", "#F7DFA6"),
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
    f(
      `${i * 12.5},0 ${(i + 1) * 12.5},0 ${(i + 1) * 12.5},8 ${(i + 0.5) * 12.5},12 ${i * 12.5},8`,
      i % 2 ? "#FFFDF8" : "#E66A5C",
    ),
  ),
  f("0,80 100,80 100,100 0,100", "#BC8559"),
  f("0,80 60,80 0,100", "#CB976C"),
];
export const BASKET: PaperFacet[] = [
  f("20,40 26,10 74,10 80,40 72,40 67,18 33,18 28,40", "#A8714A"),
  f("4,40 96,40 84,96 16,96", "#D9A268"),
  f("4,40 34,40 16,96", "#E8B881"),
  f("96,40 84,96 60,96", "#BC8559"),
  f("4,40 96,40 94,50 6,50", "#A8714A"),
];

/** The bandstand. */
export const STAGE_FACETS: PaperFacet[] = [
  f("0,0 100,0 100,100 0,100", "#CDB9EC"),
  f("0,0 50,0 0,50", "#DBCCF2"),
  f("50,0 100,0 100,46", "#C3ABE6"),
  f("0,50 50,0 100,46 50,72", "#D3C1EF"),
  f("0,0 14,0 6,64 0,72", "#E66A5C"),
  f("14,0 24,0 6,64", "#C24A43"),
  f("100,0 86,0 94,64 100,72", "#E66A5C"),
  f("86,0 76,0 94,64", "#C24A43"),
  f("0,82 100,82 100,100 0,100", "#BC8559"),
  f("0,82 44,82 0,100", "#CB976C"),
];
/** The side of a drum, under its picture. */
export const drumFor = (n: number): PaperFacet[] => {
  const [front, dark, light] = BOX_PAPERS[n % BOX_PAPERS.length]!;
  return [
    f("4,0 96,0 88,96 12,96", front),
    f("60,0 96,0 88,96", dark),
    f("4,0 26,0 12,96", light),
    f("4,0 26,48 48,0 52,0 26,60 2,0", "#FFFDF8"),
    f("48,0 74,48 96,0 98,0 74,60 46,0", "#FFFDF8"),
  ];
};
/** Bunting over the stage. */
export const flagFor = (n: number): PaperFacet[] => {
  const [front, dark] = BOX_PAPERS[n % BOX_PAPERS.length]!;
  return [f("4,4 50,4 50,96", front), f("50,4 96,4 50,96", dark)];
};
