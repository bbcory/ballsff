import { afterEach, describe, expect, it } from "vitest";
import { makeRng } from "../../games/rng";
import { setParkField } from "../../park/field";
import { L, one, play } from "../../../../scripts/air/feel";
import { dances } from "../../../../scripts/air/dance";
import { type Answer, runs } from "../../../../scripts/air/moves";
import { duel, share, type Duel } from "../../../../scripts/air/run-on";
import { AirPractice, practiceLos, RUNS } from "./air-practice";
import { type Feel, TIMED } from "./feel";

afterEach(() => setParkField(null));
describe("the catch is his own, and he runs on with it (B and C)", () => {
  it("is a duel to the end zone: straight on he is mostly caught, one cut into the corner's lunge gets him there about half the time, all of them answered more often", () => {
    for (const f of ["B", "C"] as const) {
      const [cut, straight, all] = (["good", "straight", "twice"] as const).map((c) => duel(f, 0.5, "good", c, 160).filter((d) => d.run && d.run.over !== "down")), td = (d: Duel) => d.run!.over === "touchdown";
      expect(cut!.length, f).toBeGreaterThan(70);
      expect([...cut!, ...straight!, ...all!].every((d) => d.run!.over !== null), f).toBe(true);
      // (With the corner on his feet. Over one who lies on his back he runs in: that is what such a catch is worth.)
      expect(share(straight!.filter((d) => !d.moss), td), f).toBeLessThan(0.22);
      expect(share(straight!, td), f).toBeLessThan(0.4);
      expect(share(cut!, td), f).toBeGreaterThan(0.28);
      // (Counted over all levels: 68 in B, 76 in C, lying corners included.)
      expect(share(cut!, td), f).toBeLessThan(0.85);
      expect(share(all!, td), f).toBeGreaterThan(share(cut!, td));
      // (Brought down or over the line both stand still, that is how it is drawn; and nobody is ever put somewhere else.)
      expect(Math.max(...all!.map((d) => d.still)), f).toBeLessThan(0.01);
      expect(Math.max(...all!.map((d) => d.jump)), f).toBeLessThan(0.4);
    }
  }, 30_000);
  it("over the corner is said seldom: only when he was up for it himself with his hands at it", () => {
    for (const f of ["B", "C"] as const) {
      const got = [0.2, 0.5, 0.9].flatMap((l) => duel(f, l, "good", "straight", 100)).filter((d) => d.run), over = share(got, (d) => d.end.over);
      expect(over, f).toBeGreaterThan(0.06);
      expect(over, f).toBeLessThan(0.28);
      // (And mostly that corner goes down.)
      expect(share(got.filter((d) => d.end.over), (d) => d.moss), f).toBeGreaterThan(0.6);
    }
  });
  it("a perfect one is rare: about one in five for a good thumb, half as often for a beginner", () => {
    for (const f of ["B", "C"] as const) {
      const [good, first] = (["good", "first"] as const).map((w) => share([0.3, 0.6].flatMap((l) => duel(f, l, w, "good", 120)).filter((d) => d.run), (d) => d.end.perfect));
      expect(good, f).toBeGreaterThan(0.1);
      expect(good, f).toBeLessThan(0.27);
      expect(first, f).toBeLessThan(good!);
    }
  }, 30_000);
  it("says it in the words the pictures wait for, once each; beaten by a perfect jump the corner lies there and gets up again", () => {
    let tackles = 0, tds = 0, mossed = 0;
    for (let n = 0; n < 60; n++) {
      const s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(n + 1) }, "covered", "fade", n % 2 ? 1 : -1, 0.5), m = s.me, c = s.cb!;
      s.feel = "C";
      s.snap();
      let up = false, lay = 0, said: string | null = null;
      for (let i = 0; i < 700 && !(s.end && s.ready); i++) {
        const b = s.free.ball;
        if (s.flying && b && !b.loose) {
          const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy) || 1, q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03) / d;
          if (!m.leap) s.run(d < 0.12 ? 0 : dx * q, d < 0.12 ? 0 : dy * q);
          if (!up && left <= 0.29) (up = true), s.press("jump");
        } else s.run(0, 1);
        if (c.mossed != null) said ??= c.contact?.after ?? "none";
        s.step();
        if (s.carry && c.down > 0) lay += 1 / 60;
      }
      const words = s.free.events, count = (w: string) => words.filter((e) => e === w).length;
      if (s.carry?.over === "tackled") tackles++, expect(count(`tackle:${m.id}:${c.id}`)).toBe(1);
      if (s.carry?.over === "touchdown") tds++, expect(count(`td:${m.id}`)).toBe(1);
      if (said) {
        mossed++;
        expect(said).toBe("down");
      }
      if (lay > 1.6) throw new Error(`he lies there for ${lay}`);
    }
    expect(tackles + tds).toBeGreaterThan(25);
    expect(mossed).toBeGreaterThan(0);
    expect(RUNS.stands.tackled).toBeGreaterThanOrEqual(1.4);
  });
  it("in A nothing runs on, and everything is as it was", () => {
    expect(duel("A", 0.5, "good", "straight", 12).every((d) => d.run === null)).toBe(true);
  });
  it("says how well he timed it, caught or not", () => {
    const at = (press: number) => one("alone", "deep", 4, press, 0.35, 0.5, (s) => void (s.feel = "C")).end!;
    const all = Array.from({ length: 42 }, (_, i) => at(0.12 + i * 0.01)), best = all.find((e) => e.timed === "perfect");
    expect(best).toBeTruthy();
    expect(Math.abs(best!.off)).toBeLessThanOrEqual(TIMED.perfect);
    // (The earlier the press, the more it is off to that side.)
    for (let i = 1; i < all.length; i++) if (all[i]!.timed && all[i - 1]!.timed) expect(all[i]!.off).toBeGreaterThan(all[i - 1]!.off - 0.09);
    expect(all.some((e) => e.timed === "early")).toBe(true);
    expect(all.some((e) => e.timed === "late")).toBe(true);
  });
  it("isn't brought to the ball by the game in C, in B by 0.2 yards at most, and nothing bounces off one man alone", () => {
    for (const [f, most] of [["B", 0.2], ["C", 0]] as const) {
      let brought = 0, bobbles = 0;
      for (const kind of ["deep", "fade", "shoulder", "short", "chest"] as const) for (let seed = 1; seed <= 6; seed++) for (const p of [0.4, 0.3, 0.2]) one("alone", kind, seed, p, 0.6, 0.5, (s) => {
        if (s.feel !== f) s.feel = f;
        brought = Math.max(brought, s.me.brought);
        if (s.free.events.some((e) => /:(bobble|off)$/.test(e))) bobbles++;
      });
      expect(brought, f).toBeLessThanOrEqual(most + 1e-9);
      expect(bobbles, f).toBe(0);
    }
  });
  it("runs on when he is alone too, and nobody stops him", () => {
    for (const f of ["B", "C"] as const) {
      const o = duel(f, 0.5, "good", "straight", 16, "alone").filter((d) => d.run);
      expect(o.length, f).toBeGreaterThan(12);
      expect(o.some((d) => d.run!.over === "tackled"), f).toBe(false);
    }
  });
  it("every ball of ONE ON ONE is made in one place, and he has it 20 to 30 yards from the end zone, about", () => {
    for (const f of ["B", "C"] as const) {
      const far = duel(f, 0.5, "good", "straight", 120).filter((d) => d.run).map((d) => d.far).sort((a, b) => a - b);
      expect(far[far.length >> 1], f).toBeGreaterThan(18);
      expect(far[far.length >> 1], f).toBeLessThan(28);
    }
  });
  it("a cut is worth about the same from the first moment a person can answer the lunge until shortly before he has him: too early is wasted, too late is too late", () => {
    const at = (f: Feel, t: number) => share([0.2, 0.5, 0.9].flatMap((l) => duel(f, l, "good", "good", 90, "covered", { at: t, sd: 0.004 })).filter((d) => d.run && d.run.over !== "down" && !d.moss), (d) => d.run!.over === "touchdown");
    for (const f of ["B", "C"] as const) {
      expect(at(f, 0.05), f).toBeLessThan(0.25);
      const good = [0.13, 0.2, 0.27, 0.34].map((t) => at(f, t));
      expect(Math.min(...good), f).toBeGreaterThan(0.5);
      expect(Math.max(...good), f).toBeLessThan(0.9);
      expect(at(f, 0.47), f).toBeLessThan(0.2);
    }
    for (const t of RUNS.lunge.tells) expect(t).toBeGreaterThanOrEqual(0.3);
  }, 90_000);
  it("after a touchdown the corner leaves the man who dances to the camera", () => {
    for (const f of ["B", "C"] as const) {
      const o = dances(f, 40);
      expect(o.seen, f).toBeGreaterThan(1000);
      expect(o.way, f).toBeLessThan(0.1);
      expect(o.late, f).toBeLessThan(0.03);
      // (Five yards off on the outside he may stay.)
      expect(o.end, f).toBeGreaterThan(4.5);
      expect(o.step, f).toBeLessThan(0.3);
      // (Nor does the lunge's speed stay in his legs.)
      expect(o.fast, f).toBeLessThan(1);
    }
  });
  it("the man after him, and those who make room, never want one thing in this step and another in the next and the first again", () => {
    for (const f of ["B", "C"] as const) {
      const last = new Map<object, number[]>();
      let jerks = 0;
      duel(f, 0.5, "good", "twice", 90, "covered", undefined, (s) => {
        // (`corners` is the rules' own: here only to look at.)
        for (const m of (s as unknown as { corners: { stick: number[]; leap: unknown }[] }).corners) {
          const a = last.get(m) ?? [];
          if (m.leap || !s.carry || s.carry.over) a.length = 0;
          else a.push(Math.hypot(...m.stick));
          if (a.length > 4) a.shift();
          last.set(m, a);
          // (Up, down and up again: once is a man who turns.)
          const d = a.slice(1).map((v, i) => v - a[i]!);
          if (d.length === 3 && d[0]! * d[1]! < 0 && d[1]! * d[2]! < 0 && Math.min(...d.map(Math.abs)) > 0.1) jerks++;
        }
      });
      // (One in some hundred runs is nothing anybody sees.)
      expect(jerks, f).toBeLessThanOrEqual(2);
    }
  });
});
describe("the moves after the catch (B: what everybody plays)", () => {
  it("pay for the right answer at the right moment, and never for only pressing", () => {
    for (const f of ["B"] as const) {
      const td = (how: Answer) => ((o) => o.filter((x) => x.td).length / o.length)(runs(f, how, 60).filter((x) => x.over !== "down"));
      const straight = td("straight"), read = td("read");
      expect(read, f).toBeGreaterThan(td("cut") + 0.08);
      expect(td("cut"), f).toBeGreaterThan(straight + 0.25);
      expect(td("hurdle"), f).toBeGreaterThan(straight + 0.12);
      expect(td("beginner"), f).toBeGreaterThan(straight + 0.08);
      for (const m of ["mash cuts", "mash all", "wrong", "lean"] as const) expect(td(m), `${f} ${m}`).toBeLessThan(straight + 0.12);
      expect(td("mash jump"), f).toBeLessThan(straight + 0.17);
    }
  }, 60000);
  it("over him he lands on his feet: a won hurdle never ends with himself on the ground", () => {
    for (const how of ["read", "hurdle"] as const) for (const x of runs("B", how, 60)) if (x.moves.at(-1)?.kind === "hurdle" && x.moves.at(-1)!.won) expect(x.over).not.toBe("down");
  }, 60000);
  it("are told in one thing to read: what, which way, how fast, against whom, and whether it was enough", () => {
    const seen = new Map<string, number>();
    for (const how of ["read", "wrong", "mash all", "lean", "cut"] as const) for (const x of runs("B", how, 40)) for (const m of x.moves) seen.set(`${m.kind}:${m.won}`, (seen.get(`${m.kind}:${m.won}`) ?? 0) + 1);
    for (const k of ["juke:true", "juke:false", "spin:false", "hurdle:true", "hurdle:false", "stiff:true", "stumble:true"]) expect(seen.get(k) ?? 0, k).toBeGreaterThan(0);
  }, 60000);
});
