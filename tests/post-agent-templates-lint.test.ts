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

const LIVE = ["fleece-or-fair", "blind-rank", "random-week-bracket", "random-year-bracket", "guess-the-player", "perfect-season", "birthday-picks", "stat-shock", "sim-10000",
  "perfect-lineup", "stat-by-stat", "points-replay", "would-you-rather", "power-12", "go-nuclear", "odd-one-out",
  "draft-clock", "trade-chain", "four-doors",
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
    const words = JSON.parse(readFileSync(join(DIR, "lib", "outro", "words.json"), "utf8")) as { approved: string[]; strip: string[]; templates: Record<string, string>; lines: Record<string, string> };
    expect(readFileSync(join(DIR, "render.sh"), "utf8")).toMatch(/outro\.py" .*--approved/);
    expect(words.approved).toEqual([]);   // a new one only with his yes
    expect(words.strip).toEqual(expect.arrayContaining(["random-week-bracket", "random-year-bracket", "fleece-or-fair", "start-sit", "would-you-rather", "birthday-picks"]));   // the app's name as a strip under a sharp last picture
    for (const t of words.strip) expect(readFileSync(join(DIR, t, "build.py"), "utf8"), t).toMatch(/app_strip|bracket\.make/);
    for (const t of [...words.approved, ...words.strip]) { expect(LIVE).toContain(t); expect(words.lines[words.templates[t]!]).toBeTruthy(); }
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
    expect(html).toContain("2027");
    expect(html).not.toMatch(/WRs|\bWR\b|(?<![\w#])2026/);
  });

  it("Blind Rank's last words stay on two lines at every score and with any name (a 5 of 5 ran over the board and was refused, Jan 2, 2027)", () => {
    const names = ["Jaxon Smith-Njigba", "Amon-Ra St. Brown", "Jacory Croskey-Merritt", "Marquez Valdes-Scantling", "DK Metcalf"];
    const players = Object.fromEntries(names.map((n, i) => [n, { team: "SEA", ppg: 20 - i, ok: true }]));
    for (const places of [[1, 2, 3, 4, 5], [5, 1, 2, 3, 4], [2, 1, 4, 5, 3], [1, 2, 5, 3, 4], [1, 5, 2, 3, 4], [2, 3, 4, 5, 1], [1, 2, 3, 5, 4]]) {
      const html = build("blind-rank", { ...example("blind-rank"), players, order: names.map((n, i) => [n, places[i], ""]) });
      const said = html.match(/id="fin"[\s\S]*?<\/div><\/div>/)![0];
      expect(said.match(/<span/g), said).toHaveLength(2);
      const size = Number(said.match(/font-size:(\d+)px/)![1]), top = Number(said.match(/top:(\d+)px/)![1]);
      expect(top + 2 * size * 1.36).toBeLessThanOrEqual(900);
    }
  });

  it("nothing stands over a name: the tag on a top door sits in its corner, the stamp is gone when the app strip comes (Jan 2, 2027)", () => {
    const ep = example("four-doors");
    // the best man always stands behind the door he would not switch to
    const tag = (mine: number) => {
      const sw = mine === 1 ? 2 : 1, doors = ep.doors.map((d: object, i: number) => ({ ...d, pts: i + 1 === sw ? 300 : 100 + i }));
      return build("four-doors", { ...ep, doors, mine, switch_to: sw }).match(/id="mw" style="([^"]*)"/)![1];
    };
    expect(tag(1)).toContain("width:170px");
    expect(tag(3)).not.toContain("width:170px");
    const html = build("perfect-lineup", JSON.parse(JSON.stringify(example("perfect-lineup"), (k, v) => (k === "stats" ? undefined : v))));
    expect(html).toContain("BEAT ALL");
    expect(html).toMatch(/tl\.set\("#stamp", \{ opacity: 0 \}/);
  });

  it("says what is true: several touches are not one more play, and two scores never read the same (Jan 2, 2027)", () => {
    const replay = example("points-replay"), plays = replay.plays as { text: string }[];
    const last = (text: string) => build("points-replay", { ...replay, plays: [...plays.slice(0, -1), { ...plays[plays.length - 1], text }] });
    expect(last("3 touches, 9 yds")).toContain("NOT DONE YET");
    expect(last("9-yd run")).toContain("ONE MORE PLAY");
    const shock = JSON.parse(JSON.stringify(example("stat-shock")));
    const s = shock.shocks[0];
    s.bars.forEach((x: { hero?: boolean; value: number }) => { x.value = x.hero ? 68.5 : 68; });
    expect(build("stat-shock", shock)).toContain("68.5 TO 68.0");
  });

  it("a WR bracket says WRs and its own season (the episode number is no longer on it, Jan 2 2027)", () => {
    const html = build("random-week-bracket", { ...example("random-week-bracket"), position: "WR", season: 2027, episode: 4 });
    expect(html).toContain("2027 WRs");
    expect(html).not.toMatch(/RBs|(?<![\w#])2026|EPISODE/);
  });

  it("both brackets say the rule large at the start, name both men before the final and end sharp with the app's name", () => {
    for (const [t, rule, both] of [["random-week-bracket", "ONE RANDOM WEEK", 2], ["random-year-bracket", "ONE RANDOM YEAR", 2]] as const) {
      const html = build(t, example(t));
      const el = html.match(/<div class="clip" id="rule"[^>]*data-start="0" data-duration="([\d.]+)"[\s\S]*?<\/b><\/div>/)!;
      expect(Number(el[1])).toBeGreaterThanOrEqual(2);
      expect(el[0]).toContain(rule);
      expect(el[0]).toContain("PPR");
      const ask = html.slice(html.indexOf('id="ask"'), html.indexOf('id="d0"'));
      expect(ask.match(/class="tl"/g)).toHaveLength(both);
      expect(html).toMatch(/id="app"[\s\S]*BB Sports and Fantasy/);
    }
    const year = build("random-year-bracket", example("random-year-bracket"));
    expect(year).toContain("WRs SINCE 1999");
    expect(year).toMatch(/(?:'|&#x27;)07 RANDY MOSS[\s\S]*BEAT (?:'|&#x27;)02 MARVIN HARRISON/);
  });

  it("a Stat Shock written for the old video, one stat by itself, can still be drawn", () => {
    const { shocks, ...rest } = example("stat-shock") as { shocks: Array<Record<string, unknown>> };
    const html = build("stat-shock", { ...rest, ...shocks[0], punch: "Still not close." });
    expect(html).toContain("WHO SCORED MORE?");
    expect(html).toContain("EXPLAIN THIS ONE.");
  });

  it("a number only climbs, and never past its result", () => {
    const html = build("random-week-bracket", example("random-week-bracket"));
    const src = html.slice(html.indexOf("const rush ="), html.indexOf("\n};", html.indexOf("const rush =")) + 3);
    const rush = new Function(`${src}; return rush;`)() as (kind: string, u: number, me: number, other: number) => number;
    for (const kind of ["close", "fair", "rout", "off"]) for (const [me, other] of [[22.6, 20.2], [20.2, 22.6], [44, 19.5], [3.7, 24.8], [0, 12], [385.3, 384.2], [384.2, 385.3], [12, 12]] as const) {
      let before = 0;
      for (let i = 0; i <= 200; i++) {
        const v = rush(kind, i / 200, me, other);
        expect(v, `${kind} ${me}-${other} at ${i}`).toBeGreaterThanOrEqual(before - 1e-9);
        expect(v).toBeLessThanOrEqual(me);
        before = v;
      }
      expect(before).toBe(me);
    }
  });
});
