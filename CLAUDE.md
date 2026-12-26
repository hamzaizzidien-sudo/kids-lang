# Kids Language App: Brief for Claude Code

This is a gamified language-learning app for young children, in the spirit of Duolingo but designed for children who cannot read yet.
**Launch scope:** ages 3–5, teaching Spanish, French, Arabic and Turkish to English (UK) speakers.
**Later updates:** ages 5–8 (with avatars), then ages 8–12 (with an avatar designer).

The full product plan is the blueprint: https://claude.ai/artifact/1EpfRKVq7pNHC5VzwrXwHe (course size, activities, games, rewards, revision and build order). This file has everything you need to build. When this brief and the code disagree, ask before changing direction.

---

## 1. Non-negotiable principles

1. **Audio-first, text-optional.** Every instruction is spoken. Whether text shows is controlled by the child's age band.
2. **One engine, many languages.** Lessons reference *language-neutral concepts*. Adding a language means adding data only, with zero new screens or components.
3. **Age band is configuration, not code branches.** Never write `if (age < 5)` in a component. Read capabilities from the age-band profile.
4. **Never punish a 3–5 year old.** No lives, timers or fail screens. A wrong answer leads to a gentle retry.
5. **Characters are data-driven.** The five folded-paper narrators are drawn from `design/characters/characters.json`, and every one implements the same controller (section 6). Never hand-draw or hard-code a character in a screen.
6. **Privacy by design.** See section 8. No third-party analytics or ad SDKs, ever.
7. **Offline-first.** Lesson packs download and play without a network connection.

---

## 2. Stack

| Layer | Choice |
| --- | --- |
| App | React Native + Expo (latest SDK), TypeScript strict, Expo Router |
| Characters | `react-native-svg` + Reanimated, rendering `characters.json` (Rive is optional later, behind the same controller) |
| Motion | Reanimated, Gesture Handler, React Native Skia for effects |
| Audio | `expo-audio`, preload every clip a lesson needs before it starts |
| Speech | `sayIt` hears that the child spoke and plays it back (`useVoice`). It never judges what was said. If speech recognition is ever added it must be on-device, and only ever add praise |
| State | Zustand for app state; progress persisted locally (MMKV or SQLite) |
| Content | JSON packs validated with Zod. Source of truth is `content/` in git |
| Backend (Phase 4, not now) | Supabase, UK/EU region, for parent accounts and progress sync |
| Monorepo | pnpm workspaces + Turborepo |
| Tests | Vitest for packages, Jest + React Native Testing Library for the app |

Check current package versions before installing. Don't rely on remembered versions.

---

## 3. Repository layout

```
kids-lang/
  apps/mobile/                 Expo app
  apps/studio/                 (later) web content studio; leave a stub README
  packages/engine/             pure TS: lesson runner, exercise logic, spaced repetition
  packages/content-schema/     Zod schemas + inferred types + validator CLI
  packages/characters/         controller contract, PaperCharacter renderer, unfold animation
  design/characters/           MASTER ART: characters.json, 25 SVGs, preview.html (read its README)
  packages/ui/                 design tokens, kid-sized components
  content/
    concepts/                  one JSON per concept + art refs
    curriculum/                units, lessons, exercises (by age band)
    packs/{es,fr,ar,tr}/       lexemes per language
    voices.json                who sounds like what: ElevenLabs voice per character and language
    story/                     the story behind the course, one JSON per scene
    audio/{es,fr,ar,tr}/       the chatterbox's words
    audio/en-GB/               the characters' lines
    audio/sfx/                 paper sounds, chimes and animal noises
    art/                       concept art (placeholders in dev)
  scripts/                     validate-content, build-packs
```

`packages/engine` must have **no React or React Native imports**. It is pure logic and fully unit-tested.

---

## 4. Content model

The core idea: **curriculum → concepts ← language packs**, combined at runtime by the engine.

```ts
// Language-neutral
Concept {
  id: string                 // "animal.cat", "colour.red", "greeting.hello"
  gloss: Record<UILang, string>  // { "en-GB": "cat" }, for grown-ups and screen readers
  intro: Record<UILang, string>  // "Look! A cat!", spoken before the new word
  kind?: "thing" | "saying"       // a saying ("thank you") is never hidden or shown as a shadow
  art: string                // asset ref: a moving scene (.json) or a still (.svg)
  sfx?: string               // e.g. meow
  tags: string[]
}

Unit     { id, order, why (its place in the course), title (UI-language key), theme, worldArt, models: ArtRef[] (one per level), lessons: LessonRef[], ageBands: AgeBand[] }
Lesson   { id, unitId, level, kind: "new" | "practice" | "bigFold", teaches: ConceptId[], estimatedMinutes,
           exercises?: Exercise[] }   // only for hand-written lessons; the engine mixes the rest
Exercise { id, template: ExerciseTemplate, targets: ConceptId[], distractors?: ConceptId[], host?: CharacterId, params?: {...} }

// Per language
LanguagePack {
  lang: "es" | "fr" | "ar" | "tr" | string   // open-ended: new languages are data only
  nameIn: Record<UILang, string>              // { "en-GB": "Spanish" }
  variety?: string                            // e.g. "ar-MSA", "es-ES"
  direction: "ltr" | "rtl"
  introducedBy?: "guide" | "chatterbox"       // the owner's decision; see "Who says what"
  lexemes: Record<ConceptId, Lexeme>
  overrides?: { lessons?: Lesson[] }          // language-specific extras (e.g. Arabic letters for 5–8)
}

Lexeme {
  text: string
  transliteration?: string                    // required for ar
  article?: string; gender?: "m" | "f" | "n"
  audio: { chatterbox: string }               // the word; see "Who says what" in section 6
  visemes?: Record<CharacterId, string>       // lip-sync timing file
  review: { status: "draft" | "reviewed" | "approved"; reviewer?: string }
}

AgeBandProfile {
  id: "3-5" | "5-8" | "8-12"
  showText: boolean
  maxChoices: number                          // 3 for 3–5
  allowedTemplates: ExerciseTemplate[]
  sessionExercises: [min, max]                // [5, 6] for 3–5
  livesEnabled: boolean                       // false for 3–5
  timersEnabled: boolean                      // false for 3–5
  rewards: ("stickers" | "world" | "streak" | "collections" | "avatarItems" | "quests")[]
}
```

### Validation (`pnpm validate-content`, runs in CI)
Fail the build if any of these is true:
- A lesson references a concept with no lexeme in any shipped language pack.
- A lexeme is missing chatterbox audio.
- An animal character voices the name of a different animal.
- Two words taught in the same lesson sound alike in any shipped language.
- A shipped lexeme isn't `approved`. In dev, allow `draft` behind a flag.
- An Arabic lexeme has no transliteration.
- A shipped language has no `introducedBy` decision. In dev this is a warning.
- A story scene uses a word that hasn't been taught by then, or lacks a picture or sound.
- An exercise uses a template not allowed by its unit's age bands.

---

## 5. Engine (`packages/engine`)

- `createSession(profile, lesson, pack, progress) → Session` gives a deterministic sequence of exercise *states*, ready to render.
- `answer(session, choice) → { correct, feedback: "celebrate" | "oops-retry" | "carry-on", next }`. On a wrong answer in 3–5, the same exercise repeats with the correct item highlighted.
- **Lesson mixer (`mixer.ts`):** each lesson introduces its new words (`meet`), then plays 5 different activities. Speaking is always included, and two lessons in a row never open the same way.
- **Spaced repetition (`progress.ts`):** each (child, language, word) climbs steps. It is **known** after first-try recall on 3 different days in at least 2 activities, then returns after 7, 14, 30 and 60 days. A miss drops two steps. `sayIt` and `paperPairs` are practice, never proof.
- **Revision placement:** due words appear at random points, weighted to the most overdue: 1 of 5 activities in a new lesson (2 with a backlog), 3 of 5 in practice, all 5 in a Big Fold.
- Seedable randomness, so tests are deterministic.
- Each template is a pure function: `(exercise, pack, profile) → ExerciseViewModel`.

- **Sound-alikes** (`soundsAlike`, e.g. "gato" and "pato") are kept off the same screen while other words are available.

### Course order
Topics follow how children pick up words, not a random list: hello & goodbye, family, animals, food & fruit, body, toys, clothes, numbers, colours, feelings. Each unit's `why` gives the reason. The map is one path in that order, and one lesson is open at a time. Grown-ups can open them all in their area (`openAll`).

### End-of-lesson games
A lesson goes: activities, a game, the sticker, then a celebration. The lesson is saved before the game starts, so leaving it early loses nothing.
- Rules live in `packages/engine/src/games.ts` (`createGame`, `playRound`). There are 16 games. `gameFor` takes them in turn through the whole course, so a topic never has one twice and most come back every other topic. The very first lesson and every Big Fold end with Bounce. Daily revision changes its game every day.
- Screens live in `apps/mobile/src/games`. `useWordGame` and `GameFrame` hold everything the games share, so a new game is only its own scene. `Tally` shows how far the child has come, and `useClock` moves things that swim or stroll by. Grown-ups can open any game from their area (`app/parent/games.tsx`); it earns nothing.
- **A game says only the word being asked for,** when it is asked or replayed. It never repeats a word after the answer, or names a wrong picture, because that runs into the next word.
- **Bounce:** hear a word, tap its picture, and the paper bird bounces off it, up from the meadow to the sun. 8 rounds, or 12 after a Big Fold; 2 pads at level 1, then 3.
- **Peekaboo:** everyone peeks out of the paper house, the flaps close, then a name is called. A wrong flap stays open, so the child sees who was there. 6 rounds, up to 3 flaps. Sayings are never hidden, so topics made of sayings skip it.
- **Paper boats:** hear a word and send the boat to its island, by dragging it or tapping the island. 2 seas of 4 boats.
- **Paper planes:** three friends each think of something. Throw the plane, or tap a friend, to give it to whoever wants the word. Only the wish that came true changes. 8 rounds.
- **Box tower:** stack the box with the right picture, by dragging or tapping. A friend rides the tower up to the moon. 8 boxes.
- **Dragon parade:** lead the dragon to the right picture, by dragging or tapping. Everything it finds joins its tail. 8 rounds.
- **Treasure map:** pick the right path at each fork, and the next fold of the map opens. 6 forks, then the treasure.
- **Fly through:** tap to flap up to the right window, or tap a window to fly straight there. The wall waits for the first tap, and a bump brings the same wall round again. 6 walls, with 2 windows at level 1, then 3.
- **Jumping frogs:** pull the paper frog back and let go, or tap a lily pad. 8 rounds. A grasshopper jumps instead when "frog" is one of the words.
- **Fishing pond:** lower the hook to the fish carrying the picture, by dragging or tapping. 8 rounds. Fish wait for the hook.
- **Night light:** move the lantern to light up what's hidden, then tap it. Nothing can be chosen before it has been seen. 6 rounds. Like Peekaboo, it never hides sayings.
- **Paper garden:** press and hold a pot until its flower unfolds. Two taps do it too, and a pot keeps what it has grown.
- **Photo safari:** each picture stops in the frame. Press the camera when the right one is there, or tap the picture. A press always takes a photo, and after a wrong one the next picture walks straight in, so quick presses get there too. The helping hand is on the camera. 8 photos.
- **Marble run:** tip the ramps, then let the marble go. Tapping a picture tips the ramps towards it. 2 pictures at level 1, then 3 with a second ramp. It never starts pointing at the answer.
- **Paper shop** and **Paper band** ask for a short list (`asks`, `stillAsked`): one word first, then two. The shop takes them in any order and always leaves something on the shelf; the band needs the right order, then plays the tune back. The list isn't repeated part-way unless the child slips or waits.
- Waiting for later levels: Magic word (until speech can be recognised), Paper train (level 3 phrases) and Puppet show (level 5 sentences).
- All 16 play from level 1 with single words. The blueprint's harder versions (two planes in order, lists, sizes and colours, longer directions) come with later levels.
- No game can be lost or has a time limit. A wrong picture costs nothing: the word is said again with the right picture wiggling. A child who waits gets the word again and a paper hand showing where to tap.
- Games use only words the child has met; a new word needs 3 activities in its lesson first (`gameWords`). They are practice, so they never change what counts as known.
- Nilo explains each game in full the first 2 times, then just names it. In Bounce, a paper plane replaces the bird when "bird" is one of the words.

### Rewards
Rules live in `packages/engine/src/rewards.ts`, pure and given the day; the store keeps one `Rewards` per child, shared by their languages. The age band's `rewards` list turns each part on: `collections` (stars, boxes, paper world), `streak` (the chain), `quests` (missions).
- **Nothing is ever taken away.** No screen shows a loss, and no character is sad that a child was away.
- **Paper stars:** 10 a lesson, 20 a Big Fold, 5 a mission. They stop after 3 lessons a day, when Mina suggests a rest; the child can play on. Never sold for money.
- **Paper chain:** one link for each day with a lesson. Rest days (a grown-up picks 3, 5 or 7 days a week) come first, then a paper clip holds a missed day by itself. One clip per 7 links, 2 kept. When both run out the chain is hung up and a new one starts. Links 7, 30, 50 and 100 unlock special papers.
- **Gift boxes:** after lessons 4 and 8 the first time. The child opens one of three, and none is empty or shows what the others held. An unopened box waits on the map.
- **Missions:** 3 a day, each asked for by a friend. Two lessons in a row must always be able to finish all three; a test checks this against the real course.
- **My paper world** (`app/my-world.tsx`): stars buy patterned papers (50) and scenery (150), which the child drags about. Tapping only tries a thing on; the gold button gets it. Things for sale are data in `apps/mobile/src/rewards/art.ts`.
- **Sticker album** (`app/album.tsx`, rules in `packages/engine/src/album.ts`): a page per topic with a place for every word. A lesson gives a sticker for each new word; practice turns one shiny, so repeats are never wasted. Tapping a sticker says its word. A last page holds special stickers for milestones (topics finished, words known, chain lengths, a shiny page). Only milestones the built course can reach are shown, and one that's earned is kept even if a word fades.
- Not built yet: outfits, gold folds, family missions, notes to grown-ups.

### The story
Scrunch, a grumpy ball of paper, flattened the paper land; the child's words fold it back up, and he turns out to be lonely, not bad. The whole arc is in the blueprint. **Built:** the opening, and both ends of the first four topics (9 scenes). Building a topic means adding its two scenes.
- **Kiko tells it** (`teller`), in a steadier storytelling voice (`story` in `voices.json`). Don't write lines that ask for a whisper: the voice acts them out and becomes hard to hear.
- Each scene is data in `content/story/*.json` (schema `Story`): up to 4 moving pictures, each with one line, sounds, characters standing in it, and a word for the chatterbox to finish the line. Pictures live in `content/art/story`. A piece's `h` movement folds it flat and pops it up.
- A scene's `word` must have been taught by then; the validator checks.
- `storiesBefore` puts the opening and a topic's first scene before its first lesson. `storyAfter` offers the last scene on the map, by the Next button, once the topic is finished. Each is told once per language (`told`), and a button with Scrunch on the map plays it again. Grown-ups can watch any scene (`app/parent/stories.tsx`).
- **Never frightening, never the child's fault, and nothing is taken from them.** Nobody is hurt or left sad. The story moves on with lessons, never with the paper chain, so a missed day costs nothing.

### Launch templates (3–5)
`listenTap`, `whoSaidIt`, `dragMatch`, `sayIt`, `popBubbles`, `singAlong`, `storyMoment`.
**Built:** `meet`, `listenTap`, `dragMatch`, `sayIt`, `paperPairs`, `hideAndSeek`, `whoSaidIt`, `whatsMissing`, `shadowMatch`. The blueprint lists the rest.

---

## 6. Characters (`packages/characters`)

The cast is final: five **folded-paper** animal narrators, faceted like origami. The master art lives in `design/characters/`. **Read `design/characters/README.md` before writing any character code**, and open `preview.html` to see the target look and animation.

| ID | Name | Animal | Role | Used for |
| --- | --- | --- | --- | --- |
| `guide` | Nilo | otter | The Guide | Every instruction, pointing at choices |
| `cheerleader` | Zuzu | rabbit | The Cheerleader | Right answers, rewards, end of lesson |
| `silly` | Kiko | frog | The Silly friend | Wrong answers (oops and retry), songs, telling the story |
| `calm` | Mina | turtle | The Calm friend | Bedtime mode, and stepping in for Kiko |
| `explorer` | Tamu | monkey | The Explorer | World map, introducing each new unit and its words |

`CharacterId` maps to the art's `kind` as follows: guide→otter, cheerleader→rabbit, silly→frog, calm→turtle, explorer→monkey. Keep the mapping in one place.

### Who says what

All five characters are animals, so an otter must never appear to call itself a cat.
- **Characters speak the child's language** (instructions and praise). **The chatterbox**, a folded-paper fortune teller (`Chatterbox`), says every word in the new language. It is not an animal and not a sixth character.
- **A new word is met in the child's own language first:** "Look! A cat!", "In Spanish, we say…", then the chatterbox says "gato" twice. `linesFor` builds these lines from the concepts and packs.
- **Who says that introduction is the owner's decision, one language at a time.** Never choose it for them. For each new language, send a sample of both: Nilo introducing the word, and the chatterbox introducing it in the voice that says the word. Then set `introducedBy` in the pack to what they chose. Decided: the chatterbox for Spanish (Carola), French (Clémence), Arabic (Lushe) and Turkish (Ece).
- `castFor` swaps a character out when their own animal is on the screen as a word (Zuzu for "rabbit", Kiko for "frog").
- Only a character's own animal may ever be recorded in their voice.

### Recordings

Voices and effects are AI-generated with ElevenLabs and bundled in the app. Nothing is generated while a child plays, and only our own scripts are ever sent.
- `content/voices.json` holds the cast. `apps/mobile/src/lib/lines.ts` builds every line each character says.
- After adding words or lines: `pnpm make-voices` (records only what's missing), then `pnpm build-packs`. `pnpm make-voices es/animal.cat` records one again.
- One voice at a time: a new clip cuts off the last. Effects play underneath and are quieter. A line with no recording falls back to the device's voice.
- In a browser, all clips share a few players that the first tap unlocks (`clips.web.ts`). iPhones silence any player a tap hasn't started, so never make a new one per clip.
- An animal's own sound (`sfx`) plays only when the child first meets it, so it never gives an answer away.
- Every word stays `draft` until a native speaker has listened to it.

### Moods

There are five moods, shared by every character: `wave` (hello and instructions), `listening` (the child should tap or speak), `thinking` (waiting for an answer), `celebrating`, and `oops` (gentle retry).

### Controller (screens and engine talk only to this)

```ts
type Mood = 'wave' | 'listening' | 'thinking' | 'celebrating' | 'oops';

interface CharacterController {
  appear(delaySec?: number): Promise<void>     // the signature unfold, see below
  disappear(): Promise<void>                   // fold away (reverse, about 0.6× duration)
  setMood(m: Mood): void                       // cross-fade the mood layers, 150 ms
  talk(audioRef: string, visemes?: VisemeTrack): Promise<void>
  celebrate(): Promise<void>                   // setMood('celebrating') plus a small hop
  oops(): Promise<void>                        // setMood('oops') plus a small wobble
  tapReaction(): void                          // quick squash and stretch
}
```

### Rendering and the unfold animation

- Build one `PaperCharacter` component (`react-native-svg` + Reanimated) that renders any `kind` and `mood` from `characters.json`, exactly as described in the README. The data file is the only source of art.
- **Unfold on appear (required):** each shape scales open from its crease edge, in four stages: body, then head, then ears, arms, tail and hats, then the face. Timings, easing and fold directions are in `characters.json → unfold`. Match `preview.html`.
- When several characters appear together, stagger them by `unfold.castStaggerSec`.
- With reduced motion turned on, render the final frame with no animation.
- Performance: there are about 40 shapes per character. Use shared values per stage, not one animation per shape, if frame rate drops on low-end Android.
- **Talking:** until viseme timing files exist, alternate between the mood's mouth and the open mouth from the `wave` mood at about 8 Hz while audio plays. Visemes come later from Rhubarb Lip Sync, as one language-neutral set of mouth shapes.
- Rive is optional later. An animator may rebuild the cast in Rive behind the same `CharacterController`. Nothing outside `packages/characters` may change when that happens.

---

## 7. Language handling

- **UI language** (English at launch, i18n-ready via i18next) is separate from the **target language**.
- **Direction:** take it from the *target* pack. Render Arabic content right-to-left inside an otherwise left-to-right app. Do not flip the whole app with `I18nManager`.
- **Turkish:** always use locale-aware casing (`toLocaleUpperCase("tr")`). Never use bare `toUpperCase()`. Add a lint rule or test for this.
- **Arabic:** use a proper Arabic font (for example Noto Naskh Arabic, or a rounded Arabic face) and show harakat (vowel marks) for beginners.
- **Fonts:** one rounded, child-friendly Latin face with full Turkish glyph coverage, plus the matching Arabic face.

---

## 8. Privacy and child safety (build these constraints in now)

- There are no child accounts. Later, a parent account owns child *profiles*, each with a nickname, avatar and age band only.
- **Moving players** (`app/parent/move.tsx`, rules in `apps/mobile/src/lib/movePlayers.ts`): until there are accounts, a grown-up copies every player as one code and pastes it on another device. The app sends nothing itself. Bringing players in never loses progress: the further one is kept, or both.
- Collect learning progress only: no location, contacts, advertising ID, photos or real names.
- "Say it!" audio never leaves the device. There is only ever one recording: it's played back once and deleted, also when the child leaves or the app was closed part-way (`recording.ts`).
- **Only a grown-up turns the microphone on** (`app/parent/microphone.tsx`, offered when a player is added, and by a button in `sayIt` while it's off). They try it there, so they know it works. A child is never shown the phone's permission prompt.
- No ads and no third-party analytics or crash SDKs that collect identifiers. If crash reporting is needed, propose a compliant option and ask first.
- **Parent gate:** settings, external links, purchases and deletion sit behind an adult-only check. Build the component in Phase 2.
- Target compliance: the UK Children's Code, UK GDPR, COPPA, Apple Kids Category, and Google Play Families.

---

## 9. UX rules for 3–5

- At most 3 choices per screen, and one action. Paper pairs is the one exception: 4 cards.
- Touch targets of at least 64pt. Tolerate imprecise taps.
- Every prompt has a large replay-audio button.
- **Listening is never an answer.** Where a sound is one of the choices, tapping it plays it again, as often as the child likes, and answering is a separate step (in `whoSaidIt`, the tick under each chatterbox).
- **Saying a word** (`sayIt`): the child taps the microphone and paper strips dance to their voice. After a pause (or a second tap) the chatterbox says the word, then the child hears themselves, then praise. If nobody spoke, they're invited again and may move on. Without a microphone they say it aloud and tap a tick; the app never pretends to listen. The rules for "did they speak?" are in `packages/engine/src/voice.ts`.
- **Show what changed and where to tap.** In `whatsMissing` the picture folds up in front of the child (`FoldingCard`), its full-size gap stays, and once a word is picked the gap glows with a hand on it. Replaying the instruction shows the fold again.
- **A right answer always sounds good.** The `right` chime plays first, then the praise, so neither hides the other. Each correct match along the way gets a small `match` ding.
- A wrong answer means the `silly` character (Kiko) does `oops()`, the correct item wiggles, and the child tries again.
- A session is 5–6 exercises, then a game, then its stickers go into the album, then everyone celebrates what the child can now say (never a goodbye: the lesson ends on a high), then today's stars and paper chain, then a gift box if there is one, then the child makes the crease on the map (that is the world update).
- Every character that comes on screen uses `appear()`, so the unfold is the app's signature moment. The `explorer` (Tamu) unfolds on the world map to introduce a new unit.
- **Moving on is the child's choice.** `NextBar`, the same big green button, sits at the foot of every screen that can be left: new words, answered activities, sticker, celebration, crease and map. Green (`colors.go`) button means "next" and nothing else. Screens never move on by themselves. (Pictures within one story scene do, like a film; it then waits.)
- Leaving a lesson takes a hold-to-exit gesture, so accidental taps don't end it.
- No streak loss is ever shown to a child.
- **Words on screen** (`captions`, on by default, switched in the grown-ups' area) write out what is said, so an adult can help. Nothing may depend on the child reading. A word's meaning is held back while it would give the answer away.
- **No emoji or icon glyphs.** Every picture is our own folded-paper art: polygons in `content/art`, or `packages/ui/src/icons.tsx`.
- **Words are shown by moving pictures.** Each concept's art is a scene (`content/art/*.json`, schema in `packages/content-schema/src/scene.ts`): paper pieces with looping movements, drawn by `LivingArt`. A scene is data, so a new word needs no code. It must tell the word's story (goodbye is a friend walking away, not a wave), look different from others in its topic, look like itself all the way through (it may be one of the choices), and name its clearest moment (`still`), used for reduced motion, shadows and small pictures.
- **Every screen fits a short phone.** Lesson content sits in `Fit`, which shrinks it rather than letting it overlap. Check at 389 × 688 and 360 × 592.
- **The map is one sheet of paper** (`apps/mobile/src/map`): dashed and pale ahead of the child, creased, shaded and coloured behind. Origami lines are straight, so the path never curves.

---

## 10. Work plan: what to build now

### Phase 0: Foundations
- [ ] Monorepo scaffold (pnpm + Turborepo), TypeScript strict, ESLint and Prettier, CI running lint, tests and content validation.
- [ ] `content-schema`: Zod schemas for everything in section 4, inferred types, and a validator CLI.
- [ ] Seed content: unit **Animals**, with 8 concepts (cat, dog, fish, bird, rabbit, cow, duck, horse) and lexemes in es, fr, ar (MSA, with transliteration) and tr.
  - Mark all lexemes `draft`. Native speakers will review them later.
  - Placeholder TTS audio is fine in dev; label it as placeholder.
- [ ] Add the 10 launch units as stubs: hello & goodbye, family, animals, food & fruit, body, toys, clothes, numbers 1–10, colours, feelings. (Level 1 of the first four is built.)

### Phase 2 (start once Phase 0 is green): Playable prototype
- [ ] `engine`: session runner, the `listenTap`, `dragMatch` and `sayIt` templates, and spaced repetition. All unit-tested.
- [ ] `characters`: the controller, the `PaperCharacter` renderer for all five characters and five moods, and the unfold, fold-away and mood cross-fade. Add a dev-only "cast gallery" screen that mirrors `preview.html`.
- [ ] `ui`: design tokens taken from the folded-paper palette: warm paper background `#F4F1EA`, ink `#2B1D16`, teal accent `#2BA59B`, gold `#F2C14E`, and flat "paper card" surfaces with a hard offset shadow. Big buttons and a replay-audio button.
- [ ] Mobile app screens:
  - child profile picker (local only)
  - language picker
  - world map with one unit
  - lesson player
  - reward screen
  - parent gate stub
- [ ] Offline: bundle the Animals pack in the app; download logic can come later.
- [ ] Runs on a real phone through Expo Go or a dev build.

### Acceptance criteria for the prototype
- A child can complete the Animals lesson in **any of the 4 languages** by switching only the language pack, with zero code changes.
- Arabic content renders right-to-left correctly inside the left-to-right UI.
- Wrong answers never end the lesson.
- `pnpm validate-content` catches a deliberately broken lexeme (cover this with a test).
- `packages/engine` test coverage is at least 90%.

### Not now
- The Supabase backend and parent accounts (Phase 4).
- Avatars, skins and the avatar designer (5–8 update).
- The content studio web app.
- Payments.

---

## 11. Working conventions

- Small, focused commits with conventional commit messages.
- Before a big structural change, write a short plan and ask.
- Use placeholders freely, but name them so they're easy to find (`placeholder_` prefix, `// PLACEHOLDER:` comments).
- Open decisions are listed below. Use the defaults and flag anything that depends on them.

### Open decisions (defaults in brackets)
- Arabic variety [MSA with harakat]
- Spanish variety [Spain, es-ES]
- App name [working name `kids-lang`]
- Brand mood [**decided:** folded paper, origami facets on warm paper]
- Characters [**decided:** Nilo, Zuzu, Kiko, Mina and Tamu; names are working names, so keep them in one constants file]
