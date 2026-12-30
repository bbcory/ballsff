import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "../../depth";
import { newSave, rosterOf } from "../../season";
import { PASS_PLAYS, RUN_PLAYS } from "../design";
import { botStep, PlaySim } from "../sim";
import { RB, type RbTake } from "./rb";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const down = (seed: number, what?: RbTake) => {
  const off = L(6), make = (take?: object) => new PlaySim({ off, def: L(20), play: RUN_PLAYS[seed % RUN_PLAYS.length]!, look: "zone", los: 40, rng: makeRng(seed), arcade: { o: 0, d: 0 }, ...take } as never);
  const by = make().runner?.id;
  return make(what && by ? { take: { by, what } } : {});
};
const play = (s: PlaySim, each = () => {}) => {
  s.snap();
  for (let i = 0; i < 1500 && !s.result; i++) (botStep(s), s.step(), each());
  return `${s.result?.kind} ${s.result?.yards} ${s.t.toFixed(3)}`;
};
describe("in a real down", () => {
  it("Sees It First only shows: two men at most, and the down comes out the same to the hundredth", () => {
    let most = 0, some = 0;
    for (let i = 0; i < 6; i++) {
      const s = down(i, "seer"), got = play(s, () => { const h = s.hunters(); most = Math.max(most, h.length); some += h.length ? 1 : 0; });
      expect(got).toBe(play(down(i)));
    }
    expect([most, some > 0]).toEqual([RB.seer.men, true]);
  });
  it("Freight Train: he drags one man on, never faster than a walk, never longer than a second, and it always ends", () => {
    let seen = 0;
    for (let i = 0; i < 40; i++) {
      const s = down(i, "freight") as any;
      let from: number | null = null, at = 0;
      s.snap();
      for (let k = 0; k < 1500 && !s.result; k++) {
        botStep(s);
        if (s.phase === "run" && s.duel && s.duel.eta < 0.12) s.truck();
        s.step();
        const c = s.byId.get(s.o.take?.by);
        if (s.drag && from === null) (from = c.y), (at = s.t), seen++;
        if (s.drag) (s.truck(), expect(s.t - at).toBeLessThan(RB.freight.most + 0.05));
      }
      expect(s.result).toBeTruthy();
      if (from !== null) expect(s.byId.get(s.o.take.by).y - from).toBeLessThan(RB.freight.speed * RB.freight.most + 0.8);
    }
    expect(seen).toBeGreaterThan(0);
  });
  it("Freight Train asks for nothing: the stick forward carries him, letting go he is down, a tap adds a little", () => {
    const secs = (how: "none" | "push" | "tap") => {
      let sum = 0;
      for (let i = 0; i < 40; i++) {
        const s = down(i, "freight") as any;
        let on = 0;
        s.snap();
        for (let k = 0; k < 1500 && !s.result; k++) {
          if (!s.drag) botStep(s);
          else (on++, s.steerDir(0, how === "none" ? 0 : 1), how === "tap" && on % 12 === 0 && s.truck());
          s.step();
        }
        sum += on;
      }
      return sum;
    };
    const [none, push, tap] = [secs("none"), secs("push"), secs("tap")];
    expect(push).toBeGreaterThan(none * 1.3);
    expect(tap).toBeGreaterThan(push);
    expect(tap - push).toBeLessThan(push);
  });
  it("Screen Game: on a short throw to him two linemen, never more, leave with the ball; on any other down nobody does", () => {
    const far = [0, 0];
    let n = 0;
    for (let i = 0; i < 24; i++) for (const on of [0, 1]) {
      const off = L(6), by = (new PlaySim({ off, def: L(20), play: PASS_PLAYS[i % PASS_PLAYS.length]!, look: "zone", los: 40, rng: makeRng(i) } as never) as any).ents.find((e: any) => e.side === "o" && /^(RB|HB|TB)/.test(e.role))?.id, take = { by, what: "screen" as const };
      const s = new PlaySim({ off, def: L(20), play: PASS_PLAYS[i % PASS_PLAYS.length]!, look: "zone", los: 40, rng: makeRng(i), arcade: { o: 0, d: 0 }, ...(on ? { take } : {}) } as never) as any;
      const me = s.byId.get(by);
      if (!me) continue;
      s.snap();
      let threw = false, front = -9;
      for (let k = 0; k < 1500 && !s.result; k++) {
        if (!threw && s.phase === "live" && s.t > 1.2) (threw = true), s.targets.some((r: any) => r.id === me.id) && s.throwTo(me.id, 0.1);
        else if (s.phase !== "live") botStep(s);
        s.step();
        if (s.phase === "run") front = Math.max(front, ...s.ents.filter((e: any) => e.role.startsWith("OL")).map((e: any) => e.y));
        if (s.t > 8 && !s.result) break;
      }
      const out = Object.keys(s.takeMemo).filter((k) => k.startsWith("out:"));
      expect(out.length).toBeLessThanOrEqual(on ? RB.screen.men : 0);
      if (front > -9 && out.length === on * RB.screen.men) (far[on]! += front), n++;
    }
    expect(n).toBeGreaterThan(8);
    expect(far[1]).toBeGreaterThan(far[0]!);
  });
  it("nobody else's down has ghosts in it", () => { const s = down(1); play(s, () => expect(s.hunters()).toEqual([])); });
});
