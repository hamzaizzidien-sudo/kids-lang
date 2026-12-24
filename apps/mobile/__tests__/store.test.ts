import { act } from "@testing-library/react-native";
import { learningFor, parentGate, useApp } from "../src/lib/store";

describe("local profiles", () => {
  beforeEach(() => act(() => useApp.setState({ profiles: [], activeId: undefined })));

  it("keeps progress per target language", () => {
    const { addProfile, selectProfile, setLanguage, finishLesson } = useApp.getState();
    act(() => {
      const id = addProfile("  Bee  ", "silly");
      selectProfile(id);
      setLanguage("tr");
      finishLesson({
        lessonId: "animals-1-1",
        progress: { "animal.cat": { step: 1, dueDay: 2, activities: ["listenTap"] } },
        sticker: "animal.cat",
        opener: "listenTap",
      });
      finishLesson({ progress: {}, opener: "shadowMatch" });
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
      s.finishLesson({ lessonId: "animals-1-1", progress: {} });
      s.resetProgress(id);
    });
    expect(useApp.getState().profiles[0]!.learning).toEqual({});
    act(() => s.removeProfile(useApp.getState().profiles[0]!.id));
    expect(useApp.getState()).toMatchObject({ profiles: [], activeId: undefined });
  });

  it("opens the parent gate only for a while", () => {
    expect(parentGate.isOpen()).toBe(false);
    parentGate.open();
    expect(parentGate.isOpen()).toBe(true);
  });
});
