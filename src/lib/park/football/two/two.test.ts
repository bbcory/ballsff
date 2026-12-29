import { describe, expect, it } from "vitest";
import { down, drives } from "../../../../../scripts/air/two";
import { L, play } from "../../../../../scripts/air/feel";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { SHARP, TWO } from "@/lib/rebuild/play/two-on-two";
import { footballCrew } from "../brain/men";
import { lineupOf } from "../down";
import { footballTeam } from "../teams";
import { pairOf, PAIRS } from "./pairs";
import { TOUGHER } from "./tougher";
import { DRIVE, driveAfter, levelOf, newDrive, twoOnTwo, type DownSeen } from "./drive";

const seen = (o: Partial<DownSeen>): DownSeen => ({ end: { kind: "caught" }, carry: null, wr: { y: 0 }, ready: true, ...o }), ran = (y: number, yards: number, over: string | null) => ({ x: 20, y, yards, over });
describe("TWO ON TWO, the drive", () => {
  it("goes on from where he was brought down, four tries, a touchdown or not, and the corners get better with every touchdown", () => {
    const d = newDrive();
    expect(driveAfter(d, seen({ end: null }))).toBeNull();
    expect(driveAfter(d, seen({ carry: ran(8, 3, null) }))).toBeNull();
    expect(driveAfter(d, seen({ carry: ran(8, 4, "tackled") }))).toMatchObject({ down: 2, toGo: DRIVE.toGo - 12, over: null });
    expect(driveAfter(d, seen({ end: { kind: "missed" } }))).toMatchObject({ down: 2, toGo: DRIVE.toGo });
    expect(driveAfter({ ...d, down: 4 }, seen({ end: { kind: "missed" } }))).toMatchObject({ over: "stopped" });
    expect(driveAfter(d, seen({ end: { kind: "picked" } }))).toMatchObject({ over: "picked" });
    const t = driveAfter(d, seen({ carry: ran(8, 27, "touchdown") }))!;
    expect(t).toMatchObject({ over: "touchdown", tds: 1 });
    expect(newDrive(t)).toMatchObject({ down: 1, toGo: DRIVE.toGo, tds: 1, n: 1 });
    expect(levelOf(newDrive(t))).toBeGreaterThan(levelOf(d));
  });
});
describe("TWO ON TWO, the corners after touchdowns in a row", () => {
  it("counts them from drive to drive, and from the row he came with; stopped, it begins again", () => {
    const d = newDrive(null, 3);
    expect(d.row).toBe(3);
    const t = driveAfter(d, seen({ carry: ran(8, 27, "touchdown") }))!;
    expect(newDrive(t).row).toBe(4);
    expect(newDrive(driveAfter({ ...d, down: 4 }, seen({ end: { kind: "missed" } }))).row).toBe(0);
  });
  it("is on, and one line turns it off: then nobody stands anywhere else. On: five pairs in one order, each its team's two, the first as it always was, the last one stays", () => {
    expect(TOUGHER.on).toBe(true);
    TOUGHER.on = false;
    setParkField("lot");
    const at = (row: number) => twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(5) }, newDrive(null, row, TOUGHER.on), "B"), plain = at(0).cb1.y;
    try {
      expect(at(3).cb1.y).toBe(plain);
      TOUGHER.on = true;
      for (const [row, p] of PAIRS.entries()) {
        expect(pairOf(row)).toBe(p);
        const crew = footballCrew(footballTeam(p.team), 5), s = twoOnTwo({ off: L[0]!, def: lineupOf(crew), play, rng: makeRng(5) }, newDrive(null, row, true), "B");
        expect([s.cb1.id, s.cb2.id]).toEqual([...p.men]);
        // (They walk in: far up the field at first, and at their places before the snap.)
        expect(s.cb1.y).toBeGreaterThan(10);
        for (let i = 0; i < s.breath * 60; i++) s.step();
        expect(s.cb1.y).toBeCloseTo(p.how.starts, 5);
        s.snap();
        expect(s.cb2.y).toBeCloseTo(p.how.starts, 5);
      }
      expect(pairOf(0).how.starts).toBe(plain);
      expect(pairOf(9)).toBe(PAIRS[4]);
      // (The next try of the same drive: they are there.)
      expect(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(5) }, { ...newDrive(null, 1, true), down: 2 }, "B").cb1.y).toBe(PAIRS[1]!.how.starts);
      // (From where, in how many tries; and stopped, from the first pair's place again.)
      const second = newDrive({ ...newDrive(null, 0, true), over: "touchdown" }, 0, true);
      expect([second.row, second.toGo, second.tries]).toEqual([1, PAIRS[1]!.from, PAIRS[1]!.tries]);
      expect(driveAfter({ ...second, down: PAIRS[1]!.tries }, seen({ end: { kind: "missed" } }))!.over).toBe("stopped");
      expect(newDrive({ ...second, over: "stopped" }, 0, true)).toMatchObject({ row: 0, toGo: DRIVE.toGo });
      // (Each step is less room and better men than the one before.)
      for (let i = 1; i < PAIRS.length; i++) expect([PAIRS[i]!.how.late < PAIRS[i - 1]!.how.late, PAIRS[i]!.good >= PAIRS[i - 1]!.good, PAIRS[i]!.how.over < PAIRS[i - 1]!.how.over]).toEqual([true, true, true]);
    } finally {
      TOUGHER.on = true;
      setParkField(null);
    }
  });
});
describe("TWO ON TWO, the quarterback", () => {
  it("does what is agreed with the pictures: the wind-up as long as every arm needs, a moment with each man, or straight to the one who is open", () => {
    setParkField("lot");
    for (let n = 0; n < 24; n++) {
      let looks: string | null = null, since = 0, winds = -1, at = -1, left = -1;
      down(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(n + 1) }, { ...newDrive(), n }, n % 2 ? "B" : "C"), n % 3 ? "good" : "random", n, (s) => {
        const p = s.passer;
        if (p.looks !== looks) {
          if (looks && !p.throws) expect(s.t - since).toBeGreaterThanOrEqual(SHARP.looks[0] - 0.02);
          [looks, since] = [p.looks, s.t];
        }
        if (p.throws && winds < 0) {
          [winds, at] = [s.t, p.throws.at];
          expect(p.throws.to).toBe(p.looks);
          // (Turned to him just now: then his head gets there while he winds up.)
          expect(s.t - since >= SHARP.turns - 0.02 || p.throws.at - since >= SHARP.turns).toBe(true);
        }
        if (!s.gone0 && left < 0) left = s.t;
      });
      expect(at - winds).toBeCloseTo(SHARP.winds, 1);
      expect(Math.abs(left - at)).toBeLessThan(0.03);
      expect(left).toBeLessThan(TWO.late + 1.3);
    }
    setParkField(null);
  });
  it("finds the open man, and being open is what earns the ball", () => {
    // (Quick, B, is what everybody plays.) `him`: caught by him, of all downs.
    for (const f of ["B"] as const) {
      const [good, average, random] = (["good", "average", "random"] as const).map((w) => {
        const { downs, ends } = drives(f, w, 40);
        const wrong = downs.filter((s) => s.chose && (s.chose.to === s.me.id ? s.chose.you < TWO.tight && s.chose.mate > TWO.open : s.chose.mate < TWO.tight && s.chose.you > TWO.open));
        expect(wrong.length / downs.length, `${f} ${w}`).toBeLessThan(0.1);
        return { him: downs.filter((s) => s.wr === s.me && (s.end?.kind === "caught" || s.end?.kind === "saved")).length / downs.length, td: ends.filter((d) => d.over === "touchdown").length / ends.length };
      }) as [{ him: number; td: number }, { him: number; td: number }, { him: number; td: number }];
      expect(good.him, f).toBeGreaterThan(average.him + 0.12);
      expect(average.him, f).toBeGreaterThan(random.him + 0.15);
      // (Touchdowns against the third pair: the first gives everybody room, and with it both score nearly every time, so nothing can be ten in a hundred better there.)
      const [g3, a3] = (["good", "average"] as const).map((w) => { const { ends } = drives(f, w, 40, 0, undefined, "calm", 2); return ends.filter((d) => d.over === "touchdown").length / ends.length; }) as [number, number];
      expect(g3, f).toBeGreaterThan(a3 + 0.1);
      expect(good.td, f).toBeGreaterThanOrEqual(average.td);
      expect(random.td, f).toBeLessThan(0.35);
    }
  }, 60000);
  it("the four who throw are told apart at the first ball, and none of them is the better one", () => {
    const of = (["calm", "loud", "old", "young"] as const).map((arm) => {
      const { downs, ends } = drives("B", "good", 50, 0, undefined, arm), mid = (f: (s: (typeof downs)[number]) => number) => downs.filter((s) => !s.thrownAway && s.chose).map(f).sort((a, b) => a - b)[downs.length >> 1] ?? 0;
      return { arm, td: ends.filter((d) => d.over === "touchdown").length / ends.length, air: mid((s) => s.flew), gone: mid((s) => s.passer.throws!.at) };
    }), [calm, loud, old, young] = of as [(typeof of)[0], (typeof of)[0], (typeof of)[0], (typeof of)[0]];
    expect(loud.air).toBeLessThan(calm.air - 0.2);
    expect(old.air).toBeGreaterThan(calm.air + 0.4);
    expect(young.gone).toBeLessThan(calm.gone - 0.3);
    for (const x of of) expect(Math.abs(x.td - calm.td), x.arm).toBeLessThan(0.15);
  }, 60000);
});
