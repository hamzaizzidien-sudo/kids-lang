import { Exercise, type ExerciseTemplate } from "@kids-lang/content-schema";
import { createSession, type ExerciseState, type ExerciseView } from "@kids-lang/engine";
import { TargetText } from "@kids-lang/ui";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { getPack, getProfile, lessons } from "../src/content";
import { HideAndSeek, Meet, PaperPairs, WhatsMissing, WhoSaidIt } from "../src/lesson/activities";
import { DragMatch, ListenTap } from "../src/lesson/exercises";

/** One activity on its own, with cat as the answer. */
function show<T extends ExerciseTemplate>(template: T, extra: object = {}) {
  const exercise = Exercise.parse({
    id: "x",
    template,
    targets: ["animal.cat"],
    distractors: ["animal.dog", "animal.fish"],
    ...extra,
  });
  const lesson = { ...lessons.get("animals-1-1")!, exercises: [exercise] };
  const { current } = createSession(getProfile("3-5"), lesson, getPack("ar"), {}, { seed: 2 });
  return current as ExerciseState & { view: Extract<ExerciseView, { template: T }> };
}
const inRoot = (el: ReactElement) => render(<GestureHandlerRootView>{el}</GestureHandlerRootView>);
const common = { disabled: false, lang: "ar" };

describe("TargetText", () => {
  it("renders Arabic right-to-left inside the left-to-right app", async () => {
    await render(
      <TargetText direction="rtl" lang="ar">
        قِطَّة
      </TargetText>,
    );
    const style = screen.getByText("قِطَّة").props.style;
    expect(style).toMatchObject({ writingDirection: "rtl", fontFamily: "BalooBhaijaan2_700Bold" });
  });

  it("renders Turkish left-to-right in the Latin face", async () => {
    await render(
      <TargetText direction="ltr" lang="tr">
        kuş
      </TargetText>,
    );
    expect(screen.getByText("kuş").props.style).toMatchObject({
      writingDirection: "ltr",
      fontFamily: "Baloo2_700Bold",
    });
  });
});

describe("ListenTap", () => {
  const state = show("listenTap");

  it("shows at most 3 pictures and reports the tapped one", async () => {
    const onTap = jest.fn();
    await render(<ListenTap {...common} state={state} onTap={onTap} />);
    expect(state.view.choices).toHaveLength(3);
    await fireEvent.press(screen.getByTestId(`choice-${state.view.choices[1]}`));
    expect(onTap).toHaveBeenCalledWith(state.view.choices[1]);
  });

  it("hides target-language text for 3-5", async () => {
    await render(<ListenTap {...common} state={state} onTap={jest.fn()} />);
    expect(screen.queryByText(getPack("ar").lexemes[state.view.answer]!.text)).toBeNull();
  });
});

describe("DragMatch", () => {
  const state = show("dragMatch", { targets: ["animal.cat", "animal.dog", "animal.fish"] });
  const { view } = state;

  it("accepts tap-word-then-tap-picture as a drop", async () => {
    const onDrop = jest.fn();
    const playWord = jest.fn();
    await inRoot(<DragMatch {...common} state={state} onDrop={onDrop} playWord={playWord} />);
    const word = view.words[0]!.conceptId;
    await fireEvent.press(screen.getByTestId(`word-${word}`));
    expect(playWord).toHaveBeenCalledWith(view.words[0]);
    await fireEvent.press(screen.getByTestId(`picture-${view.pictures[2]}`));
    expect(onDrop).toHaveBeenCalledWith(word, view.pictures[2]);
  });

  it("removes matched words from the tray", async () => {
    const matched = [view.words[0]!.conceptId];
    await inRoot(
      <DragMatch
        {...common}
        state={{ ...state, matched }}
        onDrop={jest.fn()}
        playWord={jest.fn()}
      />,
    );
    expect(screen.queryByTestId(`word-${matched[0]}`)).toBeNull();
  });
});

describe("new activities", () => {
  it("Meet shows one word on its own", async () => {
    await render(<Meet {...common} state={show("meet")} />);
    expect(screen.queryByTestId(/choice/)).toBeNull();
  });

  it("Shadow match never names the shadows", async () => {
    await render(<ListenTap {...common} state={show("shadowMatch")} onTap={jest.fn()} />);
    expect(screen.getAllByLabelText("shadow")).toHaveLength(3);
  });

  it("Hide and seek reports who was found", async () => {
    const onTap = jest.fn();
    await render(<HideAndSeek {...common} state={show("hideAndSeek")} onTap={onTap} />);
    await fireEvent.press(screen.getByTestId("hiding-animal.dog"));
    expect(onTap).toHaveBeenCalledWith("animal.dog");
  });

  it("Who said it? hands over both chatterboxes and reports the one picked", async () => {
    const onPick = jest.fn();
    const boxes = new Map();
    const onHear = jest.fn();
    const state = show("whoSaidIt");
    await render(<WhoSaidIt {...common} {...{ state, boxes, onHear, onPick }} />);
    expect([...boxes.keys()].sort()).toEqual(["left", "right"]);
    // Listening again, however often, is never an answer.
    await fireEvent.press(screen.getByTestId("box-right"));
    await fireEvent.press(screen.getByTestId("box-right"));
    expect(onHear).toHaveBeenCalledTimes(2);
    expect(onPick).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("pick-right"));
    expect(onPick).toHaveBeenCalledWith("right");
  });

  it("What's missing? opens the gap only once the picture has folded away", async () => {
    const onDrop = jest.fn();
    const props = { ...common, state: show("whatsMissing"), playWord: jest.fn(), onDrop };
    const { rerender } = await inRoot(<WhatsMissing {...props} fold="flat" />);
    expect(screen.queryByTestId("gap")).toBeNull();
    await rerender(
      <GestureHandlerRootView>
        <WhatsMissing {...props} fold="folding" />
      </GestureHandlerRootView>,
    );
    expect(screen.getByTestId("folding")).toBeTruthy();
    expect(screen.queryByTestId("word-animal.dog")).toBeNull();
    await rerender(
      <GestureHandlerRootView>
        <WhatsMissing {...props} fold="gone" />
      </GestureHandlerRootView>,
    );
    // It once shrank to a dashed line, with nowhere to tap.
    const { width, height } = StyleSheet.flatten(screen.getByTestId("gap").props.style);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(64);
    await fireEvent.press(screen.getByTestId("gap"));
    expect(onDrop).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("word-animal.dog"));
    expect(screen.getByTestId("hand")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("gap"));
    expect(onDrop).toHaveBeenCalledWith("animal.dog", "animal.cat");
  });

  it("Paper pairs turns two cards, then reports them", async () => {
    jest.useFakeTimers();
    const [onPair, playWord] = [jest.fn(), jest.fn()];
    const state = show("paperPairs", { targets: ["animal.cat", "animal.dog"] });
    await render(<PaperPairs {...common} state={state} onPair={onPair} playWord={playWord} />);
    expect(screen.getAllByLabelText("card")).toHaveLength(4);
    await fireEvent.press(screen.getByTestId("card-sound-animal.cat"));
    expect(playWord).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId("card-picture-animal.dog"));
    await fireEvent.press(screen.getByTestId("card-sound-animal.dog"));
    await act(async () => jest.runAllTimers());
    expect(onPair).toHaveBeenCalledTimes(1);
    expect(onPair).toHaveBeenCalledWith(["sound-animal.cat", "picture-animal.dog"]);
    expect(screen.getAllByLabelText("card")).toHaveLength(4);
    jest.useRealTimers();
  });
});
