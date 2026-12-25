import type { PaperFacet } from "../content/art";

const f = (points: string, fill: string): PaperFacet => ({ points, fill });

/** Folded-paper scenery beside the path. Each fits a 100 × 100 box. */
export const SCENERY = {
  tree: [
    f("45,78 55,78 56,98 44,98", "#8A5A3A"),
    f("50,4 26,40 50,44", "#5FA565"),
    f("50,4 50,44 74,40", "#3F8551"),
    f("50,24 18,62 50,66", "#6BB06F"),
    f("50,24 50,66 82,62", "#46905A"),
    f("50,46 10,82 50,86", "#7ABD7B"),
    f("50,46 50,86 90,82", "#4F9A62"),
  ],
  mountain: [
    f("2,92 38,20 48,92", "#8FA3C2"),
    f("38,20 48,92 70,92", "#6F85A8"),
    f("38,20 28,41 36,48 42,40 48,46 49,42", "#FFFDF8"),
    f("46,92 72,44 80,92", "#A4B6D1"),
    f("72,44 80,92 98,92", "#7C92B4"),
    f("72,44 65,57 71,61 76,56 79,60", "#FFFFFF"),
  ],
  cloud: [
    f("4,64 22,42 40,64", "#FFFFFF"),
    f("22,42 44,24 56,64 40,64", "#F3F7FA"),
    f("44,24 68,34 56,64", "#E1EAF1"),
    f("68,34 96,64 56,64", "#D2DEE8"),
    f("4,64 96,64 80,74 18,74", "#C3D2DF"),
  ],
  boat: [
    f("48,8 48,58 16,58", "#FFFDF8"),
    f("48,8 78,58 48,58", "#EADFC9"),
    f("4,60 96,60 76,86 24,86", "#E66A5C"),
    f("50,60 96,60 76,86", "#C24A43"),
    f("4,60 50,60 24,86", "#F08A7C"),
  ],
  crane: [
    f("44,58 4,34 36,74", "#8CCBEA"),
    f("54,56 84,24 98,34 88,34 58,74", "#5FB0DC"),
    f("36,74 58,74 47,88", "#3E8FC4"),
    f("44,58 34,6 62,56", "#B9E0F2"),
    f("34,6 62,56 70,50", "#6DB9E0"),
    f("44,58 62,56 58,74 36,74", "#4798CB"),
  ],
  tulips: [
    f("30,46 34,46 38,96 34,96", "#4F8F33"),
    f("68,38 72,38 66,96 62,96", "#4F8F33"),
    f("36,84 14,60 34,96", "#6BAE4A"),
    f("64,82 90,56 66,96", "#5C9E3D"),
    f("32,14 16,24 20,48 32,52", "#F08A7C"),
    f("32,14 48,24 44,48 32,52", "#D9534A"),
    f("16,16 32,34 32,52 20,48", "#F6B1A6"),
    f("70,4 54,14 58,38 70,42", "#FBDD7A"),
    f("70,4 86,14 82,38 70,42", "#E3B23A"),
    f("54,6 70,24 70,42 58,38", "#FCE79C"),
  ],
  sun: [
    f("50,2 58,24 42,24", "#F2C14E"),
    f("98,50 76,58 76,42", "#E3A92E"),
    f("50,98 42,76 58,76", "#D9962A"),
    f("2,50 24,42 24,58", "#F7D25F"),
    f("84,16 74,38 62,26", "#EBB43C"),
    f("84,84 62,74 74,62", "#D9962A"),
    f("16,84 26,62 38,74", "#EBB43C"),
    f("16,16 38,26 26,38", "#FBDD7A"),
    f("50,26 26,50 50,50", "#FCE79C"),
    f("50,26 74,50 50,50", "#F7D25F"),
    f("26,50 50,74 50,50", "#F2C14E"),
    f("74,50 50,74 50,50", "#E3A92E"),
  ],
  mushrooms: [
    f("40,56 58,56 62,96 36,96", "#FFF1DE"),
    f("49,56 58,56 62,96 49,96", "#E9D3B4"),
    f("48,8 8,56 48,62", "#E66A5C"),
    f("48,8 48,62 90,56", "#C24A43"),
    f("34,30 42,38 32,46 26,40", "#FFFDF8"),
    f("60,34 68,42 60,50 54,42", "#F4DEC3"),
    f("78,78 84,78 86,96 76,96", "#FFF1DE"),
    f("80,56 62,78 80,82", "#F2C14E"),
    f("80,56 80,82 98,78", "#D9A42C"),
  ],
} satisfies Record<string, PaperFacet[]>;

export type SceneryName = keyof typeof SCENERY;

interface Look {
  /** Paper colours down the region, blended from one to the next. */
  papers: [string, ...string[]];
  /** Beside each stop, on the side the path isn't. */
  scenery: SceneryName[];
}

/** Every topic is its own kind of place. Topics without a look of their own share a meadow. */
const LOOKS: Record<string, Look> = {
  animals: {
    papers: ["#A9D98B", "#7CC489", "#6DBBC9", "#8CCB76", "#E9CB74", "#F0AE86", "#B7A3D6"],
    scenery: ["tree", "tulips", "crane", "boat", "tree", "mushrooms", "sun", "mountain"],
  },
  "hello-goodbye": {
    papers: ["#F9D08B", "#F6B88C", "#F2A3A0", "#D9A3CF", "#A9B4E6", "#8FC7E8", "#9BD8C9"],
    scenery: ["sun", "cloud", "tulips", "boat", "crane", "tree", "cloud", "tulips"],
  },
  colours: { papers: ["#C2A7E0"], scenery: ["tulips"] },
  numbers: { papers: ["#8FCDEB"], scenery: ["cloud"] },
  family: {
    papers: ["#B5DD95", "#E9D47E", "#F4B07E", "#EE9A93", "#C9A5DB", "#93B8E8", "#8ED0BE"],
    scenery: ["tree", "mushrooms", "tulips", "cloud", "tree", "boat", "sun", "mountain"],
  },
  "food-fruit": { papers: ["#F5C35B"], scenery: ["mushrooms"] },
  body: { papers: ["#7FCFC5"], scenery: ["crane"] },
  clothes: { papers: ["#A5C4EC"], scenery: ["boat"] },
  toys: { papers: ["#F2B45A"], scenery: ["cloud"] },
  feelings: { papers: ["#EFA3B4"], scenery: ["mountain"] },
};
const MEADOW: Look = { papers: ["#A9D98B"], scenery: ["tree"] };

export const lookOf = (unitId: string): Look => LOOKS[unitId] ?? MEADOW;
