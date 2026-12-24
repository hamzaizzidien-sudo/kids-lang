// The map is one long sheet of paper. The path is a fold line down it, and every stretch of the
// path tilts the paper on either side, so finished stretches look creased and the rest lies flat.

export interface Point {
  x: number;
  y: number;
}

export interface Facet {
  points: string;
  /** How the tilted paper catches the light: -1 in shadow, 1 facing it. */
  light: number;
}

/** The paper between one stop on the path and the next. */
export interface Stretch {
  from: Point;
  to: Point;
  facets: Facet[];
  /** Faint fold lines, as on an origami pattern. */
  folds: Array<[Point, Point]>;
}

export const NODE_GAP = 150;
export const HEAD = 170;
/** Side-to-side position of each lesson, as a share of the path's width from the middle. */
const SWAY = [-0.22, 0.2, 0.3, 0.02, -0.28, -0.12, 0.24, 0.08];
const PATH_WIDTH = 440;

export const pathWidth = (width: number) => Math.min(width, PATH_WIDTH);

/** Where each lesson sits, then the finished model, for a topic that's open. */
export function lessonStops(count: number, width: number): Point[] {
  const across = pathWidth(width);
  const stops = Array.from({ length: count }, (_, i) => ({
    x: width / 2 + SWAY[i % SWAY.length]! * across,
    y: HEAD + i * NODE_GAP,
  }));
  return [...stops, { x: width / 2, y: HEAD + count * NODE_GAP + 30 }];
}

/** Steady "random" numbers, so the paper never changes between visits. */
function noise(row: number, column: number): number {
  const n = Math.sin(row * 127.1 + column * 311.7) * 43758.5453;
  return (n - Math.floor(n)) * 2 - 1;
}

interface Vertex extends Point {
  /** Height above the table. */
  z: number;
}

/** The path is the ridge; the paper falls away to both edges, a little unevenly. */
function row(stop: Point, index: number, width: number, straight: boolean): Vertex[] {
  const wobble = (column: number) => (straight ? 0 : noise(index, column) * 34);
  const height = (column: number, z: number) => z + noise(index + 9, column) * 26;
  return [
    { x: 0, y: stop.y + wobble(0), z: height(0, 0) },
    { x: stop.x * 0.5, y: stop.y + wobble(1), z: height(1, 6) },
    { ...stop, z: 58 },
    { x: stop.x + (width - stop.x) * 0.5, y: stop.y + wobble(3), z: height(3, 6) },
    { x: width, y: stop.y + wobble(4), z: height(4, 0) },
  ];
}

const LIGHT = { x: -0.62, y: -0.5, z: 0.6 };

function facet(a: Vertex, b: Vertex, c: Vertex): Facet {
  const [ux, uy, uz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  const [vx, vy, vz] = [c.x - a.x, c.y - a.y, c.z - a.z];
  let [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(nx, ny, nz) * (nz < 0 ? -1 : 1) || 1;
  [nx, ny, nz] = [nx / length, ny / length, nz / length];
  const facing = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
  const light = Math.max(-1, Math.min(1, (facing - LIGHT.z) * 1.9));
  return { points: [a, b, c].map((p) => `${round(p.x)},${round(p.y)}`).join(" "), light };
}

/** Folds a region of the sheet along its stops. Its top and bottom edges are straight. */
export function foldRegion(stops: Point[], width: number, height: number, seed = 0): Stretch[] {
  const all = [{ x: width / 2, y: 0 }, ...stops, { x: width / 2, y: height }];
  const rows = all.map((stop, i) => row(stop, seed + i, width, i === 0 || i === all.length - 1));
  return rows.slice(1).map((below, i) => {
    const above = rows[i]!;
    const facets: Facet[] = [];
    for (let c = 0; c < above.length - 1; c++) {
      const [a, b, d, e] = [above[c]!, above[c + 1]!, below[c]!, below[c + 1]!];
      if ((i + c) % 2) facets.push(facet(a, b, d), facet(b, e, d));
      else facets.push(facet(a, b, e), facet(a, e, d));
    }
    const folds = below.slice(1).map((p, c): [Point, Point] => [below[c]!, p]);
    return { from: all[i]!, to: all[i + 1]!, facets, folds };
  });
}

/** How far along a stretch a finger is, from 0 to 1. */
export function along(from: Point, to: Point, finger: Point): number {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const share = ((finger.x - from.x) * dx + (finger.y - from.y) * dy) / (dx * dx + dy * dy);
  return Math.max(0, Math.min(1, share));
}

/** Blends two #RRGGBB colours; 0 is all `a`. */
export function mix(a: string, b: string, share: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const blended = [0, 1, 2].map((i) => channel(a, i) + (channel(b, i) - channel(a, i)) * share);
  return `#${blended.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
}

/** A paper colour as it looks when tilted to or from the light. */
export function lit(color: string, light: number, strength: number): string {
  return light >= 0
    ? mix(color, "#FFFFFF", light * strength)
    : mix(color, "#2B2450", -light * strength);
}

const round = (v: number) => Math.round(v * 10) / 10;
