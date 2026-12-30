import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { FootballPos } from "../../contract";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoDown } from "./auto";
import { kickAfter, KICKS } from "./kicks";
import { CareerSession } from "./session";

const DOWNS = ["run", "pass", "inc", "sack", "int", "fum"];
const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
/** A whole game by the thumb: the kicks he saw, and all of the plays. */
function game(pos: FootballPos, n: number, on: boolean) {
  const s = new CareerSession(footAsk(pack, pos, n, "full"), { kicks: on }), rng = makeRng(n);
  s.arcade = [0, 0];
  const seen: unknown[] = [];
  for (let b = s.next(), i = 0; b && i < 300; b = s.next(), i++) {
    if (b.kick) seen.push(b.kick);
    s.done(autoDown(b.down, 0.6, rng));
  }
  return { seen, plays: s.game.plays };
}
afterEach(() => void (KICKS.honest = false));

describe("the coach's fourth down", { timeout: 120_000 }, () => {
  it("off, a game is exactly what it was", () => {
    expect(KICKS.honest).toBe(false);
    expect(game("WR", 3, true).plays).toEqual(game("WR", 3, false).plays);
  });
  it("on, both teams kick when his rule says so, and nobody is handed the down before a kick", () => {
    KICKS.honest = true;
    for (const pos of ["QB", "RB", "WR", "LB"] as const) {
      let kicks = 0, seen = 0;
      for (let n = 1; n <= 3; n++) {
        const on = game(pos, n, true);
        // (A coin of his own in two of the rule's lines: those may read the other way with other dice, never a long one.)
        expect(on.plays.filter((p) => p.dn === 4 && p.tg > 4 && p.q < 4 && DOWNS.includes(p.k)).map((p) => p.txt), `${pos} ${n}`).toEqual([]);
        kicks += on.plays.filter((p) => p.k === "punt" || p.k === "fg" || p.k === "fgx").length;
        seen += on.seen.length;
      }
      expect(kicks, pos).toBeGreaterThan(9);
      expect(seen, pos).toBeGreaterThan(2);
      expect(seen).toBeLessThanOrEqual(kicks);
    }
  });
  it("the kick he sees is the one right after his down", () => {
    const at = { q: 2, t: 100, o: 0 as const, dn: 4, tg: 8, yl: 30, y: 0 };
    const punt = { ...at, k: "punt" as const, txt: "R. Lyle punts 41 yards, fair catch" }, run = { ...at, dn: 1, k: "run" as const, txt: "" }, flag = { ...at, k: "pen" as const, txt: "" };
    expect(kickAfter([punt, run], 0)).toMatchObject({ kind: "punt", ours: true, far: 41, togo: 8, yl: 30 });
    expect(kickAfter([flag, { ...punt, k: "fgx", yl: 70, txt: "K. Bell 47-yard field goal is NO GOOD" }], 1)).toMatchObject({ kind: "fg", ours: false, good: false, far: 47 });
    expect([kickAfter([run, punt], 0), kickAfter([], 0)]).toEqual([null, null]);
  });
});
