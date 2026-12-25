/**
 * Whether two words are easy to mix up by ear, such as "gato" and "pato". Compares spelling with
 * accents and Arabic vowel marks removed, which is close enough to keep a pair out of one lesson.
 */
export function soundsAlike(a: string, b: string): boolean {
  const [x, y] = [plain(a), plain(b)];
  return distance(x, y) / Math.max(x.length, y.length) <= 0.34;
}

const plain = (word: string) => word.normalize("NFD").replace(/\p{M}/gu, "");

/** Levenshtein: the fewest letters to change, add or remove. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const swap = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      next.push(Math.min(swap, row[j]! + 1, next[j - 1]! + 1));
    }
    row = next;
  }
  return row[b.length]!;
}
