/**
 * Every live template has to take its labels from the episode data, never print a fixed position, year or
 * episode number (Dec 18, 2026: a Blind Rank of tight ends went out labelled "5 WRs", and the bracket always
 * said "2026 RBs · EPISODE 1"). Two checks:
 *  1. No template code (comments aside) contains a bare position, a year or "EPISODE 1"-style number.
 *  2. Blind Rank and the bracket, built with a TE / WR episode, print that position and nothing else.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const LIVE = ["fleece-or-fair", "blind-rank", "random-week-bracket", "guess-the-player", "perfect-season", "birthday-picks", "stat-shock", "sim-10000",
  "perfect-lineup", "stat-by-stat", "points-replay", "would-you-rather", "power-12", "go-nuclear", "odd-one-out",
  "game-day", "intel-report", "start-sit", "waiver-wire", "app-spotlight"];
const DIR = join(__dirname, "..", "social", "templates");

/** The template's code with comments and the opening docstring removed. */
function code(t: string) {
  let s = readFileSync(join(DIR, t, "build.py"), "utf8");
  s = s.replace(/^\s*(?:"""[\s\S]*?"""|'''[\s\S]*?''')/, "");
  return s.split("\n").map((l) => (/^\s*#/.test(l) ? "" : l.replace(/\s#\s.*$/, ""))).join("\n");
}

describe("live video templates never hard-code labels", () => {
  for (const t of LIVE) {
    it(t, () => {
      const c = code(t);
      const bad = [
        ...[...c.matchAll(/(?<![A-Za-z_#-])(QB|RB|WR|TE)s?(?![A-Za-z_])/g)].map((m) => m[0]),
        ...[...c.matchAll(/(?<![\d.#])20[2-3]\d(?![\d.])/g)].map((m) => m[0]),
        ...[...c.matchAll(/\b(EPISODE|EP|CASE #?)\s?\d+/g)].map((m) => m[0]),
      ];
      // A position dictionary (like a color per position) is data, not a label; templates that need one
      // list it here with a reason. None do today.
      expect(bad, `${t}/build.py prints fixed labels`).toEqual([]);
      // No player name from the template's own sample may be written into its code (the "JSN, THE #1 WR" line).
      const ex = readFileSync(join(DIR, t, "example.json"), "utf8");
      const words = new Set([...ex.matchAll(/"([A-Z][a-z]+(?:[ '-][A-Z][A-Za-z.']+)+)"/g)].flatMap((m) => m[1]!.split(/\s+/)).filter((w) => w.length > 3));
      const named = [...words].filter((w) => new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(c));
      expect(named, `${t}/build.py has sample names in it`).toEqual([]);
    });
  }
});

describe("the ending with the coin", () => {
  it("goes only on the templates Cory has approved with it, and the render asks that list", () => {
    const words = JSON.parse(readFileSync(join(DIR, "lib", "outro", "words.json"), "utf8")) as { approved: string[]; templates: Record<string, string>; lines: Record<string, string> };
    expect(readFileSync(join(DIR, "render.sh"), "utf8")).toMatch(/outro\.py" .*--approved/);
    expect(words.approved).toEqual(["random-week-bracket"]);   // a new one only with his yes
    for (const t of words.approved) { expect(LIVE).toContain(t); expect(words.lines[words.templates[t]!]).toBeTruthy(); }
  });
});

const python = (() => { try { execFileSync("python3", ["--version"]); return true; } catch { return false; } })();

describe.skipIf(!python)("labels follow the episode", () => {
  const build = (t: string, spec: Record<string, unknown>) => {
    const dir = mkdtempSync(join(tmpdir(), `lbl-${t}-`));
    const specPath = join(dir, "spec.json");
    writeFileSync(specPath, JSON.stringify(spec));
    execFileSync("python3", [join(DIR, t, "build.py"), dir, specPath], { stdio: "pipe" });
    const comp = execFileSync("ls", [join(dir, "compositions")]).toString().trim().split("\n")[0]!;
    const html = join(dir, "compositions", comp);
    expect(existsSync(html)).toBe(true);
    return readFileSync(html, "utf8");
  };
  const example = (t: string) => JSON.parse(readFileSync(join(DIR, t, "example.json"), "utf8")) as Record<string, unknown>;

  it("Blind Rank of tight ends says TEs", () => {
    const html = build("blind-rank", { ...example("blind-rank"), position: "TE", season: 2027, episode: 7 });
    expect(html).toContain("5 TEs");
    expect(html).toContain("EP 7");
    expect(html).toContain("2027");
    expect(html).not.toMatch(/WRs|\bWR\b|(?<![\w#])2026/);
  });

  it("a WR bracket says WRs and its own season (the episode number is no longer on it, Jan 2 2027)", () => {
    const html = build("random-week-bracket", { ...example("random-week-bracket"), position: "WR", season: 2027, episode: 4 });
    expect(html).toContain("2027 WRs");
    expect(html).not.toMatch(/RBs|(?<![\w#])2026|EPISODE/);
  });
});
