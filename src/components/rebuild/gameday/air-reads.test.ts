import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { Man } from "@/lib/rebuild/play/air";
import { type AirMode, AirPractice, orderOf, practiceLos } from "@/lib/rebuild/play/air-practice";
import type { Feel } from "@/lib/rebuild/play/feel";
import { L, play } from "../../../../scripts/air/feel";
import { AirMan, type Shown } from "./air-men";

/** A man in the picture who does what he is told. */
function rig(m: Man): Shown {
  const r = {
    up: 0, toBall: null, heading: 0, tall: m.tall, doing: "", hand: { x: 0, y: 1, z: 0 }, taking: null as { id: string } | null, grab: null,
    show: (id: string) => ((r.doing = id), true), quit: () => ((r.doing = ""), void (r.taking = null)), frame: () => false, seek() {}, tuck() {}, waist() {},
    take: (id: string) => ((r.taking = { id }), void (r.doing = id)),
    joints: () => ({ shoulders: [[m.x, 2, -m.y], [m.x, 2, -m.y]] as [[number, number, number], [number, number, number]], chest: [m.x, 2, -m.y] as [number, number, number] }),
  };
  return r;
}
/** Ten balls with one thumb and one luck. `stage`: nobody looks; a picture that starts from nothing; one that remembers other catches. */
function run(mode: AirMode, stage: "none" | "new" | "other", feel: Feel) {
  const O = orderOf(mode), s = new AirPractice({ off: L[0]!, def: L[1]!, play, los: practiceLos(), rng: makeRng(11) }, mode, O[0]!, 1, 0.5, undefined, true), men = new Map<string, [AirMan, Shown]>(), out: string[] = [], drawn: string[] = [];
  let k = 0, up = false;
  s.feel = feel;
  s.snap();
  for (let i = 0; i < 60 * 200 && k < 10; i++) {
    const m = s.me, b = s.free.ball;
    if (s.flying && b && !b.loose) {
      const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.35 * s.way - m.y, d = Math.hypot(dx, dy) || 1, q = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03) / d;
      if (!m.leap) s.run(d < 0.15 ? 0 : dx * q, d < 0.15 ? 0 : dy * q);
      if (!up && left <= 0.31 && b.needs !== "feet") (up = true), s.press(b.needs === "dive" ? "dive" : "jump");
    } else s.run(0, s.way);
    s.step();
    if (stage !== "none")
      for (const x of s.free.men) {
        let had = men.get(x.id);
        if (!had) {
          had = [new AirMan(x.id, stage === "other" ? 2 : 0), rig(x)];
          if (stage === "other") Object.assign(had[0], { last: ["dvOver", "ctHigh", "dvAhead", "ctChest", "ctSky"], caught: ["hiRun", "twOver"], side: true });
          men.set(x.id, had);
        }
        const [a, r] = had, was = r.doing;
        a.step(r, x, s.free, 1 / 60, null, undefined, s.free.men.find((o) => o.side !== x.side) ?? null);
        if (r.doing !== was) drawn.push(r.doing);
      }
    if (i % 6 === 0) out.push([s.free.t, b?.x, b?.y, b?.z, ...s.free.men.flatMap((x) => [x.x, x.y, x.up, x.vx, x.vy])].join(" "));
    if (s.end && s.ready) out.push(s.end.kind), k++, s.again(O[k % O.length]!, { level: 0.5 }), (up = false);
  }
  return { out, drawn, k };
}

describe("the picture reads the game and never writes into it", () => {
  for (const [mode, feel] of [["covered", "A"], ["alone", "A"], ["corner", "A"], ["covered", "B"], ["corner", "B"], ["covered", "C"], ["corner", "C"]] as const)
    it(`${mode}, ${feel}: ends the same to the last place with a stage, without one, and with one that remembers other catches`, () => {
      const [none, fresh, other] = (["none", "new", "other"] as const).map((x) => run(mode, x, feel));
      expect(none!.k).toBe(10);
      expect(fresh!.out).toEqual(none!.out);
      expect(other!.out).toEqual(none!.out);
      // (And the two pictures are not the same one: it is the memory that differs.)
      expect(other!.drawn).not.toEqual(fresh!.drawn);
    });
});
