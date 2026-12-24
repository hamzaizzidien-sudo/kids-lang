/// <reference types="node" />
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { units } from "../src/content";
import i18n from "../src/lib/i18n";

const SRC = join(__dirname, "../src");
const source = readdirSync(SRC, { recursive: true })
  .map(String)
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => [f, readFileSync(join(SRC, f), "utf8")] as const);

describe("words on screen", () => {
  it("has a line for every key the app asks for", () => {
    const keys = source.flatMap(([, code]) =>
      [...code.matchAll(/\bt\(\s*"([a-z]+\.[A-Za-z]+)"/g)].map((m) => m[1]!),
    );
    expect(keys.length).toBeGreaterThan(20);
    const spoken = ["meet", "listenTap", "dragMatch", "sayIt", "paperPairs", "hideAndSeek"];
    const more = ["whoSaidIt", "whatsMissing", "shadowMatch"];
    keys.push(
      ...[...spoken, ...more].map((k) => `lesson.${k}`),
      ...units.map((u) => `units.${u.id}`),
    );
    expect(keys.filter((k) => !i18n.exists(k))).toEqual([]);
  });

  it("uses our own drawings, never emoji", () => {
    const withEmoji = source.filter(([, code]) => /\p{Extended_Pictographic}/u.test(code));
    expect(withEmoji.map(([file]) => file)).toEqual([]);
  });
});
