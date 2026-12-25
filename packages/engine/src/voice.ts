/**
 * Decides whether a child has spoken, from how loud the microphone is. It never knows or judges
 * what was said. Pure: the app feeds it levels and the time.
 */
export type Ear = ReadonlyArray<{
  /** Milliseconds since listening began. */
  at: number;
  /** Below full volume, so always 0 or less. */
  decibels: number;
}>;

export type EarSays = "waiting" | "speaking" | "heard" | "quiet";

/** Skips the thump of the tap, and phones that report silence until the microphone warms up. */
const SETTLE_MS = 200;
/** Less than this is a click or a cough. Even "no" is longer. */
const ENOUGH_MS = 150;
/** A pause this long means they've finished. */
const PAUSE_MS = 1000;
/** With nothing heard for this long, the child is invited again. */
const PATIENCE_MS = 6000;
const LONGEST_MS = 8000;
/** A voice stands out from the room by this much. */
const ABOVE_ROOM = 12;
const QUIETEST_ROOM = -60;
const LOUDEST_ROOM = -30;

export const newEar = (): Ear => [];

const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/**
 * Looks back over everything so far, because a child may speak the moment they tap: how quiet the
 * room is only shows once they stop.
 */
function lookBack(ear: Ear) {
  const room = ear.reduce(
    (quietest, { decibels }) => clamp(decibels, QUIETEST_ROOM, quietest),
    LOUDEST_ROOM,
  );
  const voice = room + ABOVE_ROOM;
  let [loudMs, lastLoud, before] = [0, 0, SETTLE_MS];
  for (const { at, decibels } of ear) {
    if (decibels >= voice) {
      loudMs += at - before;
      lastLoud = at;
    }
    before = at;
  }
  return { voice, spoke: loudMs >= ENOUGH_MS, lastLoud };
}

export function hear(
  ear: Ear,
  decibels: number,
  at: number,
): {
  ear: Ear;
  /** 0 to 1, for showing the child that they're heard. */
  level: number;
  says: EarSays;
} {
  if (at <= SETTLE_MS) return { ear, level: 0, says: "waiting" };
  const next = [...ear, { at, decibels }];
  const { voice, spoke, lastLoud } = lookBack(next);
  const paused = at - lastLoud >= PAUSE_MS;
  const tooLong = at >= LONGEST_MS;
  let says: EarSays = decibels >= voice ? "speaking" : "waiting";
  if (spoke && (paused || tooLong)) says = "heard";
  else if (tooLong || (at >= PATIENCE_MS && paused)) says = "quiet";
  return { ear: next, level: clamp((decibels - voice + 6) / 26, 0, 1), says };
}

/** The child tapped to say they've finished. */
export const finishHearing = (ear: Ear): EarSays => (lookBack(ear).spoke ? "heard" : "quiet");
