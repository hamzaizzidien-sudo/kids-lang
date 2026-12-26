import type { CharacterId, Concept, LanguagePack, Story } from "@kids-lang/content-schema";
import { GAME_KINDS } from "@kids-lang/engine";
import { badgeLine } from "../rewards/lines";
import { enGB } from "./strings";

const { album, box, chain, games, language, lesson, missions, myWorld, profiles } = enGB;
const { reward, stars, units, world } = enGB;
const speaking = [
  lesson.sayIt,
  lesson.sayItTurn,
  lesson.sayItAloud,
  lesson.sayItYou,
  lesson.sayItQuiet,
  ...lesson.correct,
];

/** The first half of meeting a word: says which language comes next. */
export const inLanguage = (pack: LanguagePack, uiLang: string) =>
  lesson.inLanguage.replace("{{language}}", pack.nameIn[uiLang] ?? "");

/** Whose voice introduces a language's new words: Nilo's, or that language's own chatterbox. */
export const introducer = (pack: LanguagePack) =>
  pack.introducedBy === "chatterbox" ? `chatterbox-${pack.lang}` : "guide";

/** What each chatterbox says in the child's own language, where it introduces the words. */
export const introLines = (
  concepts: Iterable<Concept>,
  packs: Iterable<LanguagePack>,
  uiLang = "en-GB",
): Record<string, string[]> => {
  const all = [...concepts];
  return Object.fromEntries(
    [...packs]
      .filter((pack) => pack.introducedBy === "chatterbox")
      .map((pack) => [
        introducer(pack),
        [
          inLanguage(pack, uiLang),
          ...all.filter((c) => pack.lexemes[c.id]).map((c) => c.intro[uiLang] ?? ""),
        ],
      ]),
  );
};

/** What the story's teller says, scene by scene. */
export const storyLines = (stories: Iterable<Story>, uiLang = "en-GB") =>
  [...stories].flatMap(({ teller, pages }) =>
    pages.map((page) => ({ who: teller, line: page.line[uiLang] ?? "" })),
  );

/**
 * Every line each character can say. `pnpm make-voices` records them, and a test checks that none
 * is missing. A line that isn't here still works: the device's own voice says it.
 */
export const linesFor = (
  concepts: Iterable<Concept>,
  packs: Iterable<LanguagePack>,
  /** The album's special stickers. */
  badges: Iterable<string> = [],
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
    ...GAME_KINDS.flatMap((kind) => [games[kind].intro, games[kind].again]),
    missions.find,
    album.intro,
    album.soon,
    ...[...badges].map(badgeLine),
    ...speaking,
  ],
  cheerleader: [
    ...speaking,
    reward.sticker,
    reward.stickers,
    reward.shiny,
    reward.hooray,
    reward.badge,
    chain.link,
    chain.held,
    chain.clip,
    chain.special,
    chain.fresh,
    stars.earned,
    missions.done,
    missions.chain,
    box.pick,
    box.item,
    box.stars,
    box.clip,
  ],
  silly: [lesson.oops, missions.games],
  // Mina steps in for Kiko when a frog is one of the pictures.
  calm: [lesson.oops, missions.say, stars.rest],
  explorer: [
    reward.sticker,
    reward.stickers,
    reward.shiny,
    reward.hooray,
    world.crease,
    world.story,
    missions.lessons,
    myWorld.intro,
    myWorld.want,
    myWorld.soon,
    myWorld.yours,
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
