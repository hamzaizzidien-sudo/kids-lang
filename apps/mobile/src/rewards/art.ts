import type { MissionId } from "@kids-lang/engine";
import type { PaperFacet } from "../content/art";
import { SCENERY, type SceneryName } from "../map/scenery";
import { lit } from "../map/geometry";

const f = (points: string, fill: string): PaperFacet => ({ points, fill });
const at = (turn: number, r: number) =>
  `${(50 + Math.sin(turn * 2 * Math.PI) * r).toFixed(1)},${(50 - Math.cos(turn * 2 * Math.PI) * r).toFixed(1)}`;

/** The paper star: five points, each folded down the middle. */
export const STAR: PaperFacet[] = [0, 1, 2, 3, 4].flatMap((i) => [
  f(`50,50 ${at(i / 5, 48)} ${at((i - 0.5) / 5, 21)}`, i > 2 ? "#FCE79C" : "#F7D25F"),
  f(`50,50 ${at(i / 5, 48)} ${at((i + 0.5) / 5, 21)}`, i > 2 ? "#F2C14E" : "#DFA02D"),
]);

const LINK_PAPERS = ["#2BA59B", "#F2C14E", "#EE8A7A", "#A98BD6", "#7DBB62", "#6CA9DE"];
const SIDES = 8;

/** One ring of the paper chain, folded flat along its corners. */
export const linkFacets = (n: number, { x = 50, size = 1 } = {}): PaperFacet[] =>
  Array.from({ length: SIDES }, (_, i) => {
    const [a, b] = [(i - 0.5) / SIDES, (i + 0.5) / SIDES];
    const [outer, inner] = [48, 27];
    const at = (turn: number, r: number) => {
      const a = turn * 2 * Math.PI;
      const [dx, dy] = [Math.sin(a) * r * 0.82 * size, Math.cos(a) * r * size];
      return `${(x + dx).toFixed(1)},${(50 - dy).toFixed(1)}`;
    };
    const points = [at(a, outer), at(b, outer), at(b, inner), at(a, inner)];
    const light = Math.cos((i / SIDES) * 2 * Math.PI + 0.7);
    return f(points.join(" "), lit(LINK_PAPERS[n % LINK_PAPERS.length]!, light, 0.45));
  });

/** The sticker album, with one sticker poking out. */
export const ALBUM: PaperFacet[] = [
  f("62,6 84,14 74,40 54,32", "#FFFFFF"),
  f("65,11 79,16 72,34 58,29", "#F2C14E"),
  f("14,24 50,18 50,86 14,92", "#A98BD6"),
  f("50,18 86,24 86,92 50,86", "#7F61B4"),
  f("14,24 50,18 28,50", "#CBB6EA"),
  f("50,18 86,24 72,50", "#9A7BCB"),
  f("22,58 32,46 42,56 32,74", "#EE8A7A"),
  f("32,46 42,56 32,74", "#D9654F"),
  f("58,54 78,58 78,76 58,72", "#7DBB62"),
  f("58,54 78,58 58,72", "#A8D98A"),
];

/** A paper clip: one strip, folded round twice. */
export const CLIP: PaperFacet[] = [
  f("26,20 38,20 38,74 26,80", "#2F6FB5"),
  f("26,20 38,20 44,14 60,14 50,2 36,2", "#7FB4EA"),
  f("60,14 50,2 62,2 74,16 74,20 62,20", "#5C9BDD"),
  f("62,20 74,20 74,66 62,62", "#2F6FB5"),
  f("62,62 74,66 64,78 54,78 50,68 58,68", "#1F548F"),
  f("50,68 54,78 48,74 44,66 44,34 54,34 54,64", "#5C9BDD"),
  f("26,80 38,74 46,86 60,86 64,98 40,98", "#7FB4EA"),
  f("60,86 64,98 86,78 76,72", "#5C9BDD"),
  f("76,72 86,78 86,30 76,30", "#1F548F"),
];

const BOXES = [
  ["#EE8A7A", "#D9654F", "#F6B1A6"],
  ["#5FB5AD", "#37877F", "#97D3CC"],
  ["#A98BD6", "#7F61B4", "#CBB6EA"],
] as const;

/** A gift box, shut and then open. */
export function boxFacets(n: number, open = false): PaperFacet[] {
  const [front, side, top] = BOXES[n % BOXES.length]!;
  const body = [
    f("12,48 58,56 58,96 12,86", front),
    f("58,56 88,46 88,84 58,96", side),
    f("30,51 40,53 40,92 30,90", "#F2C14E"),
    f("70,52 77,50 77,89 70,92", "#C9982A"),
  ];
  if (open) {
    return [
      f("12,48 42,38 88,46 58,56", lit(side, -1, 0.35)),
      ...body,
      f("12,48 42,38 34,14 2,28", top),
      f("88,46 42,38 58,12 98,24", lit(top, -1, 0.2)),
      f("58,56 12,48 2,62 48,72", top),
      f("58,56 88,46 98,58 70,70", front),
    ];
  }
  return [
    ...body,
    f("6,40 58,48 58,60 6,51", lit(front, 1, 0.25)),
    f("58,48 94,37 94,48 58,60", lit(side, 1, 0.15)),
    f("6,40 42,30 94,37 58,48", top),
    f("49,38 20,28 26,8 44,18", "#F7D25F"),
    f("49,38 76,28 78,6 56,16", "#E3A92E"),
    f("49,38 44,18 56,16", "#FCE79C"),
  ];
}

/** What each mission is about, at a glance. */
export const MISSION_ART: Record<MissionId, PaperFacet[]> = {
  // The path on the map, with a finished crease.
  lessons: [
    f("8,20 50,8 50,80 8,92", "#A9D98B"),
    f("50,8 92,20 92,92 50,80", "#6DBBC9"),
    f("24,28 32,26 46,50 38,53", "#FFFDF8"),
    f("38,53 46,50 34,78 26,80", "#EADFC9"),
    f("58,30 72,24 84,36 80,54 64,54 56,42", "#F2C14E"),
    f("70,40 84,36 80,54 64,54", "#DFA02D"),
  ],
  // A paper plane in flight.
  games: [
    f("4,46 96,18 40,62", "#FFFDF8"),
    f("40,62 96,18 56,88", "#CFE0EA"),
    f("40,62 56,88 45,72", "#A9C4D4"),
    f("4,46 40,62 34,80", "#EAF1F5"),
    f("40,62 34,80 48,74", "#8FB0C4"),
  ],
  find: [
    f("62,56 70,50 96,84 84,94", "#8A5A3A"),
    f("70,50 96,84 90,89 66,53", "#B07A50"),
    ...Array.from({ length: 8 }, (_, i) => {
      const p = (turn: number, r: number) => {
        const a = turn * 2 * Math.PI;
        return `${(42 + Math.sin(a) * r).toFixed(1)},${(38 - Math.cos(a) * r).toFixed(1)}`;
      };
      const [a, b] = [(i - 0.5) / 8, (i + 0.5) / 8];
      const light = Math.cos((i / 8) * 2 * Math.PI + 0.7);
      return [
        f(`42,38 ${p(a, 28)} ${p(b, 28)}`, lit("#CFE9F2", light, 0.5)),
        f(`${p(a, 27)} ${p(a, 36)} ${p(b, 36)} ${p(b, 27)}`, lit("#2BA59B", light, 0.45)),
      ];
    }).flat(),
  ],
  // Two links of the chain.
  chain: [1, 2].flatMap((n) => linkFacets(n, { x: n === 1 ? 32 : 68, size: 0.66 })),
  // A speech bubble with sound coming out.
  say: [
    f("6,16 80,8 84,60 10,64", "#2BA59B"),
    f("6,16 80,8 44,38", "#5CC2B9"),
    f("22,63 46,62 20,92", "#1E7A72"),
    f("26,30 34,29 34,47 26,48", "#FFFDF8"),
    f("42,20 50,19 50,54 42,55", "#FFFDF8"),
    f("58,28 66,27 66,45 58,46", "#FFFDF8"),
  ],
};

export interface PaperPattern {
  base: string;
  /** Repeated across the sheet, in a 100 × 100 tile. */
  tile: PaperFacet[];
}

const starTile = (x: number, y: number, size: number, fill: string) =>
  f(
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * 2 * Math.PI;
      const r = i % 2 ? size * 0.42 : size;
      return `${(x + Math.sin(a) * r).toFixed(1)},${(y - Math.cos(a) * r).toFixed(1)}`;
    }).join(" "),
    fill,
  );

/** The sky of a child's paper world. */
export const PATTERNS: Record<string, PaperPattern> = {
  "paper.diamonds": {
    base: "#F9D9D2",
    tile: [
      f("50,18 74,50 50,50", "#EE8A7A"),
      f("50,18 26,50 50,50", "#F6B1A6"),
      f("26,50 50,50 50,82", "#EE8A7A"),
      f("74,50 50,50 50,82", "#D9735F"),
    ],
  },
  "paper.checks": {
    base: "#CDEBE4",
    tile: [f("0,0 50,0 50,50 0,50", "#8FD0C6"), f("50,50 100,50 100,100 50,100", "#7CC4BA")],
  },
  "paper.stripes": {
    base: "#FBEBC3",
    tile: [f("0,0 25,0 25,100 0,100", "#F2C14E"), f("50,0 75,0 75,100 50,100", "#F0AE86")],
  },
  "paper.zigzag": {
    base: "#E0EFF7",
    tile: [f("0,20 50,60 50,84 0,44", "#8FC7E8"), f("50,60 100,20 100,44 50,84", "#6CA9DE")],
  },
  "paper.stars": {
    base: "#DDD0F0",
    tile: [starTile(28, 30, 18, "#A98BD6"), starTile(76, 76, 13, "#F2C14E")],
  },
  "paper.leaves": {
    base: "#E4F2D2",
    tile: [
      f("20,60 34,20 34,60", "#7DBB62"),
      f("48,60 34,20 34,60", "#5C9E3D"),
      f("60,96 78,64 78,96", "#A8D98A"),
      f("94,96 78,64 78,96", "#7DBB62"),
    ],
  },
  "paper.gold": {
    base: "#F2C14E",
    tile: [
      f("0,0 100,0 50,50", "#FCE79C"),
      f("0,0 50,50 0,100", "#F7D25F"),
      f("100,0 100,100 50,50", "#DFA02D"),
    ],
  },
  "paper.rainbow": {
    base: "#F6B1A6",
    tile: ["#EE8A7A", "#F0AE86", "#F2C14E", "#8CCB76", "#6CA9DE", "#A98BD6"].map((fill, i) =>
      f(`0,${i * 16.7} 100,${i * 16.7} 100,${(i + 1) * 16.7} 0,${(i + 1) * 16.7}`, fill),
    ),
  },
  "paper.night": {
    base: "#34406F",
    tile: [
      f("0,0 100,0 0,100", "#3C4A80"),
      starTile(26, 28, 12, "#FCE79C"),
      starTile(74, 62, 8, "#FFFDF8"),
      starTile(40, 86, 5, "#F2C14E"),
    ],
  },
  "paper.crystal": {
    base: "#BFE6F0",
    tile: [
      f("0,0 60,0 30,46", "#E6F7FB"),
      f("60,0 100,0 100,60 30,46", "#A5D8EA"),
      f("0,0 30,46 0,100", "#D3C8F0"),
      f("30,46 100,60 56,100", "#F3D3E6"),
      f("0,100 30,46 56,100", "#CDEFF6"),
    ],
  },
};

const FOR_SALE = ["diamonds", "checks", "stripes", "zigzag", "stars", "leaves"];
const PIECES: SceneryName[] = [
  "tree",
  "tulips",
  "boat",
  "crane",
  "mushrooms",
  "sun",
  "cloud",
  "mountain",
];
/** Everything stars can buy. The special papers are only for milestones in the paper chain. */
export const SHOP: string[] = [
  ...FOR_SALE.map((name) => `paper.${name}`),
  ...PIECES.map((name) => `scenery.${name}`),
];

export const isPaper = (item: string) => item.startsWith("paper.");
export const pieceArt = (item: string) => SCENERY[item.slice("scenery.".length) as SceneryName];
