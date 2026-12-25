import { NEW_REWARDS } from "@kids-lang/engine";
import { act } from "@testing-library/react-native";
import { type ChildProfile, learningFor, parentGate, useApp } from "../src/lib/store";

const played = { bigFold: false, exercises: [], stickers: [] };

describe("local profiles", () => {
  beforeEach(() => act(() => useApp.setState({ profiles: [], activeId: undefined })));

  it("keeps progress per target language", () => {
    const { addProfile, selectProfile, setLanguage, finishLesson } = useApp.getState();
    act(() => {
      const id = addProfile("  Bee  ", "silly");
      selectProfile(id);
      setLanguage("tr");
      finishLesson({
        ...played,
        lessonId: "animals-1-1",
        progress: { "animal.cat": { step: 1, dueDay: 2, activities: ["listenTap"] } },
        stickers: ["animal.cat"],
        opener: "listenTap",
      });
      finishLesson({ ...played, progress: {}, opener: "shadowMatch" });
      setLanguage("fr");
    });
    const p = useApp.getState().profiles[0]!;
    expect(p).toMatchObject({ nickname: "Bee", avatar: "silly", ageBand: "3-5", lang: "fr" });
    expect(learningFor(p, "tr")).toMatchObject({
      completedLessons: ["animals-1-1"],
      stickers: ["animal.cat"],
      lastOpener: "shadowMatch",
    });
    expect(learningFor(p, "fr").completedLessons).toEqual([]);
  });

  it("resets and removes profiles", () => {
    const s = useApp.getState();
    act(() => {
      const id = s.addProfile("Kit", "calm");
      s.selectProfile(id);
      s.setLanguage("es");
      s.finishLesson({ ...played, lessonId: "animals-1-1", progress: {} });
      s.resetProgress(id);
    });
    expect(useApp.getState().profiles[0]!.learning).toEqual({});
    act(() => s.removeProfile(useApp.getState().profiles[0]!.id));
    expect(useApp.getState()).toMatchObject({ profiles: [], activeId: undefined });
  });

  it("keeps players and their learning when rewards arrive", () => {
    const { migrate } = useApp.persist.getOptions();
    const learning = {
      es: { progress: {}, completedLessons: ["animals-1-1"], stickers: ["animal.cat"] },
    };
    const rewards = NEW_REWARDS;
    const world = { places: {} };
    const old = { profiles: [{ id: "p", nickname: "Bee", learning, rewards, world }] };
    expect(migrate!(old, 2)).toMatchObject({
      profiles: [{ nickname: "Bee", rewards: { stars: 0 }, world: { places: {} } }],
    });
    // Every word already taught gets its sticker, once.
    const { profiles } = migrate!(old, 3) as { profiles: ChildProfile[] };
    expect(profiles[0]!.learning.es!.stickers).toEqual(["animal.cat", "animal.fish"]);
    expect(migrate!(old, 1)).toMatchObject({ profiles: [{ learning: {} }] });
  });

  it("opens the parent gate only for a while", () => {
    expect(parentGate.isOpen()).toBe(false);
    parentGate.open();
    expect(parentGate.isOpen()).toBe(true);
  });
});
