import { setStringAsync } from "expo-clipboard";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { NEW_REWARDS } from "@kids-lang/engine";
import Move from "../src/app/parent/move";
import { mergePlayers, packPlayers, unpackPlayers } from "../src/lib/movePlayers";
import { SAVE_VERSION, useApp, type ChildProfile } from "../src/lib/store";
import "../src/lib/i18n";

jest.mock("expo-router", () => ({ router: { dismissTo: jest.fn() } }));
jest.mock("expo-clipboard", () => ({ setStringAsync: jest.fn(async () => true) }));

const player = (id: string, lessons: string[], nickname = "Bee"): ChildProfile => ({
  id,
  nickname,
  avatar: "silly",
  ageBand: "3-5",
  lang: "es",
  learning: { es: { progress: {}, completedLessons: lessons, stickers: lessons } },
  rewards: NEW_REWARDS,
  world: { places: {} },
  played: {},
});

describe("the code", () => {
  const players = [player("a", ["one"], "Zeynep şğı 🐸"), player("b", [], "ليلى")];
  const code = packPlayers(players, SAVE_VERSION);

  it("brings back every player, in any script", () => {
    expect(unpackPlayers(code)).toEqual({ players, version: SAVE_VERSION });
  });

  it("survives a message's line breaks and words around it", () => {
    const sent = `Here it is:\n${code.replace(/(.{40})/g, "$1\n")}\nxx`;
    expect(unpackPlayers(sent)?.players).toEqual(players);
  });

  it("refuses part of a code, a changed one, or anything else", () => {
    expect(unpackPlayers(code.slice(0, -9))).toBeUndefined();
    expect(unpackPlayers(code.replace(/.{8}(?=\.[a-z0-9]+\.$)/, ""))).toBeUndefined();
    expect(unpackPlayers("hello")).toBeUndefined();
    expect(unpackPlayers(packPlayers([{} as ChildProfile], 5))).toBeUndefined();
  });
});

describe("bringing players in", () => {
  it("adds new ones, and leaves the players already here", () => {
    const { profiles, brought } = mergePlayers([player("a", [])], [player("b", ["one"])]);
    expect(profiles.map((p) => p.id)).toEqual(["a", "b"]);
    expect(brought).toEqual({ added: 1, updated: 0, same: 0 });
  });

  it("keeps whichever progress is further, both ways round", () => {
    const [behind, ahead] = [player("a", ["one"]), player("a", ["one", "two"])];
    expect(mergePlayers([behind], [ahead])).toMatchObject({
      profiles: [ahead],
      brought: { updated: 1 },
    });
    expect(mergePlayers([ahead], [behind])).toMatchObject({
      profiles: [ahead],
      brought: { same: 1 },
    });
  });

  it("keeps both when they played different things, but only once", () => {
    const [here, there] = [player("a", ["one"]), player("a", ["two"])];
    const first = mergePlayers([here], [there]);
    expect(first.profiles).toHaveLength(2);
    expect(first.profiles[0]).toBe(here);
    expect(first.profiles[1]!.id).not.toBe("a");
    expect(mergePlayers(first.profiles, [there]).profiles).toHaveLength(2);
  });
});

describe("the page", () => {
  it("copies the players here, and adds pasted ones", async () => {
    useApp.setState({ profiles: [player("a", ["one"])] });
    await render(<Move />);
    await fireEvent.press(screen.getByTestId("move-copy"));
    const code = jest.mocked(setStringAsync).mock.calls[0]![0];
    expect(screen.getByTestId("copied-yes")).toBeTruthy();

    useApp.setState({ profiles: [] });
    await fireEvent.changeText(screen.getByTestId("move-paste"), code.slice(0, 50));
    await fireEvent.press(screen.getByTestId("move-bring"));
    expect(useApp.getState().profiles).toEqual([]);
    await fireEvent.changeText(screen.getByTestId("move-paste"), code);
    await fireEvent.press(screen.getByTestId("move-bring"));
    expect(useApp.getState().profiles).toEqual([player("a", ["one"])]);
  });

  it("shows the code when it can't be copied", async () => {
    jest.mocked(setStringAsync).mockRejectedValueOnce(new Error("blocked"));
    useApp.setState({ profiles: [player("a", [])] });
    await render(<Move />);
    await fireEvent.press(screen.getByTestId("move-copy"));
    expect(screen.getByTestId("move-code").props.value).toMatch(/^KIDS\./);
  });
});
