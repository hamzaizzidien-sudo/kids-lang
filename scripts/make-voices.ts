// Records the words, the characters' lines and the sound effects with ElevenLabs (content/voices.json
// says who sounds like what). Only our own scripts are sent, never anything from a child.
// Usage: pnpm make-voices                 records whatever has no file yet
//        pnpm make-voices es/animal.cat   records again anything whose path contains the text
// Needs ffmpeg, and ELEVENLABS_API_KEY unless the network adds the key. Then run `pnpm build-packs`.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { loadContent } from "@kids-lang/content-schema/node";
import {
  introLines,
  introducer,
  lineFile,
  linesFor,
  storyLines,
} from "../apps/mobile/src/lib/lines";
import { albumPages, badgesOn } from "../apps/mobile/src/rewards/pages";

interface Voice {
  voice: string;
  style?: string;
  stability?: number;
}
interface Sound {
  prompt: string;
  seconds: number;
  /** How loud its loudest moment is, in dB. Left out, it's kept well under the voices. */
  peak?: number;
}
interface Clip {
  ref: string;
  path: string;
  body: object;
  loudness: number;
  peak?: number;
  /** Anything quieter than this at either end is trimmed. */
  silence: string;
}

const API = "https://api.elevenlabs.io/v1";
const AT_ONCE = 4;
const root = resolve(import.meta.dirname, "../content");
const voices = JSON.parse(readFileSync(join(root, "voices.json"), "utf8")) as {
  model: string;
  characters: Record<string, Voice>;
  chatterbox: Record<string, Voice>;
  /** How the teller sounds when telling the story, steadier than in a lesson. */
  story: { style: string; stability: number };
  effects: Record<string, Sound>;
  /** Real-world sounds, such as a meow, for concepts with an `sfx`. */
  sounds: Record<string, Sound>;
};
const { bundle } = loadContent(root);

const speech = (
  ref: string,
  text: string,
  lang: string,
  { voice, style, stability = 0.5 }: Voice,
): Clip => ({
  ref,
  path: `text-to-speech/${voice}?output_format=mp3_44100_128`,
  body: {
    text: style ? `[${style}] ${text}` : text,
    model_id: voices.model,
    language_code: lang,
    voice_settings: { stability, similarity_boost: 0.75 },
  },
  loudness: -17,
  silence: "-45dB",
});

const recordings: Clip[] = [];
for (const pack of bundle.packs) {
  const voice = voices.chatterbox[pack.lang];
  if (!voice) throw new Error(`content/voices.json has no chatterbox voice for "${pack.lang}"`);
  if (pack.nameAudio && pack.name) {
    recordings.push(speech(pack.nameAudio, pack.name, pack.lang, voice));
  }
  for (const { text, audio } of Object.values(pack.lexemes)) {
    if (audio.chatterbox) recordings.push(speech(audio.chatterbox, text, pack.lang, voice));
  }
}
// Where the owner chose it, the chatterbox introduces its words in the child's own language too.
const intros = introLines(bundle.concepts, bundle.packs);
for (const pack of bundle.packs) {
  const who = introducer(pack);
  for (const line of intros[who] ?? []) {
    const voice = { ...voices.chatterbox[pack.lang]!, style: "warm, friendly" };
    recordings.push(speech(lineFile(line, who), line, "en", voice));
  }
}
const badges = badgesOn(albumPages(bundle.units, bundle.lessons));
for (const [who, lines] of Object.entries(linesFor(bundle.concepts, bundle.packs, badges))) {
  for (const line of lines)
    recordings.push(speech(lineFile(line, who), line, "en", voices.characters[who]!));
}
for (const { who, line } of storyLines(bundle.stories ?? [])) {
  recordings.push(
    speech(lineFile(line, who), line, "en", { ...voices.characters[who]!, ...voices.story }),
  );
}
for (const [name, { prompt, seconds, peak }] of Object.entries({
  ...voices.effects,
  ...voices.sounds,
})) {
  recordings.push({
    ref: `audio/sfx/${name}.mp3`,
    path: "sound-generation?output_format=mp3_44100_128",
    body: { text: prompt, duration_seconds: seconds, prompt_influence: 0.5 },
    // Quieter than speech, so an effect never hides a word.
    loudness: -24,
    peak,
    // Paper rustles fade slowly, so keep their tails.
    silence: "-70dB",
  });
}

// Two lists can share a line, such as "Yes!".
const clips = [...new Map(recordings.map((c) => [c.ref, c])).values()];
const again = process.argv.slice(2);
const todo = clips.filter(
  ({ ref }) =>
    !existsSync(join(root, ref)) ||
    again.some((part) => ref.replace("chatterbox_", "").includes(part)),
);
console.log(`Recording ${todo.length} of ${clips.length} clips.`);
const queue = [...todo];
const failed: string[] = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let clip = queue.shift(); clip; clip = queue.shift()) {
      await record(clip).catch((e: Error) => failed.push(`${clip!.ref}: ${e.message}`));
    }
  }),
);
if (failed.length) {
  console.error(`✗ ${failed.length} failed:\n${failed.join("\n")}`);
  process.exit(1);
}
console.log("✓ Done. Run `pnpm build-packs` next.");

async function record({ ref, path, body, loudness, peak, silence }: Clip) {
  // curl, because it follows the machine's proxy settings.
  const key = process.env.ELEVENLABS_API_KEY;
  const mp3 = await run("curl", [
    ...["-sS", "--fail-with-body", "--retry", "3", "-X", "POST", `${API}/${path}`],
    ...["-H", "content-type: application/json", ...(key ? ["-H", `xi-api-key: ${key}`] : [])],
    ...["-d", JSON.stringify(body)],
  ]);
  const file = join(root, ref);
  const raw = `${file}.raw`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(raw, mp3);
  // Trim silence at both ends, so words follow on promptly, and make every clip as loud as the rest.
  const trim = `silenceremove=start_periods=1:start_threshold=${silence},areverse`;
  try {
    // One steady gain for the whole clip. Levelling it as it goes makes the voice rise and fall.
    let level: string;
    if (peak === undefined) {
      const look = ["-hide_banner", "-i", raw, "-af", "ebur128", "-f", "null", "-"];
      const heard = [...(await runBoth("ffmpeg", look)).stderr.matchAll(/I: +(-?[\d.]+) LUFS/g)];
      level = `volume=${loudness - Number(heard.at(-1)?.[1] ?? loudness)}dB,alimiter=limit=0.84:level=0`;
    } else {
      // Loudness can't be measured well on a sound this short, so set its loudest moment instead.
      const look = ["-hide_banner", "-i", raw, "-af", "volumedetect", "-f", "null", "-"];
      const loudest = /max_volume: (-?[\d.]+) dB/.exec((await runBoth("ffmpeg", look)).stderr);
      level = `volume=${peak - Number(loudest?.[1] ?? 0)}dB`;
    }
    const filter = `${trim},${trim},apad=pad_dur=0.12,${level}`;
    const out = ["-ar", "44100", "-ac", "1", "-b:a", "96k", "-map_metadata", "-1", file];
    await run("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "mp3",
      "-i",
      raw,
      "-af",
      filter,
      ...out,
    ]);
  } finally {
    rmSync(raw);
  }
}

async function run(command: string, args: string[]): Promise<Buffer> {
  const options = { encoding: "buffer", maxBuffer: 1e8 } as const;
  return (await promisify(execFile)(command, args, options)).stdout;
}

/** For tools that report on stderr. */
function runBoth(command: string, args: string[]) {
  return promisify(execFile)(command, args);
}
