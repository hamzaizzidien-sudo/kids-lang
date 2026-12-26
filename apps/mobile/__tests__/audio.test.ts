import { createAudioPlayer } from "expo-audio";
import * as Speech from "expo-speech";
import { audioAssets, concepts, manifest, packs, stories } from "../src/content";
import { audio, lineRef } from "../src/lib/audio";
import { introLines, introducer, lineFile, linesFor, storyLines } from "../src/lib/lines";
import { BADGES } from "../src/rewards/badges";

const LINES = linesFor(concepts.values(), packs.values(), BADGES);

describe("recordings", () => {
  it("has every line in the voice of the character who says it", () => {
    const wanted = Object.entries(LINES).flatMap(([who, lines]) =>
      lines.map((line) => lineFile(line, who)),
    );
    expect(wanted.length).toBeGreaterThan(30);
    expect(wanted.filter((ref) => !(ref in audioAssets))).toEqual([]);
  });

  it("has every introduction, in the voice chosen for that language", () => {
    expect(introducer(packs.get("tr")!)).toBe("chatterbox-tr");
    // Nilo, until someone has listened and decided.
    expect(introducer({ ...packs.get("tr")!, introducedBy: undefined })).toBe("guide");
    const intros = Object.entries(introLines(concepts.values(), packs.values()));
    const wanted = intros.flatMap(([who, lines]) => lines.map((line) => lineFile(line, who)));
    expect(wanted.length).toBeGreaterThan(40);
    expect(wanted.filter((ref) => !(ref in audioAssets))).toEqual([]);
  });

  it("has every line of the story", () => {
    const wanted = storyLines(stories).map(({ who, line }) => lineFile(line, who));
    expect(wanted.length).toBeGreaterThan(20);
    expect(wanted.filter((ref) => !(ref in audioAssets))).toEqual([]);
  });

  it("has every word, and each language's name, with no silent placeholders", () => {
    for (const lang of manifest.shippedPacks) {
      const pack = packs.get(lang)!;
      const refs = [pack.nameAudio, ...Object.values(pack.lexemes).map((l) => l.audio.chatterbox)];
      expect(refs.filter((r) => !r || r.includes("placeholder") || !(r in audioAssets))).toEqual(
        [],
      );
    }
  });

  it("uses the device's voice for a line nobody has recorded", async () => {
    const ref = lineRef("A brand new line", "calm");
    expect(ref).toMatch(/^tts:/);
    await audio.play(ref);
    expect(Speech.speak).toHaveBeenCalledWith("A brand new line", expect.anything());
  });

  it("lets the lesson carry on when a clip is cut short", async () => {
    const first = audio.play(lineRef(LINES.silly[0]!, "silly"));
    await new Promise((r) => setTimeout(r, 0));
    const second = audio.play(lineRef(LINES.calm[0]!, "calm"));
    await expect(first).resolves.toBeUndefined();
    await new Promise((r) => setTimeout(r, 0));
    audio.stop();
    await expect(second).resolves.toBeUndefined();
    expect(createAudioPlayer).toHaveBeenCalledTimes(2);
  });
});
