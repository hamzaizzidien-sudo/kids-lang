import type { ChildProfile, Learning } from "./store";

/** How many players were added, moved on to newer progress, or left alone. */
export interface Brought {
  added: number;
  updated: number;
  same: number;
}

const START = "KIDS";

/** Catches a code that was only partly copied. It isn't a secret or a signature. */
function checksum(text: string) {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) >>> 0;
  return sum.toString(36);
}

/** Every player as one piece of text, for a grown-up to carry to another device by hand. */
export function packPlayers(players: readonly ChildProfile[], version: number): string {
  // Base 64 only takes plain characters, and a nickname can be in any script.
  const plain = JSON.stringify(players).replace(
    /[^ -~]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  const body = btoa(plain);
  return `${START}.${version}.${body}.${checksum(body)}.`;
}

/** Undefined when the text isn't a whole code. A message may have added spaces or words around it. */
export function unpackPlayers(
  text: string,
): { players: ChildProfile[]; version: number } | undefined {
  const found = /KIDS\.(\d+)\.([A-Za-z0-9+/=]+)\.([a-z0-9]+)\./.exec(text.replace(/\s/g, ""));
  if (!found) return undefined;
  const [, version, body, sum] = found;
  if (checksum(body!) !== sum) return undefined;
  try {
    const players: unknown = JSON.parse(atob(body!));
    return Array.isArray(players) && players.every(isPlayer)
      ? { players, version: Number(version) }
      : undefined;
  } catch {
    return undefined;
  }
}

function isPlayer(p: unknown): p is ChildProfile {
  const { id, nickname, avatar, learning } = (p ?? {}) as Partial<ChildProfile>;
  return Boolean(id && nickname && avatar && learning);
}

/** Whether a player has everything the other one has, so nothing is lost by keeping only them. */
function hasAllOf(a: ChildProfile, b: ChildProfile) {
  const learnt = (mine: Learning | undefined, theirs: Learning) =>
    Boolean(mine) &&
    theirs.completedLessons.every((l) => mine!.completedLessons.includes(l)) &&
    mine!.stickers.length >= theirs.stickers.length;
  return (
    Object.entries(b.learning).every(([lang, theirs]) => learnt(a.learning[lang], theirs)) &&
    b.rewards.items.every((item) => a.rewards.items.includes(item)) &&
    a.rewards.chain.links + sum(a.rewards.chain.finished) >=
      b.rewards.chain.links + sum(b.rewards.chain.finished)
  );
}
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/**
 * Nothing is ever taken away. The same player moves on to whichever progress is further; if they
 * played different things on each device, both are kept, as two players.
 */
export function mergePlayers(here: readonly ChildProfile[], brought: readonly ChildProfile[]) {
  const profiles = [...here];
  const counts: Brought = { added: 0, updated: 0, same: 0 };
  brought.forEach((player, n) => {
    const at = profiles.findIndex((p) => p.id === player.id);
    const mine = profiles[at];
    if (!mine) {
      profiles.push(player);
      counts.added++;
    } else if (hasAllOf(mine, player)) {
      counts.same++;
    } else if (hasAllOf(player, mine)) {
      profiles[at] = player;
      counts.updated++;
    } else if (profiles.some((p) => hasAllOf(p, player) && p.nickname === player.nickname)) {
      // Kept as a second player last time.
      counts.same++;
    } else {
      profiles.push({ ...player, id: `p${Date.now().toString(36)}-${n}` });
      counts.added++;
    }
  });
  return { profiles, brought: counts };
}
