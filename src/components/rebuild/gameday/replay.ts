/**
 * Jump In — instant replay. While a down is played the field keeps a tape: where everyone and the ball were on
 * every drawn frame, and what happened on it. Playing it back hands the 3D stage a stand-in for the down that
 * reports the taped positions, so the replay is exactly what was seen and the real down is never run again
 * or changed.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { Ent, PlaySim } from "@/lib/rebuild/play/sim";
import { planFor, type Plan } from "./replay-plan";

interface Frame {
  /** x, y, vx, vy, dir per player, in sim.ents order. */
  n: Float32Array;
  pose: Ent["pose"][];
  ball: PlaySim["ball"];
  phase: PlaySim["phase"];
  done: boolean;
  events: string[];
}

export class Tape {
  frames: Frame[] = [];
  private after = 0;
  /** When each picture was taken, seconds after the first: a phone draws thirty of them a second or sixty. */
  private times: number[] = [];
  private long = 0;
  constructor(readonly sim: PlaySim) {}

  /** Call once per drawn frame. Stops a moment after the whistle. */
  record(dt: number, events: string[]) {
    const s = this.sim;
    if (s.phase === "pre" || this.frames.length > 1500) return;
    if (s.result) {
      this.after += dt;
      if (this.after > 0.9) return;
    }
    const n = new Float32Array(s.ents.length * 5);
    s.ents.forEach((e, i) => n.set([e.x, e.y, e.vx, e.vy, e.dir], i * 5));
    if (events.some((e) => e.startsWith("ko:"))) this.koAt = this.frames.length;
    this.long += this.frames.length ? dt : 0;
    this.times.push(this.long);
    this.frames.push({ n, pose: s.ents.map((e) => e.pose), ball: { ...s.ball, air: s.ball.air ? { ...s.ball.air } : null }, phase: s.phase, done: !!s.result, events: events.filter((e) => e !== "switch") });
  }

  /** The picture the knockout is on (−1 = there wasn't one). */
  koAt = -1;

  /** New look: what is shown of it and how fast (replay-plan.ts). Made when it is asked for. */
  plan(): Plan {
    return planFor(this.frames.map((f, i) => ({ at: this.times[i]!, phase: f.phase, y: f.ball.y })), this.koAt >= 0 ? this.times[this.koAt]! : null);
  }
  /** The picture that was on at that second. */
  frameAt(at: number): number {
    let [a, b] = [0, this.times.length - 1];
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (this.times[m]! <= at) a = m;
      else b = m - 1;
    }
    return a;
  }

  /** Worth a second look? */
  get big(): boolean {
    const r = this.sim.result;
    return !!r && (arcadeOn() ? this.long > 0.35 && this.frames.length > 3 : this.frames.length > 20) && (this.koAt >= 0 || r.td || r.kind === "int" || r.kind === "fum" || r.kind === "sack" || Math.abs(r.yards) >= 12);
  }

  /** The down as it stood on frame `i`, in a shape the stage can draw. One object is reused, so the stage keeps its players. */
  private stand: PlaySim | null = null;
  private ents: Ent[] = [];
  view(i: number): PlaySim {
    const s = this.sim;
    if (!this.stand) {
      this.ents = s.ents.map((e) => Object.create(e) as Ent);
      const byId = new Map(this.ents.map((e) => [e.id, e]));
      this.stand = Object.create(s) as PlaySim;
      Object.defineProperties(this.stand, {
        ents: { value: this.ents },
        byId: { value: byId },
        userDef: { value: null },
        qb: { value: byId.get(s.qb.id) },
        ball: { value: s.ball, writable: true },
        phase: { value: s.phase, writable: true },
        result: { value: null, writable: true },
        events: { value: [] },
        // No red pressure wash over a replay.
        pressure: { value: 0 },
      });
    }
    const f = this.frames[Math.max(0, Math.min(this.frames.length - 1, Math.floor(i)))] as Frame;
    this.ents.forEach((e, k) => {
      e.x = f.n[k * 5] as number;
      e.y = f.n[k * 5 + 1] as number;
      e.vx = f.n[k * 5 + 2] as number;
      e.vy = f.n[k * 5 + 3] as number;
      e.dir = f.n[k * 5 + 4] as number;
      e.pose = f.pose[k] as Ent["pose"];
    });
    const st = this.stand as unknown as { ball: PlaySim["ball"]; phase: PlaySim["phase"]; result: PlaySim["result"] };
    st.ball = f.ball;
    st.phase = f.phase;
    st.result = f.done ? s.result : null;
    return this.stand;
  }
}
