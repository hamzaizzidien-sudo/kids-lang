import type { LanguagePack } from "@kids-lang/content-schema";
import { setAudioModeAsync } from "expo-audio";
import * as Speech from "expo-speech";
import { audioAssets } from "../content";
import { createClip, type Clip } from "./clips";
import { lineFile } from "./lines";

interface Spoken {
  text: string;
  locale: string;
  pitch?: number;
}

const PLACEHOLDER = /(^|\/)placeholder_([a-z]+)_/;
const TTS = "tts:";
const MAX_CLIP_MS = 10_000;
const EFFECT_GAP_MS = 250;

/** Short sounds that play under the voices. */
export type Effect =
  | "unfold"
  | "right"
  | "match"
  | "oops"
  | "sticker"
  | "hooray"
  | "crease"
  | "bounce"
  | "flap"
  | "splash"
  | "star"
  | "link"
  | "whoosh"
  | "stack"
  | "gobble"
  | "steps"
  | "water"
  | "camera"
  | "roll"
  | "drumLow"
  | "drumMid"
  | "drumHigh"
  | "crumple"
  | "giggle";

// For lines with no recording: each character gets its own device-voice pitch.
const PITCH: Record<string, number> = {
  guide: 1,
  cheerleader: 1.25,
  silly: 1.45,
  calm: 0.85,
  explorer: 1.1,
  chatterbox: 1.05,
};

/** A character's recording of a line, or the device's own voice if it hasn't been recorded. */
export function lineRef(text: string, character = "guide", locale = "en-GB"): string {
  const file = lineFile(text, character);
  if (locale === "en-GB" && file in audioAssets) return file;
  return TTS + JSON.stringify({ text, locale, pitch: PITCH[character] ?? 1 } satisfies Spoken);
}

/**
 * Plays content audio refs. Clips are preloaded before a lesson starts (CLAUDE.md §2).
 * Placeholder clips are silent, so their word is spoken with device TTS instead.
 * Speech synthesis runs on the device. Listening to the child is in `useVoice`.
 */
class AudioService {
  private players = new Map<string, Clip>();
  private words = new Map<string, Spoken>();
  private ready = false;
  /** Ends the clip that's playing. One voice at a time. */
  private endVoice?: () => void;
  private sounds = new Map<string, number>();

  private async init() {
    if (this.ready) return;
    this.ready = true;
    await setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
  }

  /** Remember what each placeholder clip in a pack should say. */
  registerPack(pack: LanguagePack, locale: string) {
    for (const lexeme of Object.values(pack.lexemes)) {
      for (const ref of Object.values(lexeme.audio)) {
        const m = ref && PLACEHOLDER.exec(ref);
        if (ref && m) this.words.set(ref, { text: lexeme.text, locale, pitch: PITCH[m[2]!] ?? 1 });
      }
    }
  }

  async preload(refs: Iterable<string>) {
    await this.init();
    for (const ref of refs) {
      if (this.players.has(ref) || PLACEHOLDER.test(ref) || ref.startsWith(TTS)) continue;
      const asset = audioAssets[ref];
      if (asset !== undefined) this.players.set(ref, createClip(asset));
    }
  }

  /** Says a word or a line, cutting off whoever was speaking. */
  play = async (ref: string): Promise<void> => {
    this.stop();
    await this.init();
    if (ref.startsWith(TTS)) return speak(JSON.parse(ref.slice(TTS.length)) as Spoken);
    const placeholder = this.words.get(ref);
    if (placeholder) return speak(placeholder);
    await this.preload([ref]);
    const player = this.players.get(ref);
    if (player) await this.playThrough(player);
  };

  /** Plays what the child just said, once. */
  playRecording = async (uri: string): Promise<void> => {
    const player = createClip(uri);
    await this.playThrough(player).finally(() => player.remove());
  };

  private playThrough(player: Clip): Promise<void> {
    this.stop();
    return new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timeout);
        sub.remove();
        if (this.endVoice === end) this.endVoice = undefined;
        resolve();
      };
      const end = () => {
        player.pause();
        done();
      };
      const sub = player.addListener("playbackStatusUpdate", (s) => {
        if (s.didJustFinish || s.error) done();
      });
      // If a clip never reports finishing, the lesson still carries on.
      const timeout = setTimeout(
        done,
        player.duration ? player.duration * 1000 + 600 : MAX_CLIP_MS,
      );
      this.endVoice = end;
      void player.seekTo(0).catch(() => undefined);
      player.play();
    });
  }

  /** Plays a sound effect without interrupting the voices. */
  effect = (name: Effect) => this.sound(`audio/sfx/${name}.mp3`);

  /** The same, for a sound that belongs to a word, such as a meow. */
  sound = (ref: string) => {
    const now = Date.now();
    // Several characters unfolding together make one rustle, not a crowd.
    if (now - (this.sounds.get(ref) ?? 0) < EFFECT_GAP_MS) return;
    this.sounds.set(ref, now);
    void this.preload([ref]).then(() => {
      const player = this.players.get(ref);
      void player?.seekTo(0).catch(() => undefined);
      player?.play();
    });
  };

  /** Silences the voices. Anything waiting for them to finish carries on at once. */
  stop() {
    Speech.stop();
    this.endVoice?.();
  }
}

function speak({ text, locale, pitch }: Spoken): Promise<void> {
  return new Promise((resolve) => {
    const timeout = setTimeout(resolve, MAX_CLIP_MS);
    const done = () => {
      clearTimeout(timeout);
      resolve();
    };
    Speech.speak(text, {
      language: locale,
      pitch,
      rate: 0.85,
      onDone: done,
      onStopped: done,
      onError: done,
    });
  });
}

export const audio = new AudioService();
