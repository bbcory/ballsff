import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { RebuildPack } from "@/lib/rebuild/pack";
import type { FootballPos } from "../../contract";
import { footAsk } from "../../../../../scripts/film/ask";
import { autoDown } from "./auto";
import { kickAfter, KICKS, kickoffLine, kicksAfter, MOST_SEEN, small } from "./kicks";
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
afterEach(() => void ((KICKS.honest = true), (KICKS.kickoffs = false)));

describe("the coach's fourth down", { timeout: 120_000 }, () => {
  it("is on (Cory, Dec 30, 2026); switched off, a game is exactly what it was", () => {
    expect(KICKS.honest).toBe(true);
    // (Not every game has a fourth down of his that the coach would kick: most have.)
    const other = [1, 2, 3, 4].map((n) => JSON.stringify(game("QB", n, true).plays) !== JSON.stringify(game("QB", n, false).plays));
    expect(other.filter(Boolean).length).toBeGreaterThan(2);
    KICKS.honest = false;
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
  it("he watches every kick of a game after his first down, as passer and as defender", () => {
    for (const pos of ["QB", "LB"] as const) {
      const s = new CareerSession(footAsk(pack, pos, 2, "full"), { kicks: true }), rng = makeRng(2), all = ["xp", "xpx", "punt", "fg", "fgx"];
      s.arcade = [0, 0];
      let seen = 0, first = -1;
      for (let b = s.next(), i = 0; b && i < 300; b = s.next(), i++) {
        if (first < 0) first = s.game.plays.length;
        seen += b.kicks?.length ?? 0;
        s.done(autoDown(b.down, 0.6, rng));
      }
      seen += s.lastKicks.length;
      const were = s.game.plays.slice(first).filter((p) => all.includes(p.k)).length;
      expect(were, pos).toBeGreaterThan(5);
      expect(seen, pos).toBeGreaterThanOrEqual(were * 0.85);
      expect(seen, pos).toBeLessThanOrEqual(were);
    }
  });
  it("a game begun before the coach kicked shows the kicks it has, and plays on as it was", () => {
    const s = new CareerSession(footAsk(pack, "QB", 2, "full"), {}), rng = makeRng(2);
    s.arcade = [0, 0];
    let seen = 0;
    for (let b = s.next(), i = 0; b && i < 300; b = s.next(), i++) (seen += b.kicks?.length ?? 0), s.done(autoDown(b.down, 0.6, rng));
    expect(seen).toBeGreaterThan(2);
    expect(s.game.plays).toEqual(game("QB", 2, false).plays);
  });
  it("reads the extra point and the kickoff the way they were written down", () => {
    const at = { q: 1, t: 500, o: 0 as const, dn: 1, tg: 10, yl: 40, y: 0 }, ko = (txt: string, x: object = {}) => small({ ...at, k: "ko", txt, ...x }, 0);
    const after = [{ ...at, k: "xp" as const, txt: "K. Bell extra point is good" }, { ...at, k: "ko" as const, txt: "K. Bell kicks off, touchback" }];
    expect(kicksAfter(after, 0, 0).map((k) => k.kind)).toEqual(["xp"]);
    KICKS.kickoffs = true;
    expect(kicksAfter(after, 0, 0)).toMatchObject([{ kind: "xp", ours: true, good: true }, { kind: "ko", ours: true, touchback: true, to: 35 }]);
    expect(ko("K. Bell kicks off, returned to the 28")).toMatchObject({ to: 28, back: 25, far: 62 });
    expect(ko("K. Bell kicks off, returned to the opponent 45")).toMatchObject({ to: 55 });
    expect(ko("Kickoff returned for a touchdown!", { td: true })).toMatchObject({ ours: false, td: true });
    expect([ko("K. Bell onside kick recovered by the kicking team"), ko("K. Bell onside kick recovered by the return team")].map((k) => k.onside)).toEqual(["got", "lost"]);
    expect([ko("K. Bell kicks off, touchback"), ko("K. Bell kicks off, returned to the opponent 45"), ko("Kickoff returned for a touchdown!", { td: true }), ko("K. Bell onside kick recovered by the kicking team")].map(kickoffLine)).toEqual(["We kicked off, touchback.", "We kicked off, out to the 45.", "They kicked off, and it came all the way back. Touchdown.", "We tried an onside kick. We have it."]);
    expect(kicksAfter(Array.from({ length: 9 }, () => ({ ...at, k: "xp" as const, txt: "" })), 0, 0).length).toBe(MOST_SEEN);
  });
  it("the kick he sees is the one right after his down, and says what it was for", () => {
    const at = { q: 2, t: 100, o: 0 as const, dn: 4, tg: 8, yl: 30, y: 0 };
    const punt = { ...at, k: "punt" as const, txt: "R. Lyle punts 41 yards, returned 9 yards" }, run = { ...at, dn: 1, k: "run" as const, txt: "" }, flag = { ...at, k: "pen" as const, txt: "" };
    expect(kickAfter([run, punt, run], 1, 0)).toMatchObject({ kind: "punt", ours: true, far: 41, togo: 8, yl: 30, back: 9, touchback: false, forWhat: null });
    expect(kickAfter([{ ...punt, txt: "R. Lyle punts 70 yards, touchback" }], 0, 0)).toMatchObject({ back: null, touchback: true });
    expect(kickAfter([flag, { ...punt, k: "fgx", yl: 70, txt: "K. Bell 47-yard field goal is NO GOOD" }], 0, 1)).toMatchObject({ kind: "fg", ours: false, good: false, far: 47 });
    expect([kickAfter([run, punt], 0, 0), kickAfter([], 0, 0)]).toEqual([null, null]);
    // Late: three down ties it, one down wins it, ahead it is only three more.
    const late = (s: [number, number]) => kickAfter([{ ...run, s }, { ...at, q: 4, t: 3, dn: 2, k: "fg", txt: "K. Bell 40-yard field goal is GOOD", s: [s[0] + 3, s[1]] }], 1, 0)!;
    expect([late([14, 17]), late([16, 17]), late([20, 17]), late([10, 17])].map((k) => k.forWhat)).toEqual(["tie", "win", null, null]);
    expect(late([16, 17]).togo).toBe(0);
  });
});
