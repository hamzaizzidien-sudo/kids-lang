import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import StoryScreen from "../src/app/story";
import { COURSE, lessons, paperScenes, stories, units } from "../src/content";
import { learningFor, useApp } from "../src/lib/store";

jest.mock("expo-router", () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: jest.fn(),
  Redirect: () => null,
}));

const told = () => learningFor(useApp.getState().profiles[0], "tr").told;
const next = () => act(() => fireEvent.press(screen.getByTestId("story-next")));

beforeEach(() => {
  jest.clearAllMocks();
  useApp.setState({ profiles: [], activeId: undefined });
  const id = useApp.getState().addProfile("Bean", "silly");
  useApp.getState().selectProfile(id);
  useApp.getState().setLanguage("tr");
});

describe("the story", () => {
  it("has an opening, and both ends of every topic that's built", () => {
    const built = units.filter((u) => u.lessons.length).flatMap((u) => [u.id, u.id]);
    expect(stories.map((s) => s.unitId)).toEqual([undefined, ...built]);
    expect(stories.map((s) => s.when)).toEqual([
      "opening",
      ...built.map((_, i) => (i % 2 ? "end" : "start")),
    ]);
    for (const { pages } of stories) {
      for (const { art } of pages) expect(paperScenes[art]).toBeDefined();
    }
  });

  it("goes from the opening to the first lesson, and remembers what was told", async () => {
    const ids = ["opening", "hello-goodbye-start"];
    jest.mocked(useLocalSearchParams).mockReturnValue({ ids: ids.join(), lesson: COURSE[0]! });
    await render(<StoryScreen />);
    for (const page of stories[0]!.pages) {
      expect(screen.getByText(page.line["en-GB"]!)).toBeTruthy();
      await next();
    }
    expect(told()).toEqual(["opening"]);
    for (let i = 0; i < stories[1]!.pages.length; i++) await next();
    expect(told()).toEqual(ids);
    expect(router.replace).toHaveBeenCalledWith({
      pathname: "/lesson/[lessonId]",
      params: { lessonId: COURSE[0] },
    });
  });

  it("finishes a line with a word the child has learned", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ ids: "hello-goodbye-end" });
    await render(<StoryScreen />);
    expect(screen.queryByTestId("story-word")).toBeNull();
    await next();
    expect(screen.getByTestId("story-word")).toBeTruthy();
    expect(screen.getByText("merhaba")).toBeTruthy();
    await next();
    await next();
    expect(router.back).toHaveBeenCalled();
  });

  it("remembers nothing when a grown-up is only looking", async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ ids: "animals-end", look: "1" });
    await render(<StoryScreen />);
    for (let i = 0; i < 3; i++) await next();
    expect(router.back).toHaveBeenCalled();
    expect(told()).toBeUndefined();
  });

  it("is still remembered after the next lesson", () => {
    useApp.getState().tellStory("opening");
    useApp.getState().tellStory("opening");
    const lesson = lessons.get(COURSE[0]!)!;
    useApp.getState().finishLesson({
      lessonId: lesson.id,
      progress: {},
      stickers: [],
      bigFold: false,
      firstTimeAt: 1,
      exercises: [],
    } as unknown as Parameters<ReturnType<typeof useApp.getState>["finishLesson"]>[0]);
    expect(told()).toEqual(["opening"]);
  });
});
