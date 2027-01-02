/**
 * The three league-chat videos (draft-clock, trade-chain, four-doors): the story holds, every number is a sum of the
 * recorded weeks, and the longest names still build.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allowedNumbers, numbersIn } from "../src/lib/post-agent";
import * as draftClock from "../src/lib/post-agent-videos/draft-clock";
import * as fourDoors from "../src/lib/post-agent-videos/four-doors";
import * as tradeChain from "../src/lib/post-agent-videos/trade-chain";
import { lastName } from "../src/lib/post-agent-videos/chat-shared";
import { input } from "./post-agent-videos/fixture";

const python = (() => { try { execFileSync("python3", ["--version"]); return true; } catch { return false; } })();
const DIR = join(__dirname, "..", "social", "templates");
const render = (t: string, spec: unknown) => {
  const dir = mkdtempSync(join(tmpdir(), `chat-${t}-`));
  writeFileSync(join(dir, "spec.json"), JSON.stringify(spec));
  execFileSync("python3", [join(DIR, t, "build.py"), dir, join(dir, "spec.json")], { stdio: "pipe" });
};

const LONG = ["Jaxon Smith-Njigba", "Amon-Ra St. Brown", "Christian McCaffrey", "Marvin Harrison Jr.", "Equanimeous St. Brown"];
/** The same draft with everybody given a very long name. */
function longNames(seed: number) {
  const base = input(seed);
  let n = 0;
  base.pool.players = base.pool.players.map((p) => ({ ...p, name: `${LONG[n++ % LONG.length]}` }));
  return base;
}

for (const mod of [draftClock, tradeChain, fourDoors]) {
  describe(mod.id, () => {
    const made = (make: typeof input) => Array.from({ length: 20 }, (_, i) => mod.build(make(i + 1))).filter((r) => !("fail" in r));
    it("builds most days, and prints only numbers from its facts", () => {
      const all = made(input);
      expect(all.length).toBeGreaterThan(5);
      for (const r of all) {
        if ("fail" in r) continue;
        const ok = allowedNumbers(r.facts);
        for (const text of mod.onScreen(r.data)) expect(numbersIn(text).filter((x) => !ok.has(String(x))), text).toEqual([]);
        expect(r.facts.ids.length).toBeGreaterThan(2);
      }
    });
    it.skipIf(!python)("draws an episode, long names too", () => {
      for (const r of [...made(input).slice(0, 2), ...made(longNames).slice(0, 2)]) if (!("fail" in r)) render(mod.id, r.data);
    });
    it("says no instead of guessing when there is nothing to go on", () => {
      expect(mod.build({ ...input(1), through: 2 })).toHaveProperty("fail");
    });
  });
}

describe("the story holds", () => {
  it("draft clock: three picks, the third on autopick, every card the sum of that player's weeks", () => {
    const i = input(4), r = draftClock.build(i);
    if ("fail" in r) throw new Error(r.fail);
    const d = r.data as { rounds: Array<{ pick: number; auto?: string[]; choices: string[][]; pts: number; best: { pts: number } }>; total: number; right: number };
    expect(d.rounds.map((x) => x.pick === -1)).toEqual([false, false, true]);
    expect(d.total).toBeCloseTo(d.rounds.reduce((a, x) => a + x.pts, 0), 1);
    expect(d.total).toBeLessThanOrEqual(d.right * 0.6);
    // (By the facts, not by name: the made-up league has two players of one name.)
    const there = (r.facts as unknown as { picks: Array<{ couldHaveHad: Array<{ seasonPoints: number }> }> }).picks;
    d.rounds.forEach((x, k) => expect(Math.max(...there[k]!.couldHaveHad.map((c) => c.seasonPoints))).toBe(x.best.pts));
  });
  it("trade chain: up, then down, then up, and never all the way", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = tradeChain.build(input(seed));
      if ("fail" in r) continue;
      const d = r.data as { start: { ppg: number }; goal: { ppg: number }; steps: Array<{ get: { ppg: number } }> };
      const [a, b, c] = d.steps.map((s) => s.get.ppg) as [number, number, number];
      expect(a).toBeGreaterThan(d.start.ppg);
      expect(b).toBeLessThan(a);
      expect(c).toBeGreaterThan(b);
      expect(c).toBeLessThan(d.goal.ppg);
    }
  });
  it("four doors: three studs, one bust, and the door he would not switch to is the best", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = fourDoors.build(input(seed));
      if ("fail" in r) continue;
      const d = r.data as { mine: number; switch_to: number; doors: Array<{ pts: number; bad?: boolean }> };
      const good = d.doors.filter((x) => !x.bad);
      expect(good).toHaveLength(3);
      expect(d.doors[d.mine - 1]!.bad).toBe(true);
      expect(d.doors[d.switch_to - 1]!.pts).toBe(Math.max(...good.map((x) => x.pts)));
      expect(d.doors[d.mine - 1]!.pts).toBeLessThanOrEqual(Math.min(...good.map((x) => x.pts)) * 0.6);
    }
  });
  it("types names the way a chat does", () => {
    expect([lastName("Amon-Ra St. Brown"), lastName("Marvin Harrison Jr."), lastName("A.J. Brown")]).toEqual(["St. Brown", "Harrison", "Brown"]);
  });
});
