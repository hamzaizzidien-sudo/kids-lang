import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import { requestRecordingPermissionsAsync, useAudioRecorder } from "expo-audio";
import Microphone from "../src/app/parent/microphone";
import { deleteRecording } from "../src/lib/recording";
import { useApp } from "../src/lib/store";
import { useVoice, type Heard } from "../src/lib/useVoice";

jest.mock("expo-router", () => ({ router: { canGoBack: () => true, back: jest.fn() } }));
jest.mock("../src/lib/recording", () => ({
  ...jest.requireActual("../src/lib/recording"),
  deleteRecording: jest.fn(),
}));

let decibels = -60;
const recorder = {
  uri: "file://say-it.m4a",
  prepareToRecordAsync: jest.fn(async () => undefined),
  record: jest.fn(),
  stop: jest.fn(async () => undefined),
  getStatus: () => ({ metering: decibels }),
};

describe("listening to a child", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    decibels = -60;
    jest.mocked(useAudioRecorder).mockReturnValue(recorder as never);
  });
  afterEach(() => jest.useRealTimers());
  const pass = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
  const start = async () => {
    const hook = await renderHook(() => useVoice());
    const got: Heard[] = [];
    void hook.result.current.listen(() => undefined).then((h) => got.push(h));
    await pass(500);
    return { ...hook, got };
  };

  it("keeps a recording only when somebody spoke", async () => {
    const { got } = await start();
    decibels = -20;
    await pass(500);
    decibels = -60;
    expect(got).toEqual([]);
    await pass(1500);
    expect(got).toEqual([{ kind: "heard", uri: recorder.uri }]);
    expect(recorder.stop).toHaveBeenCalledTimes(1);
  });

  it("deletes silence", async () => {
    const { got } = await start();
    await pass(8000);
    expect(got).toEqual([{ kind: "quiet" }]);
    expect(deleteRecording).toHaveBeenLastCalledWith(recorder.uri);
  });

  it("lets go of the microphone and the recording when the child leaves", async () => {
    const { got, unmount } = await start();
    decibels = -20;
    await pass(500);
    await unmount();
    await pass(500);
    expect(got).toEqual([{ kind: "stopped" }]);
    expect(recorder.stop).toHaveBeenCalled();
    expect(deleteRecording).toHaveBeenLastCalledWith(recorder.uri);
  });

  it("doesn't blame the child when the microphone hears nothing at all", async () => {
    decibels = -160;
    const { got } = await start();
    await pass(8000);
    expect(got).toEqual([{ kind: "off" }]);
  });

  it("says so when there's no microphone", async () => {
    recorder.prepareToRecordAsync.mockRejectedValueOnce(new Error("blocked"));
    expect((await start()).got).toEqual([{ kind: "off" }]);
  });
});

describe("the grown-ups' microphone page", () => {
  beforeEach(() => {
    jest.mocked(useAudioRecorder).mockReturnValue(recorder as never);
    useApp.setState({ microphone: undefined });
  });

  it("turns listening on only once the phone allows it", async () => {
    jest
      .mocked(requestRecordingPermissionsAsync)
      .mockResolvedValueOnce({ granted: false } as never);
    await render(<Microphone />);
    expect(useApp.getState().microphone).toBeUndefined();
    await fireEvent.press(screen.getByTestId("mic-on"));
    expect(useApp.getState().microphone).toBe(false);
    expect(screen.getByTestId("mic-refused")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mic-on"));
    expect(useApp.getState().microphone).toBe(true);
    // Now they can try it, or turn it off again.
    expect(screen.getByTestId("mic-try")).toBeTruthy();
    await fireEvent.press(screen.getByTestId("mic-stop"));
    expect(useApp.getState().microphone).toBe(false);
  });

  it("isn't undone when the browser reloads the page to allow it", async () => {
    jest
      .mocked(requestRecordingPermissionsAsync)
      .mockReturnValueOnce(new Promise(() => undefined) as never);
    await render(<Microphone />);
    await fireEvent.press(screen.getByTestId("mic-on"));
    expect(useApp.getState().microphone).toBe(true);
  });
});
