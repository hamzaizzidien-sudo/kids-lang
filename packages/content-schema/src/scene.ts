import { z } from "zod";

/**
 * A moving picture made of folded paper, for words a still can't explain: "goodbye" is somebody
 * walking away. Drawn in a 100 × 100 box and played in a loop.
 */
const Points = z.string().regex(/^-?[\d.]+,-?[\d.]+( -?[\d.]+,-?[\d.]+){2,}$/);
const Facet = z.tuple([Points, z.string().regex(/^#[0-9A-Fa-f]{6}$/)]);
/** Values over the loop: [when, value], with `when` from 0 to 1. Eased in between. */
const Track = z
  .array(z.tuple([z.number().min(0).max(1), z.number()]))
  .min(2)
  .refine((keys) => keys.every(([t], i) => !i || t >= keys[i - 1]![0]), "keys must be in order");

const Move = z.strictObject({
  x: Track.optional(),
  y: Track.optional(),
  /** Degrees, clockwise, about the pivot. */
  r: Track.optional(),
  s: Track.optional(),
  /** How tall it stands: 1 is upright, near 0 is folded flat on to its pivot. */
  h: Track.optional(),
  /** Opacity. */
  o: Track.optional(),
});

/** Facets, with more pieces on top that move along with them: an arm on a body. */
export interface ScenePart {
  pivot?: [number, number];
  move?: z.infer<typeof Move>;
  facets?: Array<[points: string, fill: string]>;
  parts?: ScenePart[];
}
const ScenePart: z.ZodType<ScenePart> = z.lazy(() =>
  z.strictObject({
    pivot: z.tuple([z.number(), z.number()]).optional(),
    move: Move.optional(),
    facets: z.array(Facet).optional(),
    parts: z.array(ScenePart).optional(),
  }),
);

export const Scene = z.strictObject({
  /** Length of the loop. */
  seconds: z.number().positive(),
  /** The moment, from 0 to 1, that tells the story best as a still. */
  still: z.number().min(0).max(1),
  /** The place. Left out of shadows and tiny pictures. */
  backdrop: z.array(ScenePart),
  parts: z.array(ScenePart).min(1),
});
export type Scene = z.infer<typeof Scene>;
export type SceneTrack = z.infer<typeof Track>;

/** A track's value at a moment. Runs on the animation thread, so it stays plain. */
export function valueAt(track: SceneTrack | undefined, t: number, otherwise: number): number {
  "worklet";
  if (!track) return otherwise;
  let [before, from] = track[0]!;
  if (t <= before) return from;
  for (let i = 1; i < track.length; i++) {
    const [at, to] = track[i]!;
    if (t <= at) {
      const u = at > before ? (t - before) / (at - before) : 1;
      return from + (to - from) * u * u * (3 - 2 * u);
    }
    before = at;
    from = to;
  }
  return from;
}

type Matrix = readonly [number, number, number, number, number, number];

/** The scene's figures, without the backdrop, as flat facets at its best moment. */
export function stillOf(scene: Scene): Array<{ points: string; fill: string }> {
  const out: Array<{ points: string; fill: string }> = [];
  const draw = (part: ScenePart, [a, b, c, d, e, f]: Matrix) => {
    const at = (key: keyof NonNullable<ScenePart["move"]>, otherwise: number) =>
      valueAt(part.move?.[key], scene.still, otherwise);
    if (at("o", 1) < 0.5) return;
    const [px, py] = part.pivot ?? [50, 50];
    const turn = (at("r", 0) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn) * at("s", 1), Math.sin(turn) * at("s", 1)];
    const h = at("h", 1);
    const [x, y] = [
      px + at("x", 0) - cos * px + sin * h * py,
      py + at("y", 0) - sin * px - cos * h * py,
    ];
    const m: Matrix = [
      a * cos + c * sin,
      b * cos + d * sin,
      (c * cos - a * sin) * h,
      (d * cos - b * sin) * h,
      a * x + c * y + e,
      b * x + d * y + f,
    ];
    const place = (point: string) => {
      const [u, v] = point.split(",").map(Number) as [number, number];
      return [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]]
        .map((n) => Math.round(n * 10) / 10)
        .join();
    };
    for (const [points, fill] of part.facets ?? []) {
      out.push({ points: points.split(" ").map(place).join(" "), fill });
    }
    for (const child of part.parts ?? []) draw(child, m);
  };
  for (const part of scene.parts) draw(part, [1, 0, 0, 1, 0, 0]);
  return out;
}
