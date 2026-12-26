/**
 * Free football in a REAL down (BB Players/CATCH.md, slice E, step 1): a person's receiver, the ball that is thrown to him and the man on him are in the Air (air.ts), from the
 * snap to the whistle; everybody else plays the down as always. sim.ts asks this file only when the down has one (PlayOptions.air 1 or more).
 *
 * STEP 1. The passer throws to him by the practice's throws, the catch is the contact, the whistle goes there: caught is a gain to where he caught it, taken by the other one is
 * a pick on the spot, on the grass is incomplete. The man on him only runs with him, by today's coverage; he has a body and hands, no leap.
 */
import type { Rng } from "@/lib/games/rng";
import { newAir, press, stepAir, throwBall, type Air, type LeapKind, type Man } from "./air";
import { aimOf, manOf, needsOf, TALL, THROWS, type Room, type Throw } from "./air-throw";
import { FIELD_W } from "./design";
import type { Ent, PlayResult, ThrowKind } from "./sim";

/** What a passer's short word means here: each of the practice's throws where it belongs. */
const MEANS: Record<ThrowKind, readonly Throw[]> = { bullet: ["chest", "low", "chest"], touch: ["fade", "short", "wide", "fade"], lob: ["deep", "shoulder", "over", "deep"] };

export class AirDown {
  readonly air: Air;
  readonly me: Man;
  foe: Man | null = null;
  /** The ball is thrown to him. */
  thrown: Throw | null = null;
  private readonly room: Room;
  private seen = 0;
  private at = 0;

  /** `path`: the called route, for when the thumb is off (route help). Null: his feet are his alone, thumb off he stops. */
  constructor(private readonly ents: Ent[], me: Ent, private readonly los: number, private readonly path: readonly (readonly [number, number])[] | null, private readonly sits = false) {
    this.me = manOf(me);
    [this.me.vx, this.me.vy] = [me.vx, me.vy];
    // (To the back of the end zone.)
    this.room = { left: 0, right: FIELD_W, far: 110 - los };
    this.air = newAir([this.me], { ...this.room, near: -14 });
    this.guard(me.x, me.y);
  }
  /** Who is on him: his own man, else whoever is nearest to where it matters. */
  private guard(x: number, y: number) {
    const near = (e: Ent) => Math.hypot(e.x - x, e.y - y) - (e.man === this.me.id ? 6 : 0);
    const d = this.ents.filter((e) => e.side === "d" && e.pose !== "rush").sort((a, b) => near(a) - near(b))[0];
    if (!d || near(d) > 12) return;
    if (this.foe?.id !== d.id) this.foe = Object.assign(manOf(d), { outside: true, plain: true });
    this.air.men = [this.me, this.foe!];
  }
  leap(kind: LeapKind, ago: number) {
    return press(this.air, this.me, kind, ago);
  }
  /** One step of the men and the ball. Gives back what was said in it. */
  step(stick: readonly [number, number], dt: number): string[] {
    const w = this.air, f = this.foe;
    this.me.stick = this.path && Math.hypot(...stick) < 0.15 ? this.alone(this.path) : [stick[0], stick[1]];
    if (f) {
      // (Where the coverage has him by now; looking ahead he goes on as he runs.)
      const e = this.ents.find((x) => x.id === f.id)!;
      Object.assign(f, { x: e.x, y: e.y, vx: e.vx, vy: e.vy, dir: e.dir, down: e.stun > 0 ? 0.1 : 0 });
      f.stick = [e.vx / f.top, e.vy / f.top];
    }
    stepAir(w, dt);
    const said = w.events.slice(this.seen);
    this.seen = w.events.length;
    return said;
  }
  /** The thumb is off, with route help: he goes for a ball that is thrown to him, else he runs the called route and goes on the way it ends. */
  private alone(path: readonly (readonly [number, number])[]): [number, number] {
    const m = this.me, b = this.air.ball, to = (x: number, y: number, time: number): [number, number] => {
      const [dx, dy] = [x - m.x, y - m.y], d = Math.hypot(dx, dy), k = d < 0.12 ? 0 : Math.min(1, d / Math.max(0.1, time) / m.top + 0.03) / d;
      return [dx * k, dy * k];
    };
    if (this.thrown && b) return b.loose ? to(b.x + b.vx * 0.3, b.y + b.vy * 0.3, 0.3) : to(b.aim.x, b.aim.y - 0.3, b.aim.t - this.air.t);
    while (this.at < path.length - 1 && Math.hypot(path[this.at]![0] - m.x, path[this.at]![1] - m.y) < 1) this.at++;
    const p = path[this.at];
    // (At its end he sits down there, or goes on the way he runs.)
    const v = Math.hypot(m.vx, m.vy);
    if (!p) return this.sits || v < 1 ? [0, 0] : [m.vx / v, m.vy / v];
    if (this.at === path.length - 1 && Math.hypot(p[0] - m.x, p[1] - m.y) < 1) this.at = path.length;
    return to(p[0], p[1], 0);
  }
  /** He throws it to him. Where it goes and how long it takes, for everybody who asks the down where the ball is going. */
  throwTo(kind: ThrowKind, from: { x: number; y: number }, rng: Rng) {
    const m = this.me, list = MEANS[kind];
    this.thrown = list[Math.min(list.length - 1, Math.floor(rng.next() * list.length))]!;
    const k = THROWS[this.thrown], to = aimOf(this.air, m, this.thrown, { way: 1, room: this.room, corner: true });
    throwBall(this.air, { x: from.x, y: from.y + 0.4, z: TALL * 0.95 }, to, k.air);
    this.air.ball!.needs = needsOf(this.thrown, to.z, m.tall);
    this.guard(to.x, to.y);
    return { x: to.x, y: to.y, dur: k.air, peak: 2 + k.air * 2 };
  }
  /** Is it over: he has it, the other one has it, or it is on the grass. By what has happened, never by what is announced. */
  over(airYards: number): PlayResult | null {
    const w = this.air, m = this.me, f = this.foe;
    if (!this.thrown || (!w.held && !w.dead)) return null;
    const base = { yards: 0, air: airYards, target: m.id, td: false };
    if (w.held === m.id) {
      const td = this.los + m.y >= 100;
      return { ...base, kind: "pass", yards: td ? 100 - this.los : Math.round(m.y), td, note: td ? "Touchdown" : "Caught" };
    }
    const name = this.ents.find((e) => e.id === f?.id)?.p.n;
    if (w.held) return { ...base, kind: "int", by: w.held, ret: 0, note: `Intercepted by ${name}` };
    const his = !!f && w.events.some((e) => e === `hands:${f.id}:swat`);
    return { ...base, kind: "inc", ...(his ? { by: f!.id } : {}), note: his ? `Knocked away by ${name}` : "Incomplete" };
  }
}
