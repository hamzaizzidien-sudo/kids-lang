import type { CharacterId, Concept, LanguagePack } from "@kids-lang/content-schema";
import { enGB } from "./strings";

const { games, lesson, profiles, language, reward, world, units } = enGB;
const speaking = [lesson.sayIt, lesson.sayItTurn, ...lesson.correct];

/** The first half of meeting a word: says which language comes next. */
export const inLanguage = (pack: LanguagePack, uiLang: string) =>
  lesson.inLanguage.replace("{{language}}", pack.nameIn[uiLang] ?? "");

/**
 * Every line each character can say. `pnpm make-voices` records them, and a test checks that none
 * is missing. A line that isn't here still works: the device's own voice says it.
 */
export const linesFor = (
  concepts: Iterable<Concept>,
  packs: Iterable<LanguagePack>,
  uiLang = "en-GB",
): Record<CharacterId, string[]> => ({
  guide: [
    profiles.title,
    language.title,
    ...[...concepts].map((c) => c.intro[uiLang] ?? ""),
    ...[...packs].map((p) => inLanguage(p, uiLang)),
    lesson.findSaying,
    lesson.listenTap,
    lesson.shadowMatch,
    lesson.hideAndSeek,
    lesson.whoSaidIt,
    lesson.whoSaidItPick,
    lesson.whatsMissingLook,
    lesson.whatsMissing,
    lesson.paperPairs,
    lesson.dragMatch,
    ...[games.bounce, games.peekaboo, games.boats].flatMap((g) => [g.intro, g.again]),
    ...speaking,
  ],
  cheerleader: [...speaking, reward.sticker, reward.hooray],
  silly: [lesson.oops],
  // Mina steps in for Kiko when a frog is one of the pictures.
  calm: [lesson.oops],
  explorer: [
    reward.sticker,
    reward.hooray,
    world.crease,
    ...Object.values(units).map((unit) => world.intro.replace("{{unit}}", unit)),
  ],
});

/** Where a character's recording of a line lives. */
export function lineFile(text: string, character: string): string {
  const slug = text
    .toLocaleLowerCase("en-GB")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `audio/en-GB/${character}_${slug}.mp3`;
}
