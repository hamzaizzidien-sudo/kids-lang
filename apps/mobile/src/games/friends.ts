import { CHARACTER_IDS } from "@kids-lang/characters";
import { SPECIES, type CharacterId, type ConceptId } from "@kids-lang/content-schema";

/** Who can join in: never beside a picture of their own animal, and Nilo is busy hosting. */
export const friendsFor = (words: readonly ConceptId[]): CharacterId[] =>
  [...CHARACTER_IDS]
    .sort((a, b) => Number(a === "guide") - Number(b === "guide"))
    .filter((id) => !words.some((w) => w.endsWith(`.${SPECIES[id]}`)));
