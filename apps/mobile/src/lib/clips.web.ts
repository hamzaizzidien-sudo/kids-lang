import { Asset } from "expo-asset";
import type { AudioSource } from "expo-audio";
import type { Clip } from "./clips";

type Heard = Parameters<Clip["addListener"]>[1];

/**
 * iPhones only let a page's player make a sound by itself once a tap has started that same player.
 * A player per clip would leave every line silent except the ones a child taps. So all clips share a
 * few players, and the first tap anywhere starts them all, with silence.
 */
const PLAYERS = 6;
const players: { media: HTMLAudioElement; clip?: WebClip; since: number }[] = [];
let turns = 0;

const GESTURES = ["touchend", "click", "keydown"] as const;

/** A moment of silence: a WAV file with 80 quiet samples. */
function silence() {
  const bytes = new Uint8Array(44 + 80).fill(128, 44);
  const view = new DataView(bytes.buffer);
  const text = (at: number, letters: string) =>
    [...letters].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + 80, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, 80, true);
  return URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
}

function setUp() {
  if (players.length || typeof document === "undefined") return;
  for (let i = 0; i < PLAYERS; i++) players.push({ media: new Audio(), since: 0 });
  const quiet = silence();
  const locked = new Set(players);
  const unlock = () => {
    for (const player of locked) {
      // One that's already speaking doesn't need it.
      if (player.clip && !player.media.paused) continue;
      locked.delete(player);
      player.media.src = quiet;
      player.media.play().catch((e: Error) => {
        // Not every touch counts as a tap, so try again at the next one.
        if (e.name === "NotAllowedError") locked.add(player);
      });
    }
  };
  // Before the tap reaches a button, whose own sound then takes over.
  for (const gesture of GESTURES) document.addEventListener(gesture, unlock, true);
}
setUp();

class WebClip implements Clip {
  private heard = new Set<Heard>();
  private media?: HTMLAudioElement;
  /** Unknown until it has loaded, so the app allows for its longest clip. */
  duration = 0;

  constructor(private uri: string) {}

  addListener(_event: "playbackStatusUpdate", heard: Heard) {
    this.heard.add(heard);
    return { remove: () => void this.heard.delete(heard) };
  }

  /** Always from the start. */
  play() {
    const player =
      players.find((p) => p.clip === this) ??
      players.find((p) => !p.clip) ??
      players.reduce((a, b) => (a.since < b.since ? a : b));
    if (player.clip !== this) player.clip?.finish({ didJustFinish: true });
    const { media } = player;
    player.clip = this;
    player.since = ++turns;
    this.media = media;
    media.onended = () => this.finish({ didJustFinish: true });
    media.onerror = () => this.finish({ error: media.error?.message ?? "error" });
    media.src = this.uri;
    const turn = player.since;
    media.play().catch((e: Error) => {
      // Cut off by the next clip, which isn't a fault.
      if (e.name !== "AbortError" && player.since === turn) this.finish({ error: e.message });
    });
  }

  pause() {
    this.media?.pause();
    this.letGo();
  }

  seekTo() {
    return Promise.resolve();
  }

  remove() {
    this.pause();
    this.heard.clear();
  }

  private letGo() {
    const player = players.find((p) => p.clip === this);
    if (player) {
      player.clip = undefined;
      player.media.onended = player.media.onerror = null;
    }
    this.media = undefined;
  }

  private finish(status: Parameters<Heard>[0]) {
    this.letGo();
    for (const heard of [...this.heard]) heard(status);
  }
}

export function createClip(source: AudioSource): Clip {
  const uri =
    typeof source === "number"
      ? Asset.fromModule(source).uri
      : typeof source === "string"
        ? source
        : (source?.uri ?? "");
  return new WebClip(uri);
}
