/**
 * Every video gets its own background beat (social/templates/lib/beds.py). Before Dec 20, 2026 all 20
 * templates played the same 140 BPM loop in the same key. These checks keep that from coming back:
 *  1. Every template has a pool of at least three styles, and no sound script carries its own fixed beat.
 *  2. Two different episodes of one template get different beds; the same episode always gets the same one.
 *  3. The finished mix is the right length and never clips.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, existsSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = join(__dirname, "..", "social", "templates");
const templates = readdirSync(DIR).filter((t) => existsSync(join(DIR, t, "audio.py")));
const beds = readFileSync(join(DIR, "lib", "beds.py"), "utf8");
const styles = [...beds.slice(beds.indexOf("STYLES = {"), beds.indexOf("POOLS = {")).matchAll(/^ {4}"([a-z]+)": dict\(/gm)].map((m) => m[1]!);
const pools = Object.fromEntries([...beds.slice(beds.indexOf("POOLS = {"), beds.indexOf("ALL = ")).matchAll(/^ {4}"([a-z0-9-]+)": \[([^\]]+)\]/gm)]
  .map((m) => [m[1]!, [...m[2]!.matchAll(/"([a-z]+)"/g)].map((x) => x[1]!)]));

describe("every video template has its own sound", () => {
  it("there are enough styles to choose from", () => {
    expect(styles.length).toBeGreaterThanOrEqual(8);
  });
  for (const t of templates) {
    it(`${t} has a pool of real styles and no fixed beat of its own`, () => {
      const pool = pools[t];
      expect(pool, `${t} is missing from POOLS in lib/beds.py`).toBeTruthy();
      expect(new Set(pool).size).toBeGreaterThanOrEqual(3);
      for (const s of pool!) expect(styles, `${t} lists a style that doesn't exist: ${s}`).toContain(s);
      const src = readFileSync(join(DIR, t, "audio.py"), "utf8");
      expect(src, `${t}/audio.py carries its own fixed tempo`).not.toMatch(/60\s*\/\s*1\d\d/);
      expect(src, `${t}/audio.py doesn't use the shared beds`).toMatch(/import beat|beds\.pick/);
    });
  }
  it("the render script tells the sound script which episode it is", () => {
    expect(readFileSync(join(DIR, "render.sh"), "utf8")).toMatch(/BB_SPEC="\$SPEC" python3 "\$HERE\/\$ID\/audio\.py"/);
  });
});

const audioReady = (() => { try { execFileSync("python3", ["-c", "import numpy, scipy"], { stdio: "pipe" }); return true; } catch { return false; } })();

describe.skipIf(!audioReady)("beds change with the episode", () => {
  const CHECK = `
import sys, json
from scipy.io import wavfile
sr, x = wavfile.read(sys.argv[1]); total = json.load(open(sys.argv[2]))["total"]
print(json.dumps({"seconds": len(x) / sr, "total": total, "peak": float(abs(x.astype(float)).max() / 32767), "channels": int(x.shape[1])}))
`;
  const run = (t: string, episode: Record<string, unknown>) => {
    const dir = mkdtempSync(join(tmpdir(), `snd-${t}-`));
    mkdirSync(join(dir, "compositions")); mkdirSync(join(dir, "assets"));
    execFileSync("python3", [join(DIR, t, "build.py"), dir, join(DIR, t, "example.json")], { stdio: "pipe" });
    const spec = join(dir, "episode.json");
    writeFileSync(spec, JSON.stringify(episode));
    const wav = join(dir, "assets", "mix.wav");
    const out = execFileSync("python3", [join(DIR, t, "audio.py"), join(dir, "cues.json"), wav], { stdio: "pipe", env: { ...process.env, BB_SPEC: spec } }).toString().trim();
    const stats = JSON.parse(execFileSync("python3", ["-c", CHECK, wav, join(dir, "cues.json")], { stdio: "pipe" }).toString()) as { seconds: number; total: number; peak: number; channels: number };
    return { bed: out.replace(/^ok\s*/, ""), stats };
  };
  for (const t of ["go-nuclear", "blind-rank"]) {
    it(`${t}: different episodes sound different, the same episode sounds the same`, () => {
      const beds = [1, 2, 3, 4, 5, 6].map((n) => run(t, { episode: n, names: [`Player ${n}`] }));
      expect(new Set(beds.map((b) => b.bed)).size, "six episodes should not share one bed").toBeGreaterThanOrEqual(5);
      expect(new Set(beds.map((b) => b.bed.split(" ")[0])).size, "more than one style across six episodes").toBeGreaterThanOrEqual(2);
      expect(run(t, { episode: 1, names: ["Player 1"] }).bed).toBe(beds[0]!.bed);
      for (const b of beds) {
        expect(b.stats.channels).toBe(2);
        expect(Math.abs(b.stats.seconds - (b.stats.total + 0.5))).toBeLessThan(0.05);
        expect(b.stats.peak).toBeLessThanOrEqual(0.9);
        expect(b.stats.peak).toBeGreaterThan(0.8);
      }
    }, 120_000);
  }
});
