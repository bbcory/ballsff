/**
 * Park football · a computer team with the ball, one down. It plays through the down's own doors only (look at a man, throw to him, throw
 * it away, slip the rusher) and, once somebody has it, the engine's own runner. It sees what a person's screen would show, a reaction
 * late, and reads it as well as its level does. Its dice are its own, never the down's.
 */
import type { Rng } from "@/lib/games/rng";
import { botRun, cpuCarry, type Ent, type PlaySim, type Ring } from "@/lib/rebuild/play/sim";
import type { ParkDown } from "../down";
import { GO_TO } from "./men";
import type { Mind, Style } from "./mind";

interface Frame {
  rings: Record<string, Ring>;
  rusher: { id: string; eta: number } | null;
}

export class FootPasser {
  private film: Frame[] = [];
  private readonly delay: number;
  private aim: { id: string; at: number } | null = null;
  private dodged = "";
  private slipAt = -1;
  /** This down he will throw one he shouldn't, if nothing comes open. */
  private readonly forces: boolean;
  private readonly giveUp: number;

  /** `need`: yards to the line that matters; `big`: this down matters more than most. */
  constructor(private mind: Mind, private style: Style, private rng: Rng, private need: number, private big: boolean) {
    this.delay = Math.round(Math.max(0.2, mind.react + rng.normal() * 0.03) * 60);
    this.forces = !style.safe && rng.next() < (1 - mind.read) * 0.5;
    this.giveUp = 3.5 + style.hold + rng.next() * 0.5;
  }

  /** Call once a step, before the down is stepped. */
  step(down: ParkDown) {
    const { sim } = down;
    if (sim.result) return;
    if (sim.phase === "run") return void (sim.o.play.kind !== "run" && !sim.scramble && sim.ball.held !== sim.qb.id ? cpuCarry(sim) : botRun(sim));
    if (sim.phase !== "live" || sim.o.play.kind !== "pass") return;
    this.film.push({ rings: { ...sim.rings }, rusher: sim.rusher });
    const old = this.film[this.film.length - 1 - this.delay];
    if (!old) return;
    this.slip(sim, old);
    if (this.aim) {
      // Pulled back on a man: when the moment comes it goes, unless he sees him covered in time.
      if (sim.t < this.aim.at) return;
      const e = sim.byId.get(this.aim.id)!;
      // (An impatient team has made up its mind: it goes, covered by then or not.)
      if (this.mind.checks && this.style.hold >= 0 && (old.rings[e.id] ?? 0) === 0 && sim.t < 3) return void (this.aim = null);
      return void sim.throwTo(e.id, 0, [0, 0], e.y > 20 ? "lob" : e.y > 6 ? "touch" : "bullet");
    }
    if (sim.t < this.mind.start + this.style.hold) return;
    const hot = !!old.rusher;
    const late = sim.t > 2.5 + this.style.hold || hot;
    const best = sim.targets.map((e) => ({ e, v: this.worth(sim, old, e, late) })).sort((a, b) => b.v - a.v)[0];
    if (best && best.v > 0 && (sim.tick % 6 === 0 || hot)) {
      this.aim = { id: best.e.id, at: sim.t + this.mind.aim + Math.abs(this.rng.normal()) * 0.06 };
      sim.lookAt(best.e.id);
      return;
    }
    if (sim.t <= this.giveUp) return;
    // Nothing came open. A careless passer throws it up anyway; the others get rid of it.
    const up = this.forces ? [...sim.targets].sort((a, b) => (old.rings[b.id] ?? 0) - (old.rings[a.id] ?? 0) || b.y - a.y)[0] : undefined;
    if (up && up.y > 3) this.aim = { id: up.id, at: sim.t + this.mind.aim };
    else sim.throwAway();
  }

  /** What a throw to this man is worth to him now; under 0, not worth it. */
  private worth(sim: PlaySim, old: Frame, e: Ent, late: boolean) {
    const m = this.mind;
    // (Sometimes he sees a ring wrong.)
    const ring = this.rng.next() < (1 - m.read) * 0.25 ? (this.rng.int(3) as Ring) : (old.rings[e.id] ?? 0);
    if (ring === 0) return -1;
    // Contested: never for a team that only throws to the open man, never far, and a patient passer waits for better first
    // (a team whose whole game is the quick throw doesn't wait).
    if (ring === 1 && (this.style.safe ? !(late && this.big) : e.y > 18 || (!late && m.far > 0.4 && this.style.hold >= 0))) return -1;
    if (e.y > this.style.deep && !(late && this.big)) return -1;
    const first = this.style.goTo && this.big ? GO_TO : sim.o.play.read;
    // Past what is needed a yard is worth less: the line is what the down is for.
    const gain = Math.min(18, Math.max(0, e.y));
    const enough = e.y >= this.need ? 2 * m.far * 4 : 0;
    return ring * 6 + gain * m.far + enough + (e.role === first ? (this.style.goTo && this.big ? 6 : m.cling + (this.style.hold < 0 ? 5 : 0)) : 0);
  }
  /** The man who comes after the count: seen a reaction late, slipped if he reads it, on time if he is good. */
  private slip(sim: PlaySim, old: Frame) {
    if (old.rusher && this.dodged !== old.rusher.id) {
      this.dodged = old.rusher.id;
      this.slipAt = this.rng.next() < this.mind.read ? Math.max(0.02, 0.11 + this.rng.normal() * (0.14 - this.mind.read * 0.09)) : -1;
    }
    const now = sim.rusher;
    if (this.slipAt > 0 && now && now.eta <= this.slipAt) {
      sim.dodge();
      this.slipAt = -1;
    }
  }
}
