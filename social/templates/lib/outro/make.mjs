// Draws the outro's words and logo once, as see-through pictures (1080x1920), and its one sound. Run it again only when words.json
// or the logo changes: node social/templates/lib/outro/make.mjs   (needs Chrome; the daily job only uses the finished files)
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, "../../../..");
const W = JSON.parse(readFileSync(join(HERE, "words.json"), "utf8"));
const CHROME = process.env.CHROME_PATH || ["/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => existsSync(p));
const data = (file, type) => `data:${type};base64,${readFileSync(join(ROOT, file)).toString("base64")}`;
const font = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url(${data(`public/fonts/${file}`, "font/woff2")}) format("woff2")}`;
const dir = mkdtempSync(join(tmpdir(), "outro-"));

for (const [id, line] of Object.entries(W.lines)) {
  writeFileSync(join(dir, "o.html"), `<!doctype html><meta charset="utf-8"><style>
${font("Barlow", 500, "barlow-latin-500.woff2")}${font("Barlow", 600, "barlow-latin-600.woff2")}${font("Barlow Condensed", 700, "barlow-condensed-latin-700.woff2")}
*{margin:0;padding:0;box-sizing:border-box} html,body{width:1080px;height:1920px;background:transparent;overflow:hidden}
/* In the middle of what TikTok leaves free: its buttons take the right edge, its tabs the top, its caption the bottom. */
#o{position:absolute;left:90px;top:430px;width:840px;text-align:center;color:#fff;text-shadow:0 3px 18px rgba(0,0,0,.55)}
img{display:block;width:350px;height:350px;margin:0 auto;filter:drop-shadow(0 14px 34px rgba(0,0,0,.5))}
.a{margin-top:44px;font:500 62px/1.15 Barlow;letter-spacing:-.005em}
.b{margin-top:8px;font:700 142px/.96 "Barlow Condensed";letter-spacing:-.01em}
.c{margin-top:30px;font:500 48px/1.2 Barlow;color:rgba(255,255,255,.76)}
</style><div id="o"><img src="${data("public/brand/logo-mark-512.png", "image/png")}"><div class="a">${line}</div><div class="b">${W.name.replace(" and ", "<br>and ")}</div><div class="c">${W.where}</div></div>`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000",
    "--window-size=1080,1920", "--virtual-time-budget=3000", `--screenshot=${join(HERE, `${id}.png`)}`, `file://${join(dir, "o.html")}`], { stdio: "pipe", timeout: 60_000 });
}

// The sound: a soft low knock and two quiet notes a fifth apart that ring out. Made here, no recording.
const SR = 48000, n = Math.round(SR * 1.5), pcm = Buffer.alloc(44 + n * 2), TAU = Math.PI * 2;
pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + n * 2, 4); pcm.write("WAVEfmt ", 8); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(n * 2, 40);
const note = (t, f, at, g) => (t < at ? 0 : g * (1 - Math.exp(-(t - at) * 140)) * Math.exp(-(t - at) * 3.6) * (Math.sin(TAU * f * (t - at)) + 0.22 * Math.sin(TAU * 2 * f * (t - at)) * Math.exp(-(t - at) * 6)));
for (let i = 0; i < n; i++) {
  const t = i / SR, knock = 0.3 * Math.sin(TAU * (88 * t + 1.6 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 20) * Math.min(1, t * 400);
  const v = (knock + note(t, 392, 0.03, 0.15) + note(t, 587.33, 0.11, 0.12)) * Math.min(1, (1.5 - t) / 0.3);
  pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
}
writeFileSync(join(HERE, "sound.wav"), pcm);
console.log("drawn:", Object.keys(W.lines).join(", "));
