import { resolve } from "node:path";
import {
  Exercise,
  type AgeBandProfile,
  type ExerciseTemplate,
  type LanguagePack,
  type Lesson,
} from "@kids-lang/content-schema";
import { loadContent } from "@kids-lang/content-schema/node";
import { describe, expect, it } from "vitest";
import {
  EngineError,
  GAP_DAYS,
  KNOWN_STEP,
  MIXABLE,
  answer,
  castFor,
  createRng,
  createSession,
  dayOf,
  dueWords,
  isKnown,
  recordAnswer,
  recordMeeting,
  shuffle,
  type Choice,
  type ExerciseView,
  type Progress,
  type Session,
} from "../src";

const { bundle } = loadContent(resolve(import.meta.dirname, "../../../content"));
const profile = bundle.profiles.find((p) => p.id === "3-5")!;
const lessons = bundle.units
  .find((u) => u.id === "animals")!
  .lessons.map((ref) => bundle.lessons.find((l) => l.id === ref.id)!);
const [first, second, practice] = lessons as [Lesson, Lesson, Lesson];
const bigFold = lessons.at(-1)!;
const hello = bundle.lessons.find((l) => l.id === "hello-1-1")!;
const sayings = new Set(bundle.concepts.filter((c) => c.kind === "saying").map((c) => c.id));
const metBefore = (lesson: Lesson) =>
  lessons.slice(0, lessons.indexOf(lesson)).flatMap((l) => l.teaches);
const pack = (lang: string) => bundle.packs.find((p) => p.lang === lang)!;
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 9, 1, 12);
const SEEDS = Array.from({ length: 60 }, (_, i) => i);

const play = (lesson: Lesson, seed = 1, progress: Progress = {}, now = NOW, lang = "es") =>
  createSession(profile, lesson, pack(lang), progress, {
    seed,
    now,
    sayings,
    met: metBefore(lesson),
  });

/** A one-exercise lesson, to test an activity on its own. */
function only(template: ExerciseTemplate, extra: object = {}): Session {
  const ex = Exercise.parse({
    id: "x",
    template,
    targets: ["animal.cat"],
    distractors: ["animal.dog", "animal.fish"],
    ...extra,
  });
  return createSession(
    profile,
    { ...first, exercises: [ex] },
    pack("tr"),
    {},
    { seed: 3, now: NOW },
  );
}

function viewOf<T extends ExerciseTemplate>(s: Session, template: T) {
  const view = s.current!.view;
  if (view.template !== template) throw new Error(`expected ${template}, got ${view.template}`);
  return view as Extract<ExerciseView, { template: T }>;
}

function rightChoice(session: Session): Choice {
  const { view, matched } = session.current!;
  switch (view.template) {
    case "meet":
      return { type: "next" };
    case "listenTap":
    case "shadowMatch":
    case "hideAndSeek":
      return { type: "tap", conceptId: view.answer };
    case "whoSaidIt":
      return { type: "box", box: view.answer };
    case "whatsMissing":
      return { type: "drop", word: view.answer, picture: view.answer };
    case "dragMatch": {
      const word = view.words.find((w) => !matched.includes(w.conceptId))!.conceptId;
      return { type: "drop", word, picture: word };
    }
    case "paperPairs": {
      const id = view.cards.find((c) => !matched.includes(c.word.conceptId))!.word.conceptId;
      return { type: "pair", keys: [`sound-${id}`, `picture-${id}`] };
    }
    case "sayIt":
      return { type: "say" };
  }
}

function playPerfect(session: Session, now = NOW): Session {
  while (!session.complete) session = answer(session, rightChoice(session), now).next;
  return session;
}

describe("rng", () => {
  it("is deterministic per seed and shuffles without losing items", () => {
    const [r1, r2] = [createRng(7), createRng(7)];
    expect([r1(), r1(), r1()]).toEqual([r2(), r2(), r2()]);
    expect(createRng(8)()).not.toBe(createRng(7)());
    const a = shuffle([1, 2, 3, 4, 5], createRng(1));
    expect(a).toEqual(shuffle([1, 2, 3, 4, 5], createRng(1)));
    expect([...a].sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("revision schedule", () => {
  const CAT = "animal.cat";
  const right = (p: Progress, day: number, template: ExerciseTemplate = "listenTap") =>
    recordAnswer(p, CAT, template, true, NOW + day * DAY);
  const known = () => right(right(right({}, 0), 1, "shadowMatch"), 4);

  it("calls a word known after 3 different days in 2 different activities", () => {
    let p = right({}, 0);
    expect(p[CAT]).toMatchObject({ step: 1, dueDay: dayOf(NOW) + 1 });
    p = right(p, 1);
    expect(isKnown(p, CAT)).toBe(false);
    p = right(p, 4, "dragMatch");
    expect(p[CAT]).toMatchObject({ step: KNOWN_STEP, dueDay: dayOf(NOW) + 4 + 7 });
    expect(isKnown(p, CAT)).toBe(true);
  });

  it("does not count two right answers on the same day twice", () => {
    expect(right(right({}, 0), 0, "dragMatch")[CAT]!.step).toBe(1);
  });

  it("needs a second kind of activity before a word is known", () => {
    const same = right(right(right({}, 0), 1), 4);
    expect(isKnown(same, CAT)).toBe(false);
    expect(same[CAT]!.dueDay).toBe(dayOf(NOW) + 5);
    expect(isKnown(right(same, 5, "whoSaidIt"), CAT)).toBe(true);
  });

  it("stretches the gaps, and only for words recalled when due", () => {
    expect(right(known(), 6)[CAT]!.step).toBe(KNOWN_STEP);
    let p = known();
    let day = 4;
    for (let step = KNOWN_STEP; step < GAP_DAYS.length + 2; step++) {
      const gap = p[CAT]!.dueDay - dayOf(NOW) - day;
      expect(gap).toBe(GAP_DAYS[Math.min(step, GAP_DAYS.length - 1)]);
      day += gap;
      p = right(p, day);
    }
    expect(p[CAT]!.step).toBe(GAP_DAYS.length - 1);
  });

  it("moves a missed word back two steps and brings it back tomorrow", () => {
    let p = recordAnswer(known(), CAT, "listenTap", false, NOW + 11 * DAY);
    expect(p[CAT]).toMatchObject({ step: 1, dueDay: dayOf(NOW) + 12 });
    expect(isKnown(p, CAT)).toBe(false);
    p = right(p, 11);
    expect(p[CAT]!.step).toBe(1);
    expect(recordAnswer({}, CAT, "listenTap", false, NOW)[CAT]!.step).toBe(0);
  });

  it("treats speaking and pairs as practice, not proof", () => {
    const p = recordAnswer({}, CAT, "sayIt", true, NOW);
    expect(p[CAT]).toEqual({ step: 0, dueDay: dayOf(NOW), activities: [] });
    expect(recordMeeting(p, CAT, NOW + DAY)).toBe(p);
  });

  it("lists due words, most overdue first", () => {
    const at = (dueDay: number) => ({ step: 1, dueDay: dayOf(NOW) + dueDay, activities: [] });
    const p: Progress = { a: at(1), b: at(0), c: at(-5), d: at(0) };
    expect(dueWords(p, NOW)).toEqual(["c", "b", "d"]);
  });
});

describe("lesson mixer", () => {
  const activities = (s: Session) => s.exercises.filter((e) => e.template !== "meet");

  it("introduces new words, then plays 5 different activities including speaking", () => {
    for (const lesson of lessons) {
      for (const seed of SEEDS) {
        const s = play(lesson, seed);
        const played = activities(s).map((e) => e.template);
        expect(played).toHaveLength(5);
        expect(new Set(played).size).toBe(5);
        expect(played).toContain("sayIt");
        expect(played[0]).not.toBe("sayIt");
        expect(s.exercises.length - played.length).toBe(lesson.teaches.length);
      }
    }
  });

  it("uses every activity across a level, and never opens two lessons the same way", () => {
    for (const seed of SEEDS) {
      let lastOpener: ExerciseTemplate | undefined;
      for (const lesson of lessons) {
        const s = createSession(
          profile,
          lesson,
          pack("fr"),
          {},
          {
            seed: seed * 100 + lessons.indexOf(lesson),
            now: NOW,
            met: metBefore(lesson),
            lastOpener,
          },
        );
        expect(s.opener).toBeDefined();
        expect(s.opener).not.toBe(lastOpener);
        lastOpener = s.opener;
      }
    }
    const seen = new Set(SEEDS.flatMap((s) => activities(play(second, s)).map((e) => e.template)));
    expect(seen).toEqual(new Set(MIXABLE));
  });

  it("shows each new word in at least 3 activities", () => {
    for (const lesson of lessons.filter((l) => l.kind === "new")) {
      for (const seed of SEEDS) {
        const text = activities(play(lesson, seed)).map((e) => JSON.stringify(e));
        for (const word of lesson.teaches) {
          expect(text.filter((t) => t.includes(`"${word}"`)).length).toBeGreaterThanOrEqual(3);
        }
      }
    }
  });

  it("never offers more than 3 choices, or a word the child hasn't met", () => {
    for (const lesson of lessons) {
      const allowed = [...metBefore(lesson), ...lesson.teaches];
      for (const seed of SEEDS) {
        for (const e of activities(play(lesson, seed))) {
          const used = JSON.stringify(e).match(/animal\.[a-z]+(?=")/g) ?? [];
          for (const id of used) expect(allowed).toContain(id);
          if ("choices" in e) expect(e.choices.length).toBeLessThanOrEqual(3);
        }
      }
    }
  });

  it("gives revision 1 slot in a new lesson, 3 in practice and all 5 in a Big Fold", () => {
    const count = (l: Lesson, p: Progress = {}) =>
      play(l, 5, p).exercises.filter((e) => e.review).length;
    expect(count(first)).toBe(0);
    expect(count(second)).toBe(1);
    expect(count(practice)).toBe(3);
    expect(count(bigFold)).toBe(5);
    const overdue = Object.fromEntries(
      metBefore(bigFold)
        .slice(0, 6)
        .map((id) => [id, { step: 1, dueDay: 0, activities: [] }]),
    );
    expect(count(lessons[6]!, overdue)).toBe(2);
  });

  it("picks overdue words most often, but at random and in random places", () => {
    const today = dayOf(NOW);
    const progress: Progress = {
      "animal.cat": { step: 1, dueDay: today - 20, activities: [] },
      "animal.dog": { step: 1, dueDay: today, activities: [] },
      "animal.fish": { step: 4, dueDay: today + 9, activities: [] },
    };
    const picks = SEEDS.map((seed) => {
      const s = play(lessons[4]!, seed, progress);
      const at = s.exercises.findIndex((e) => e.review);
      return { at, text: JSON.stringify(s.exercises[at]) };
    });
    expect(new Set(picks.map((p) => p.at)).size).toBeGreaterThan(2);
    expect(Math.min(...picks.map((p) => p.at))).toBeGreaterThan(2);
    const cat = picks.filter((p) => p.text.includes('"animal.cat"')).length;
    expect(cat).toBeGreaterThan(SEEDS.length / 2);
  });

  it("never asks a child to look for something people say", () => {
    const learned: Progress = Object.fromEntries(
      [...sayings].map((id) => [id, { step: 1, dueDay: 0, activities: [] }]),
    );
    for (const seed of SEEDS) {
      const all = [...play(hello, seed).exercises, ...play(second, seed, learned).exercises];
      for (const e of all) {
        if (e.template !== "hideAndSeek" && e.template !== "shadowMatch") continue;
        for (const id of e.choices) expect(sayings.has(id)).toBe(false);
      }
    }
    expect(play(hello).exercises).toHaveLength(7);
  });

  it("keeps an animal host away from questions about their own animal", () => {
    expect(castFor(["cheerleader", "guide"], ["animal.rabbit"])).toBe("guide");
    expect(castFor(["cheerleader", "guide"], ["animal.cat"])).toBe("cheerleader");
    expect(castFor(["silly"], ["animal.frog"])).toBe("silly");
    const rabbits = lessons.find((l) => l.teaches.includes("animal.rabbit"))!;
    for (const seed of SEEDS) {
      for (const e of play(rabbits, seed).exercises) {
        if (e.template !== "sayIt") continue;
        expect(e.host).toBe(e.prompt.conceptId === "animal.rabbit" ? "guide" : "cheerleader");
      }
    }
  });

  it("puts a sound-alike beside a word only when there is nothing else", () => {
    // "gato" and "pato" in Spanish.
    for (const seed of SEEDS) {
      for (const e of play(bigFold, seed).exercises) {
        if (!("choices" in e)) continue;
        expect(e.choices.includes("animal.cat") && e.choices.includes("animal.duck")).toBe(false);
      }
    }
  });

  it("explains itself when it can't build a lesson", () => {
    const mute: LanguagePack = structuredClone(pack("fr"));
    delete mute.lexemes["animal.cat"]!.audio.chatterbox;
    expect(() => createSession(profile, first, mute)).toThrow(/no word or audio for "animal.cat"/);
    expect(() => createSession(profile, practice, pack("fr"))).toThrow(/at least 2 words/);
    const none: AgeBandProfile = { ...profile, allowedTemplates: ["meet"] };
    expect(() => createSession(none, first, pack("fr"))).toThrow(/No activities allowed/);
    const quiet: AgeBandProfile = { ...profile, allowedTemplates: ["meet", "listenTap"] };
    expect(createSession(quiet, first, pack("fr")).exercises).toHaveLength(3);
    const talk: AgeBandProfile = { ...profile, allowedTemplates: ["sayIt", "meet"] };
    expect(createSession(talk, first, pack("fr")).opener).toBe("sayIt");
  });
});

describe("session", () => {
  it("is deterministic for the same seed", () => {
    expect(play(second, 42)).toEqual(play(second, 42));
    expect(play(second, 42)).not.toEqual(play(second, 43));
  });

  it.each(["es", "fr", "ar", "tr"])(
    "completes all of Level 1 in %s, swapping only the pack",
    (lang) => {
      let progress: Progress = {};
      for (const lesson of lessons) {
        const last = playPerfect(play(lesson, 9, progress, NOW, lang));
        expect(last.complete).toBe(true);
        expect(last.current).toBeUndefined();
        progress = last.progress;
      }
      expect(Object.keys(progress)).toHaveLength(10);
    },
  );

  it("a child who plays daily comes to know the whole level", () => {
    let progress: Progress = {};
    const days = 30;
    for (let day = 0; day < days; day++) {
      const now = NOW + day * DAY;
      const lesson = lessons[Math.min(day, lessons.length - 1)]!;
      progress = playPerfect(play(lesson, day, progress, now), now).progress;
    }
    expect(bigFold.teaches.concat(metBefore(bigFold)).every((id) => isKnown(progress, id))).toBe(
      true,
    );
  });

  it("takes text direction from the target pack", () => {
    expect(play(first, 1, {}, NOW, "ar").current!.view.direction).toBe("rtl");
    expect(play(first, 1, {}, NOW, "tr").current!.view.direction).toBe("ltr");
  });

  it("hides text for 3-5 and shows it (with transliteration) when the band allows", () => {
    const hidden = viewOf(play(first, 1, {}, NOW, "ar"), "meet");
    expect(hidden.prompt.text).toBeUndefined();
    const band = { ...profile, showText: true };
    const shown = viewOf(createSession(band, first, pack("ar")), "meet");
    expect(shown.prompt).toMatchObject({ text: "قِطَّة", transliteration: "qitta" });
  });

  it("gives a sticker and a world update from the profile's rewards", () => {
    const s = play(first);
    expect(s.reward.stickers).toEqual(first.teaches);
    expect(s.reward.world).toBe(true);
    expect(createSession({ ...profile, rewards: [] }, first, pack("es")).reward).toEqual({
      stickers: [],
      world: false,
    });
  });

  it("runs hand-written exercises as they are, skipping any not built yet", () => {
    const exercises = [
      Exercise.parse({ id: "a", template: "singAlong", targets: ["animal.cat"] }),
      Exercise.parse({ id: "b", template: "sayIt", targets: ["animal.cat"] }),
    ];
    const s = createSession(profile, { ...first, exercises }, pack("es"));
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(["b"]);
    const unbuilt = { ...first, exercises: exercises.slice(0, 1) };
    expect(() => createSession(profile, unbuilt, pack("es"))).toThrow(/no runnable exercises/);
  });

  it("throws a clear error when a pack lacks a lexeme or audio", () => {
    const ex = [Exercise.parse({ id: "b", template: "sayIt", targets: ["animal.cat"] })];
    const broken: LanguagePack = structuredClone(pack("fr"));
    delete broken.lexemes["animal.cat"]!.audio.chatterbox;
    const lesson = { ...first, exercises: ex };
    expect(() => createSession(profile, lesson, broken)).toThrow(/no audio for the chatterbox/);
    delete broken.lexemes["animal.cat"];
    expect(() => createSession(profile, lesson, broken)).toThrow(/No "fr" lexeme for "animal.cat"/);
  });
});

describe("answers", () => {
  const CAT = "animal.cat";

  it.each(["listenTap", "shadowMatch", "hideAndSeek"] as const)(
    "%s: a wrong tap repeats with the answer highlighted, and never ends the lesson",
    (template) => {
      let s = only(template);
      const wrong = viewOf(s, template).choices.find((c) => c !== CAT)!;
      for (let i = 0; i < 10; i++) {
        const r = answer(s, { type: "tap", conceptId: wrong }, NOW);
        expect(r).toMatchObject({ correct: false, feedback: "oops-retry" });
        s = r.next;
      }
      expect(s.complete).toBe(false);
      expect(s.current).toMatchObject({ highlight: CAT, mistakes: 10 });
      const r = answer(s, { type: "tap", conceptId: CAT }, NOW);
      expect(r).toMatchObject({ correct: true, feedback: "celebrate" });
      expect(r.next.complete).toBe(true);
      // The first try was a miss, so getting there in the end is not proof.
      expect(r.next.progress[CAT]!.step).toBe(0);
    },
  );

  it("meet: carries on and notes the word as met", () => {
    const r = answer(only("meet"), { type: "next" }, NOW);
    expect(r.feedback).toBe("carry-on");
    expect(r.next.progress[CAT]).toMatchObject({ step: 0 });
  });

  it("whoSaidIt: two chatterboxes say different words, and one is right", () => {
    const s = only("whoSaidIt");
    const view = viewOf(s, "whoSaidIt");
    expect(view.sayings.map((x) => x.box)).toEqual(["left", "right"]);
    expect(view.sayings.find((x) => x.box === view.answer)!.word.conceptId).toBe(CAT);
    const other = view.answer === "left" ? "right" : "left";
    const miss = answer(s, { type: "box", box: other }, NOW);
    expect(miss).toMatchObject({ feedback: "oops-retry", next: { current: { highlight: CAT } } });
    const hit = answer(s, { type: "box", box: view.answer }, NOW);
    expect(hit.next.progress[CAT]!.step).toBe(1);
    expect(() => only("whoSaidIt", { distractors: [] })).toThrow(/second word/);
  });

  it("whatsMissing: only the missing word fits the gap", () => {
    const s = only("whatsMissing");
    const view = viewOf(s, "whatsMissing");
    expect(view.words.map((w) => w.conceptId).sort()).toEqual([...view.pictures].sort());
    const drop = (word: string) => answer(s, { type: "drop", word, picture: CAT }, NOW);
    expect(drop("animal.dog").feedback).toBe("oops-retry");
    expect(drop(CAT).next.complete).toBe(true);
  });

  it("paperPairs: a wrong pair just turns back, a right one stays", () => {
    const s = only("paperPairs", { targets: [CAT, "animal.dog"] });
    expect(viewOf(s, "paperPairs").cards).toHaveLength(4);
    const pair = (from: Session, a: string, b: string) =>
      answer(from, { type: "pair", keys: [a, b] }, NOW);
    const miss = pair(s, `sound-${CAT}`, "picture-animal.dog");
    expect(miss).toMatchObject({ correct: false, feedback: "carry-on" });
    expect(miss.next).toBe(s);
    const hit = pair(s, `sound-${CAT}`, `picture-${CAT}`);
    expect(hit.next.current!.matched).toEqual([CAT]);
    expect(() => pair(hit.next, `sound-${CAT}`, "sound-animal.dog")).toThrow(/already paired/);
    expect(() => pair(s, "nope", `sound-${CAT}`)).toThrow(/two different cards/);
    expect(pair(hit.next, "sound-animal.dog", "picture-animal.dog").next.complete).toBe(true);
  });

  it("dragMatch: matches one word at a time and retries a wrong drop", () => {
    const s = only("dragMatch", { targets: [CAT, "animal.dog", "animal.fish"], distractors: [] });
    const [a, b] = viewOf(s, "dragMatch").words.map((w) => w.conceptId) as [string, string];
    const drop = (from: Session, word: string, picture: string) =>
      answer(from, { type: "drop", word, picture }, NOW);
    const miss = drop(s, a, b);
    expect(miss).toMatchObject({ correct: false, feedback: "oops-retry" });
    expect(miss.next.current).toMatchObject({ highlight: a, matched: [] });
    const hit = drop(miss.next, a, a);
    expect(hit.next.current).toMatchObject({ matched: [a] });
    expect(hit.next.current!.highlight).toBeUndefined();
    expect(() => drop(hit.next, a, a)).toThrow(EngineError);
    expect(playPerfect(hit.next).complete).toBe(true);
  });

  it("sayIt: every attempt is rewarded, whatever was heard", () => {
    const r = answer(only("sayIt"), { type: "say", heard: "something else entirely" }, NOW);
    expect(r).toMatchObject({ correct: true, feedback: "celebrate" });
    expect(r.next.progress[CAT]!.step).toBe(0);
  });

  it("rejects a choice that does not fit, and answers after completion", () => {
    for (const template of ["meet", ...MIXABLE] as const) {
      const wrong: Choice = template === "sayIt" ? { type: "next" } : { type: "say" };
      expect(() => answer(only(template), wrong, NOW)).toThrow(/does not fit/);
    }
    expect(() => answer(playPerfect(play(first)), { type: "say" }, NOW)).toThrow(
      /already complete/,
    );
  });

  it("uses Date.now() by default", () => {
    const r = answer(only("listenTap"), { type: "tap", conceptId: CAT });
    expect(r.next.progress[CAT]!.dueDay).toBeGreaterThan(dayOf(NOW));
  });
});
