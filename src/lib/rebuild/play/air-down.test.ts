import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { ALL_PLAYS } from "./design";
import { PlaySim, replayDown, type PlayOptions } from "./sim";

const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack, 6, 0, 3), L = [6, 20].map((t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const plays = ALL_PLAYS.filter((p) => p.kind === "pass" && !p.motion && !p.screen);
const options = (n: number, air: number | undefined, los = 40): PlayOptions => ({ off: L[0]!, def: L[1]!, play: plays[n % plays.length]!, look: "man", los, rng: makeRng(n + 1), arcade: { o: 0, d: 0 }, ...(air === undefined ? {} : { air }) });
/** One down with a person as the receiver: he runs to the ball and presses `early` seconds before the moment. */
function down(n: number, air: number | undefined, o: { early?: number; press?: boolean; los?: number } = {}) {
  const s = new PlaySim(options(n, air, o.los)), me = s.targets.find((e) => e.role === "WR1") ?? s.targets[0]!;
  s.takeOff(me.id, 1);
  s.snap();
  let up = o.press === false;
  for (let i = 0; i < 900 && !s.result; i++) {
    const b = s.free?.ball;
    if (!b) s.moveMe(0, 1);
    else {
      const left = b.aim.t - s.free!.t, dx = b.aim.x - me.x, dy = b.aim.y - 0.3 - me.y, d = Math.hypot(dx, dy) || 1, q = d < 0.12 ? 0 : Math.min(1, d / Math.max(0.1, left) / 8.6 + 0.03);
      s.moveMe((dx / d) * q, (dy / d) * q);
      if (!up && left <= 0.26 + (o.early ?? 0) && b.needs !== "feet") (up = true), b.needs === "dive" ? s.leapOut() : s.leapUp();
    }
    if (s.phase === "live" && s.t > 1.2) s.throwTo(me.id, 0, [0, 0], n % 2 ? "touch" : "lob");
    s.step();
  }
  return s;
}
const all = (s: PlaySim) => JSON.stringify([s.result, s.t, s.inputs, s.ents.map((e) => [e.x, e.y, e.vx, e.vy, e.pose]), s.ball, s.events]);

describe("free football in a real down, step 1", () => {
  it("every ball to him ends the down at the contact: he has it, the other one has it, or it is on the grass", () => {
    const kinds = new Set<string>();
    for (let n = 0; n < 30; n++) {
      const s = down(n, 1), r = s.result;
      expect(r, `down ${n}`).toBeTruthy();
      if (!s.events.some((e) => e.startsWith("throw:"))) continue;
      expect(["pass", "int", "inc"]).toContain(r!.kind);
      kinds.add(r!.kind);
      const has = s.events.some((e) => /^air:hands:.+:snap/.test(e));
      expect(r!.kind === "pass").toBe(has && s.free!.held === r!.target);
      if (r!.kind === "pass") expect(r!.yards).toBe(Math.round(s.byId.get(r!.target!)!.y));
    }
    expect(kinds.has("pass")).toBe(true);
  });
  it("the right moment is what gets it", () => {
    const got = (o: Parameters<typeof down>[2]) => Array.from({ length: 40 }, (_, n) => down(n, 1, o)).filter((s) => s.result?.kind === "pass").length;
    const right = got({});
    expect(right).toBeGreaterThan(got({ press: false }) + 8);
    expect(right).toBeGreaterThan(got({ early: 0.45 }));
  });
  it("over the goal line it is a touchdown", () => {
    const s = Array.from({ length: 30 }, (_, n) => down(n, 1, { los: 88 })).find((x) => x.result?.td);
    expect(s?.result).toMatchObject({ kind: "pass", td: true, yards: 12 });
  });
  it("from what was pressed it plays the same again", () => {
    for (let n = 0; n < 8; n++) {
      const s = down(n, 1);
      expect(s.inputs.length).toBeGreaterThan(10);
      const again = replayDown(options(n, 1), s.inputs);
      expect(again.result).toEqual(s.result);
      expect(again.events).toEqual(s.events);
    }
  });
  it("at 0, or left out, there is nothing of it: no Air, the two presses do nothing and aren't recorded", () => {
    for (let n = 0; n < 8; n++) {
      const [zero, none] = [down(n, 0), down(n, undefined)];
      expect(zero.free).toBeNull();
      expect(zero.leapUp()).toBe(false);
      expect(zero.inputs.some((i) => /^leap/.test(String(i[2])))).toBe(false);
      expect(all(zero)).toBe(all(none));
    }
  });
});
