import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CT } from "@/lib/rebuild/nba/play/court";
import { ParkGame } from "./game";
import { afterOne, NO_ROW, ONE, oneMan, oneSetup, riseOf } from "./one";
import { STAND } from "./stand";
import { testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

const you = testSquad()[0]!;
function play(number: number, seed: number, kind: "good" | "average" = "good") {
  const g = new ParkGame(oneSetup(you, number, seed));
  const t = new ParkThumb(g, makeRng(seed + 1), kind);
  let [dead, longest, steps] = [0, 0, 0];
  for (; steps < 60 * 60 * 6 && !g.over; steps++) {
    t.press();
    g.step();
    dead = g.checking || g.sim.park!.run || g.sim.phase !== "live" ? dead + 1 : 0;
    longest = Math.max(longest, dead);
  }
  return { g, longest, steps };
}

describe("one on one at the Cage", () => {
  it("is him and one man, to 7 by ones and twos, and whoever is there first has won", () => {
    for (const [n, seed] of [[1, 3], [5, 8], [12, 21]] as const) {
      const { g } = play(n, seed);
      expect(g.over).toBe(true);
      expect(g.sim.ents.length).toBe(2);
      const [a, b] = g.sim.score;
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(ONE.to);
      expect(Math.max(a, b)).toBeLessThanOrEqual(ONE.to + 1);
      expect(Math.min(a, b)).toBeLessThan(ONE.to);
    }
  });
  // (New rules: after a score there is a check, where the ball used to go straight on; so three seconds, not one.)
  // (Cory, Dec 28: the check from twelve feet, caught standing, a beat, then he steps up: up to 1.1 s longer than it was.)
  it("never makes him wait long: a basket, the check up top, and it is live in about four seconds at the most", () => {
    for (let seed = 1; seed <= 6; seed++) expect(play(4, seed * 5).longest).toBeLessThanOrEqual(260);
  });
  // (New rules: it was taken back past the arc by hand.)
  it("whoever was scored on has the ball up top, checked and live: nothing is taken back after a score", () => {
    let seen = 0;
    for (const seed of [11, 12, 13]) {
      const { g } = play(3, seed);
      const ev = g.sim.events;
      ev.forEach((e, k) => {
        if (e.k !== "make") return;
        const next = ev.slice(k + 1).find((x) => x.k === "check");
        if (next?.k !== "check") return;
        seen++;
        expect(g.sim.ents[next.e]!.team).not.toBe(g.sim.ents[e.e]!.team);
      });
    }
    expect(seen).toBeGreaterThan(8);
  });
  it("a dunk is only for a man who has left the other one standing", () => {
    let seen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const g = new ParkGame(oneSetup(you, 5, seed * 7));
      const t = new ParkThumb(g, makeRng(seed), "average");
      let at = 0;
      for (let i = 0; i < 60 * 60 * 4 && !g.over; i++) {
        t.press();
        g.step();
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          // (On fire he may throw it off the glass to himself: that one is his.)
          if (e.k !== "gather" || e.kind !== "dunk" || (g.sim as unknown as { oop: boolean }).oop) continue;
          seen++;
          const [h, d] = [g.sim.ents[e.e]!, g.sim.ents.find((o) => o.i !== e.e)!];
          expect(Math.hypot(CT.rimX - h.x, CT.rimY - h.y)).toBeLessThan(STAND.dunk.from + 1);
          expect(!!d.down || d.stun > STAND.dunk.stun - 2 || Math.hypot(d.x - h.x, d.y - h.y) > STAND.dunk.gone - 1).toBe(true);
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
  it("every man does his one thing every time: who never drives never does, who only wants the rim never shoots from out there", () => {
    const shots = (number: number) => {
      const out: { kind: string }[] = [];
      for (let seed = 1; seed <= 4; seed++) {
        const { g } = play(number, seed * 11, "average");
        for (const e of g.sim.events) if (e.k === "gather" && g.sim.ents[e.e]!.team === 1) out.push({ kind: e.kind });
      }
      return out;
    };
    expect(oneMan(1).habit).toBe("shoots");
    expect(shots(1).every((s) => s.kind === "jumper")).toBe(true);
    const rim = Array.from({ length: 24 }, (_, k) => k + 1).find((n) => oneMan(n).habit === "rim")!;
    const all = shots(rim);
    expect(all.filter((s) => s.kind === "jumper").length / all.length).toBeLessThan(0.45);
  });
  it("what the end screen says of a man is true: he goes to his side, shows it first, and only the reachers reach", () => {
    const numbers = Array.from({ length: 24 }, (_, k) => k + 1);
    const watch = (number: number) => {
      const c = { had: 0, shown: 0, left: 0, right: 0, reach: 0 };
      for (let seed = 1; seed <= 4; seed++) {
        const g = new ParkGame(oneSetup(you, number, seed * 17));
        const t = new ParkThumb(g, makeRng(seed), "average");
        let [at, x, went, shown] = [0, 0, true, true];
        for (let i = 0; i < 60 * 60 * 4 && !g.over; i++) {
          t.press();
          g.step();
          const s = g.sim;
          const h = s.handler();
          const his = !!h && h.team === 1 && g.cleared && !g.checking && s.phase === "live" && !s.park!.run;
          if (his && s.park!.since === 2) (x = h.x), (went = shown = false), c.had++;
          // (From the middle of the floor, where across is across.)
          if (his && !went && Math.abs(h.x - x) > 3) (went = true), Math.abs(x - CT.rimX) < 8 && c[h.x < x ? "left" : "right"]++;
          for (; at < s.events.length; at++) {
            const e = s.events[at]!;
            if (e.k === "show" && s.ents[e.e]!.team === 1 && !shown) (shown = true), c.shown++;
            if (e.k === "reach" && s.ents[e.e]!.team === 1) c.reach++;
          }
        }
      }
      return c;
    };
    const first = (k: string) => watch(numbers.find((n) => oneMan(n).habit === k)!);
    const [l, r, f, reaches, up] = [first("left"), first("right"), first("fakes"), watch([...numbers].reverse().find((n) => oneMan(n).habit === "reaches")!), first("up")];
    expect(l.left / (l.left + l.right)).toBeGreaterThan(0.84);
    expect(r.right / (r.left + r.right)).toBeGreaterThan(0.84);
    expect(f.shown / f.had).toBeGreaterThan(0.85);
    // (Sarge: against Ghost this thumb shoots before he has got a hand out.)
    expect(reaches.reach).toBeGreaterThan(up.reach * 1.8);
  });
  it("(the rules of before, for games with friends) nobody takes it off a man who has just been scored on before he is back past the arc", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const g = new ParkGame({ ...oneSetup(you, 5, seed * 7), old: true });
      const t = new ParkThumb(g, makeRng(seed), "average");
      let [at, free] = [0, false];
      for (let i = 0; i < 60 * 60 * 4 && !g.over; i++) {
        t.press();
        const was = g.sim.park!.free;
        g.step();
        free ||= was;
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          if (e.k === "steal" && e.how === "strip") expect(was).toBe(false);
        }
      }
      expect(free).toBe(true);
    }
  });
  it("the men come in a fixed order, come back better, and never run out", () => {
    // (The same man, a round later, is better than he was.)
    for (let n = 4; n < 46; n++) expect(riseOf(n + 21)).toBeGreaterThan(riseOf(n));
    expect(oneMan(1).player.n).toBe("Pops");
    expect(new Set(Array.from({ length: 24 }, (_, k) => oneMan(k + 1).player.id)).size).toBe(24);
    expect(oneMan(60).player.n).toBeTruthy();
    // (His team's own man isn't touched.)
    expect(oneMan(5).player.a.pdf).toBeGreaterThan(oneMan(5).team.players[2]!.a.pdf);
  });
  it("a win goes on, a loss ends the row, and walking out is a loss", () => {
    let row = { ...NO_ROW, best: 2 };
    for (const s of [[7, 3], [7, 5], [8, 6]] as const) {
      const r = afterOne(row, s);
      expect(r.lost).toBeNull();
      row = r.next;
    }
    expect(row).toEqual({ won: [[7, 3], [7, 5], [8, 6]], best: 2 });
    expect(afterOne(row, [4, 7])).toEqual({ lost: [4, 7], won: row.won, next: { won: [], best: 3 } });
    expect(afterOne(row, null).next).toEqual({ won: [], best: 3 });
  });
  it("an even seed gives him the ball first: his very first game here takes one (components/park/cage-one.tsx)", () => {
    for (const seed of [0, 2, 48, 999998]) expect(new ParkGame(oneSetup(testSquad()[0]!, 1, seed)).sim.offTeam).toBe(0);
    expect(new ParkGame(oneSetup(testSquad()[0]!, 1, 7)).sim.offTeam).toBe(1);
  });
  it("a miss that rolls away is run after: whoever gets it has got to it", () => {
    let [misses, far] = [0, 0];
    for (let seed = 1; seed <= 12; seed++) {
      const g = new ParkGame(oneSetup(you, 1 + (seed % 8), seed * 13));
      const t = new ParkThumb(g, makeRng(seed + 1), "average");
      let at = 0;
      for (let k = 0; k < 60 * 60 * 5 && !g.over; k++) {
        t.press();
        const [x, y] = [g.sim.ball.x, g.sim.ball.y];
        g.step();
        for (; at < g.sim.events.length; at++) {
          const e = g.sim.events[at]!;
          if (e.k !== "reb") continue;
          misses++;
          if (Math.hypot(g.sim.ents[e.e]!.x - x, g.sim.ents[e.e]!.y - y) > 4.5) far++;
        }
      }
    }
    expect(misses).toBeGreaterThan(40);
    // (It was one in eight.)
    expect(far / misses).toBeLessThan(0.03);
  });
  it("after four minutes the next basket wins, whoever makes it: said once, kept in the save, and he has more points for it", () => {
    let seen = 0;
    for (let seed = 1; seed <= 6; seed++) {
      // (Late already, and behind: carried on twice, so what was played before is added up.)
      const late = { v: 1 as const, n: 9000, ago: ONE.last - 9000 - 600, score: [seed % 2 ? 1 : 5, seed % 2 ? 5 : 1] as [number, number], off: 0 as const, on: [true] };
      let g = ParkGame.load(oneSetup(you, 5, seed), late);
      expect(g.sudden).toBe(false);
      const t = new ParkThumb(g, makeRng(seed), "good");
      const run = (n: number) => {
        for (let k = 0; k < n && !g.over && !g.sudden; k++) t.press(), g.step();
      };
      run(1200);
      if (g.over) continue;
      expect(g.sudden).toBe(true);
      expect(g.sim.events.filter((e) => e.k === "sudden").length).toBe(1);
      const before = [...g.sim.score];
      g = ParkGame.load(oneSetup(you, 5, seed), g.save());
      const t2 = new ParkThumb(g, makeRng(seed), "good");
      for (let k = 0; k < 60 * 120 && !g.over; k++) t2.press(), g.step();
      expect(g.over).toBe(true);
      expect(g.sudden).toBe(true);
      expect(g.sim.events.filter((e) => e.k === "make").length).toBe(1);
      const [a, b] = g.sim.score;
      expect(g.winner).toBe(a > b ? 0 : 1);
      expect(Math.max(a, b)).toBe(ONE.to);
      expect(Math.min(a, b)).toBe(before[g.winner === 0 ? 1 : 0]);
      seen++;
    }
    expect(seen).toBeGreaterThan(2);
  });
});
