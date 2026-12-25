import { File, Paths } from "expo-file-system";

/** One fixed name, so there is never more than one recording. */
export const RECORDING_NAME = "say-it";
export const RECORDING_EXTENSION = ".m4a";

/** Deletes the child's recording, wherever the phone put it (iOS, then Android). */
export function deleteRecording(uri?: string | null) {
  // Its address isn't needed: there's only one place it can be on each kind of phone.
  void uri;
  for (const folder of ["ExpoAudio", "Audio"]) {
    try {
      const file = new File(Paths.cache, folder, RECORDING_NAME + RECORDING_EXTENSION);
      if (file.exists) file.delete();
    } catch (e) {
      console.warn("Couldn't delete a recording", e);
    }
  }
}
