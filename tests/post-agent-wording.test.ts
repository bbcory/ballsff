/**
 * Words a TikTok or X moderation system can read as gambling or violence never go on a video or in a caption.
 * Dec 20, 2026: TikTok removed the Lions-Vikings Game Day Breakdown for a Community Guidelines violation. Its
 * screen said "FADE HIM" over Jared Goff's name: "fade" is betting slang and street slang for a fight.
 * Checks every string the videos and captions are built from (code comments are skipped).
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const TEMPLATES = join(ROOT, "social", "templates");
const files = [
  ...readdirSync(TEMPLATES).filter((t) => !t.includes(".")).flatMap((t) => readdirSync(join(TEMPLATES, t)).filter((f) => f.endsWith(".py")).map((f) => join(TEMPLATES, t, f))),
  ...readdirSync(join(ROOT, "src", "lib", "post-agent-videos")).filter((f) => f.endsWith(".ts")).map((f) => join(ROOT, "src", "lib", "post-agent-videos", f)),
  join(ROOT, "src", "lib", "post-agent-writer.ts"),
];
const BANNED = /\b(fade (?:him|her|them|this|that)|cash(?:es|ing)? out|bet(?:s|ting)?|wager\w*|parlay\w*|sportsbook\w*|odds on|lock of the|moneyline|point spread|over\/under|kill(?:s|ed|ing)?|murder\w*|shoot (?:him|them)|smash (?:him|them))\b/i;

/** The text of every quoted string, with comment lines dropped. */
function strings(src: string): string[] {
  const code = src.split("\n").filter((l) => !/^\s*(\/\/|\*|\/\*|#)/.test(l)).join("\n").replace(/\/\*[\s\S]*?\*\//g, "")
    // "ask" is the instruction text for an AI writer (it lists words to avoid); it never appears on screen.
    .replace(/\bask:\s*`(?:[^`\\]|\\.)*`/g, "");
  return [...code.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3] ?? "");
}

describe("no gambling or violent wording on videos or in captions", () => {
  for (const f of files) {
    it(f.replace(ROOT + "/", ""), () => {
      const hits = strings(readFileSync(f, "utf8")).filter((s) => BANNED.test(s)).map((s) => s.match(BANNED)![0]);
      expect(hits, `wording a moderation system can read as gambling or violence`).toEqual([]);
    });
  }
});
