// Packs the web build into one self-contained HTML page, for a playable preview link.
// Usage: (cd apps/mobile && npx expo export --platform web --output-dir <dir>)
//        pnpm web-preview <dir> <out.html>
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const [web, out] = process.argv.slice(2);
if (!web || !out) throw new Error("Usage: pnpm web-preview <exported web dir> <out.html>");

const entry = /src="\/(_expo\/static\/js\/web\/[^"]+\.js)"/.exec(
  readFileSync(join(web, "index.html"), "utf8"),
)?.[1];
if (!entry) throw new Error(`No entry script in ${web}/index.html`);
// Inline scripts end at "</script", and "<!--" changes how the rest is parsed.
const js = readFileSync(join(web, entry), "utf8").replace(/<(!--|\/?script)/gi, "\\x3C$1");

const files = readdirSync(join(web, "assets"), { recursive: true }).map(String);
const fonts = ["Baloo2_700Bold", "Baloo2_500Medium", "BalooBhaijaan2_700Bold"].map((family) => {
  const file = files.find((f) => basename(f).startsWith(`${family}.`));
  if (!file) throw new Error(`Font ${family} is not in the web build`);
  const data = readFileSync(join(web, "assets", file)).toString("base64");
  return `@font-face{font-family:"${family}";src:url(data:font/ttf;base64,${data}) format("truetype");font-display:block}`;
});

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Kids Lang Prototype</title>
<meta name="claude:search" content="A playable preview of a language-learning game for young children. Add a player, choose Spanish, French, Arabic or Turkish, then play short animal lessons with folded-paper characters: matching pairs, hide and seek, shadows and more.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
${fonts.join("\n")}
:root{color-scheme:light}
html,body{height:100%;margin:0;background:#F4F1EA}
body{overflow:hidden}
#root{display:flex;height:100%;flex:1}
</style>
</head>
<body>
<div id="root"></div>
<script>try{history.replaceState(null,"","/")}catch{}</script>
<script>${js}</script>
</body>
</html>
`;
writeFileSync(out, page);
console.log(`Wrote ${out} (${(page.length / 1e6).toFixed(1)} MB)`);
