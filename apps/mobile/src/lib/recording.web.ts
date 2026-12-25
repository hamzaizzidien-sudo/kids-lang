export const RECORDING_NAME = "say-it";
export const RECORDING_EXTENSION = ".m4a";

/** In a browser a recording is only ever in memory. */
export function deleteRecording(uri?: string | null) {
  if (uri) URL.revokeObjectURL(uri);
}
