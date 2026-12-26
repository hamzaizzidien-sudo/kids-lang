import {
  AgeBandProfile,
  Concept,
  ContentManifest,
  LanguagePack,
  Lesson,
  Story,
  Unit,
  type AgeBand,
  type ConceptId,
} from "@kids-lang/content-schema";
import { audioAssets, paperArt, paperScenes, rawContent } from "./generated";

// Parse the bundled content once at startup; a broken pack fails loudly in dev.
export const manifest = ContentManifest.parse(rawContent.manifest);
export const concepts = new Map(
  rawContent.concepts.map((c) => Concept.parse(c)).map((c) => [c.id, c]),
);
export const units = rawContent.units.map((u) => Unit.parse(u)).sort((a, b) => a.order - b.order);
export const lessons = new Map(
  rawContent.lessons.map((l) => Lesson.parse(l)).map((l) => [l.id, l]),
);
export const profiles = new Map(
  rawContent.profiles.map((p) => AgeBandProfile.parse(p)).map((p) => [p.id, p]),
);
export const packs = new Map(
  rawContent.packs.map((p) => LanguagePack.parse(p)).map((p) => [p.lang, p]),
);

/** The story behind the course, scene by scene: the opening, then both ends of each topic. */
export const stories = rawContent.stories
  .map((s) => Story.parse(s))
  .sort((a, b) => placeOf(a) - placeOf(b));
function placeOf({ unitId, when }: Story) {
  const unit = units.findIndex((u) => u.id === unitId);
  return when === "opening" ? -1 : unit * 2 + (when === "end" ? 1 : 0);
}

export { audioAssets, paperArt, paperScenes };

/** "Smooth the fold": revision from every topic, offered when several words are due. */
export const SMOOTH_FOLD = Lesson.parse({
  id: "smooth-the-fold",
  unitId: "revision",
  kind: "bigFold",
  estimatedMinutes: 5,
});

/** A lesson on the path, or the revision one that isn't. */
export const findLesson = (id: string) => (id === SMOOTH_FOLD.id ? SMOOTH_FOLD : lessons.get(id));

/** Words that are things people say, such as "thank you". */
export const sayings: ReadonlySet<ConceptId> = new Set(
  [...concepts.values()].filter((c) => c.kind === "saying").map((c) => c.id),
);

/** Every built lesson, in the order children meet them. */
export const COURSE = units.flatMap((u) => u.lessons.map((l) => l.id));

/** Words taught before a lesson. A Big Fold covers its own level. */
export function wordsBefore(lesson: Lesson): ConceptId[] {
  const refs = units.find((u) => u.id === lesson.unitId)?.lessons ?? [];
  return refs
    .slice(
      0,
      Math.max(
        0,
        refs.findIndex((l) => l.id === lesson.id),
      ),
    )
    .flatMap((ref) => lessons.get(ref.id) ?? [])
    .filter((l) => lesson.kind !== "bigFold" || l.level === lesson.level)
    .flatMap((l) => l.teaches);
}

export function getPack(lang: string): LanguagePack {
  const pack = packs.get(lang);
  if (!pack) throw new Error(`No bundled pack for "${lang}"`);
  return pack;
}

export function getProfile(band: AgeBand): AgeBandProfile {
  const profile = profiles.get(band);
  if (!profile) throw new Error(`No age-band profile "${band}"`);
  return profile;
}

/** BCP 47 tag for device speech, from the pack's variety ("es-ES") or its language ("ar"). */
export function speechLocale(pack: LanguagePack): string {
  return pack.variety && /^[a-z]{2,3}-[A-Z]{2}$/.test(pack.variety) ? pack.variety : pack.lang;
}
