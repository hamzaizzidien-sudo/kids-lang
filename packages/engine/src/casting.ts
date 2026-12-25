import { SPECIES, type CharacterId, type ConceptId } from "@kids-lang/content-schema";

/**
 * Picks who appears. A rabbit asking a child to find the rabbit is confusing, so a character
 * steps aside when their own animal is one of the words on screen.
 */
export function castFor(
  preferred: readonly [CharacterId, ...CharacterId[]],
  words: readonly ConceptId[],
): CharacterId {
  const clashes = (id: CharacterId) => words.some((w) => w.endsWith(`.${SPECIES[id]}`));
  return preferred.find((id) => !clashes(id)) ?? preferred[0];
}
