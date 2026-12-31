import { writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { ftGold, ftOdds } from "./ft-line";
import { HoopSim, type PPlayer } from "./sim";

const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const five = (v: number, tag: string): PPlayer[] => (["PG", "SG", "SF", "PF", "C"] as const).map((p, k) => ({ id: `${tag}${p}`, n: `${p} ${tag}`, j: String(k + 1), p, ht: 75 + k * 2, a: attrs(v), td: { us: 50, t3: 45, rim: 50, fd: 50 } }));

/** How many tries a cell (FT_N=2000 for the table). */
const N = Number(process.env['FT_N'] ?? 400);
/** Free throws by hand, the release `sd` steps off the aim as a thumb is. */
function line(rating: number, sd: number, aim: boolean) {
  const rng = makeRng(rating * 100 + sd * 10);
  let made = 0, gold = 0, goldMade = 0, n = 0;
  for (let t = 0; t < N; t++) {
    const sim = new HoopSim({ seed: 1000 + t, off: five(rating, "o"), def: five(rating, "d"), mode: "half", human: [true, false], arcade: aim ? { aim: true } : {} });
    for (let i = 0; i < 400 && sim.phase !== "live"; i++) sim.step();
    const e = sim.ents[sim.ball.holder ?? sim.ctrl[0]]!;
    (sim as unknown as { toLine(a: unknown, b: unknown, n: number): void }).toLine(e, sim.ents.find((d) => d.side !== e.side)!, 2);
    for (let i = 0; i < 600 && !(sim.ft && sim.ft.wait <= 0 && sim.ball.holder === sim.ft.e); i++) sim.step();
    sim.shootDown(0);
    sim.step();
    const who = sim.ents.find((x) => x.shot && x.shot.rel < 0);
    if (!who?.shot) continue;
    const s = who.shot, at = Math.max(1, Math.round(s.ideal + rng.normal() * sd)), pw = s.pw;
    for (let i = 0; i < 200 && who.shot && who.shot.rel < 0 && who.shot.t < at; i++) sim.step();
    sim.shootUp(0);
    let err: number | null = null, res: boolean | null = null;
    for (let i = 0; i < 300 && res === null; i++) {
      sim.step();
      for (const ev of sim.events) {
        if (ev.k === "release" && ev.e === who.i) err = ev.err;
        if (ev.k === "ft") res = ev.made;
      }
    }
    if (res === null || err === null) continue;
    n++;
    if (res) made++;
    if (Math.abs(err) <= pw) (gold++, res && goldMade++);
  }
  return { pct: (100 * made) / n, gold, goldMade, n };
}

describe("free throws by hand", () => {
  it("gold is in, and the line follows the rating and the thumb", () => {
    const want = { 60: [71, 64, 58], 77: [87, 77, 70], 90: [97, 89, 82] } as const;
    const table: string[] = [];
    let golds = 0;
    for (const r of [60, 77, 90] as const) {
      const got = [2, 4.5, 8].map((sd) => line(r, sd, true));
      table.push(`${r} steady/ordinary/shaky ${got.map((g) => g.pct.toFixed(0)).join(" / ")}   gold ${got.map((g) => g.gold).join("/")} of which made ${got.map((g) => g.goldMade).join("/")} (of ${got.map((g) => g.n).join("/")})`);
      got.forEach((g) => (golds += g.gold));
      got.forEach((g, i) => {
        expect(g.n).toBeGreaterThan(N * 0.87);
        expect(g.goldMade).toBe(g.gold);
        expect(Math.abs(g.pct - want[r][i]!), `${r} thumb ${i}: ${g.pct}`).toBeLessThan(7);
      });
    }
    expect(golds).toBeGreaterThan(1000);
    if (process.env['FT_N']) writeFileSync("zz-ft-table.txt", table.join("\n"));
  }, 2_000_000);
  it("the gold grows with the rating; outside it the better shooter still gets more", () => {
    expect(ftGold(90)).toBeGreaterThan(ftGold(60));
    expect(ftOdds(90, 5, ftGold(90))).toBeGreaterThan(ftOdds(60, 5, ftGold(60)));
    expect(ftOdds(40, 0, ftGold(40))).toBe(1);
  });
});
