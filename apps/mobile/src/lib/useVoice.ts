import { finishHearing, hear, newEar } from "@kids-lang/engine";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  type RecordingOptions,
} from "expo-audio";
import { useEffect, useMemo, useRef } from "react";
import { AppState } from "react-native";
import { useSharedValue } from "react-native-reanimated";
import { RECORDING_EXTENSION, RECORDING_NAME, deleteRecording } from "./recording";

const OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY!,
  extension: RECORDING_EXTENSION,
  directory: "cache",
  fileName: RECORDING_NAME,
  numberOfChannels: 1,
  bitRate: 64_000,
  isMeteringEnabled: true,
};
const CHECK_MS = 60;
/** Even a silent room is louder than this. Anything less is a microphone that isn't working. */
const DEAD = -150;

export type Heard =
  | { kind: "heard"; uri: string }
  /** Nobody spoke. */
  | { kind: "quiet" }
  /** The microphone can't be used. */
  | { kind: "off" }
  /** The child left, or the app went into the background. */
  | { kind: "stopped" };

/** Asks the phone for its microphone. Only ever called from the grown-ups' area. */
export const askForMicrophone = () =>
  requestRecordingPermissionsAsync().then(
    ({ granted }) => granted,
    () => false,
  );

/** Quieter playback goes with recording on iPhones, so it's only on while listening. */
const setRecording = (allowsRecording: boolean) =>
  setAudioModeAsync({ playsInSilentMode: true, allowsRecording }).catch(() => undefined);

/**
 * Listens for the child's voice (CLAUDE.md §8). The recording stays on the device, is played back
 * once, and is then deleted. Nothing is uploaded, and nothing judges what was said.
 */
export function useVoice() {
  const recorder = useAudioRecorder(OPTIONS);
  /** How loud the child is, 0 to 1. */
  const level = useSharedValue(0);
  const end = useRef<(how: "tapped" | "stopped") => void>(undefined);
  /** Goes up when listening is called off, even while the microphone is still opening. */
  const called = useRef(0);

  const voice = useMemo(() => {
    const listen = async (onOpen: () => void): Promise<Heard> => {
      const mine = ++called.current;
      deleteRecording();
      const close = async () => {
        await recorder.stop().catch(() => undefined);
        await setRecording(false);
        return recorder.uri;
      };
      try {
        await setRecording(true);
        await recorder.prepareToRecordAsync();
        if (called.current !== mine) {
          // Starting and stopping is what lets go of the microphone.
          recorder.record();
          deleteRecording(await close());
          return { kind: "stopped" };
        }
        recorder.record();
      } catch {
        await setRecording(false);
        return { kind: "off" };
      }
      onOpen();
      const how = await new Promise<Heard["kind"]>((resolve) => {
        let ear = newEar();
        let alive = false;
        const start = Date.now();
        const finish = (result: "heard" | "quiet" | "stopped") => {
          clearInterval(timer);
          end.current = undefined;
          level.value = 0;
          resolve(result === "quiet" && !alive ? "off" : result);
        };
        const timer = setInterval(() => {
          const decibels = recorder.getStatus().metering ?? -160;
          const result = hear(ear, decibels, Date.now() - start);
          ear = result.ear;
          alive ||= decibels > DEAD;
          level.value = result.level;
          if (result.says === "heard" || result.says === "quiet") finish(result.says);
        }, CHECK_MS);
        end.current = (why) =>
          finish(why === "stopped" ? why : finishHearing(ear) === "heard" ? "heard" : "quiet");
      });
      const uri = await close();
      if (how === "heard" && uri) return { kind: "heard", uri };
      deleteRecording(uri);
      return { kind: how === "heard" ? "quiet" : how };
    };
    return {
      listen,
      /** The child has finished: don't wait for the pause. */
      done: () => end.current?.("tapped"),
      /** Stop listening and keep nothing. */
      cancel: () => {
        called.current++;
        end.current?.("stopped");
      },
      forget: deleteRecording,
    };
  }, [level, recorder]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") voice.cancel();
    });
    return () => {
      sub.remove();
      voice.cancel();
      voice.forget();
    };
  }, [voice]);

  return { ...voice, level };
}
