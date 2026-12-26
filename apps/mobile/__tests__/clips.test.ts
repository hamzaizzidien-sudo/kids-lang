import type { createClip as Create } from "../src/lib/clips.web";

/** A browser's player that keeps to the iPhone's rule: silent until a tap has started it. */
let tapping = false;
let made: IPhonePlayer[] = [];
class IPhonePlayer {
  allowed = false;
  paused = true;
  src = "";
  error = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() {
    made.push(this);
  }
  play() {
    this.allowed ||= tapping;
    this.paused = !this.allowed;
    return this.allowed
      ? Promise.resolve()
      : Promise.reject(Object.assign(new Error("blocked"), { name: "NotAllowedError" }));
  }
  pause() {
    this.paused = true;
  }
}

const settle = () => new Promise((r) => setTimeout(r, 0));
const sounding = () =>
  made.filter((p) => !p.paused && !p.src.startsWith("blob:")).map((p) => p.src);

describe("sound in an iPhone's browser", () => {
  let createClip: typeof Create;
  let gestures: (() => void)[];
  const tap = async () => {
    tapping = true;
    gestures.forEach((g) => g());
    tapping = false;
    await settle();
  };

  beforeEach(() => {
    made = [];
    gestures = [];
    Object.assign(globalThis, {
      Audio: IPhonePlayer,
      document: { addEventListener: (_: string, g: () => void) => gestures.push(g) },
    });
    URL.createObjectURL = () => "blob:quiet";
    jest.isolateModules(() => {
      createClip = jest.requireActual<{ createClip: typeof Create }>(
        "../src/lib/clips.web",
      ).createClip;
    });
  });
  afterEach(() => {
    delete (globalThis as { document?: unknown }).document;
  });

  it("speaks by itself, clip after clip, once there has been one tap", async () => {
    await tap();
    for (const uri of ["a.mp3", "b.mp3", "c.mp3"]) {
      const clip = createClip(uri);
      const heard = jest.fn();
      clip.addListener("playbackStatusUpdate", heard);
      clip.play();
      await settle();
      expect(sounding()).toEqual([uri]);
      const player = made.find((p) => p.src === uri)!;
      player.paused = true;
      player.onended!();
      expect(heard).toHaveBeenCalledWith({ didJustFinish: true });
    }
  });

  it("says when it's blocked, so the lesson can carry on", async () => {
    const clip = createClip("a.mp3");
    const heard = jest.fn();
    clip.addListener("playbackStatusUpdate", heard);
    clip.play();
    await settle();
    expect(heard).toHaveBeenCalledWith({ error: "blocked" });
  });

  it("plays effects under a voice, and tells a clip that had to make room", async () => {
    await tap();
    const voice = createClip("voice.mp3");
    const heard = jest.fn();
    voice.addListener("playbackStatusUpdate", heard);
    voice.play();
    createClip("ding.mp3").play();
    expect(sounding().sort()).toEqual(["ding.mp3", "voice.mp3"]);
    for (let i = 0; i < 5; i++) createClip(`${i}.mp3`).play();
    expect(heard).toHaveBeenCalledWith({ didJustFinish: true });
  });

  it("stops when it's told to", async () => {
    await tap();
    const clip = createClip("a.mp3");
    clip.play();
    clip.pause();
    expect(sounding()).toEqual([]);
  });
});
