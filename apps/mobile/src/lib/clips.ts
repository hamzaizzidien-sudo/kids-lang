import type { AudioPlayer } from "expo-audio";

/** The part of a player that the app uses, so the browser can have its own (`clips.web.ts`). */
export type Clip = Pick<AudioPlayer, "play" | "pause" | "seekTo" | "remove" | "duration"> & {
  addListener(
    event: "playbackStatusUpdate",
    heard: (status: { didJustFinish?: boolean; error?: unknown }) => void,
  ): { remove(): void };
};

export { createAudioPlayer as createClip } from "expo-audio";
