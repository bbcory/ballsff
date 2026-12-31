/**
 * Career · Basketball world — a scripted thumb for the drills, for tests and balance only. It sees what a person sees
 * and presses the same buttons. `skill` 0…1: how close it lets go to the top, how straight it steers, how soon it reacts.
 */
import type { Rng } from "@/lib/games/rng";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { Drill } from "./drills";

export class DrillThumb {
  private relAt = -1;
  private lag = 0;
  private aim = 0;
  private t = 0;
  constructor(readonly d: Drill, readonly rng: Rng, readonly skill = 0.6) {}

  press() {
    const { d, rng, skill } = this;
    if (!d.live()) {
      this.t = 0;
      this.relAt = -1;
      this.lag = Math.round(8 + (1 - skill) * 26 * rng.next());
      this.aim = rng.normal() * (1 - skill) * 0.5;
      return;
    }
    this.t++;
    const me = d.mine();
    if (me.shot && me.shot.rel < 0) {
      if (this.relAt < 0) this.relAt = Math.max(2, me.shot.ideal + Math.round(rng.normal() * (7.5 - skill * 6)));
      if (me.shot.t >= this.relAt) d.up();
      return;
    }
    this.relAt = -1;
    const toward = (x: number, y: number) => {
      const a = Math.atan2(y - me.y, x - me.x) + this.aim * 0.6;
      d.stick(Math.cos(a), Math.sin(a));
    };
    const s = d.sim;
    const foe = s.ents.find((e) => e.side !== me.side);
    if (this.t < this.lag && d.kind !== "sprint") return;
    switch (d.kind) {
      case "spot":
      case "shoot":
      case "ft":
        return d.down();
      case "vert":
        if (d.needle !== null && Math.abs(d.needle - 0.5 - this.aim * 0.35) < 0.03 && this.t > 40) d.down();
        return;
      case "lane":
        if (d.target) toward(...d.target);
        return;
      case "sprint":
        if (!d.target) {
          if (rng.next() < (1 - skill) * 0.004) d.stick(0, 1);
          this.t = 0;
          return;
        }
        if (this.t > this.lag) toward(...d.target);
        return;
      case "cones": {
        const near = s.ents.slice(1).some((c) => Math.hypot(c.x - me.x, c.y - me.y) < 6);
        if (near && rng.next() < 0.02 + skill * 0.06) d.move();
        if (d.target) toward(...d.target);
        if (rimDist(me.x, me.y) < 6) d.down();
        return;
      }
      case "last": {
        toward(CT.rimX, CT.rimY);
        if (rng.next() < 0.02 + skill * 0.04) d.move();
        const r = rimDist(me.x, me.y);
        if (r < 8 || (r < 24 && s.openness(me) > 0.3) || this.t > 200) d.down();
        return;
      }
      case "pull": {
        const r = rimDist(me.x, me.y);
        toward(CT.rimX, CT.rimY);
        if (this.t > this.lag + 25 && rng.next() < 0.03 + skill * 0.04) d.move();
        if (r < 21 && r > 8 && (s.openness(me) > 0.35 - (1 - skill) * 0.5 || r < 11 || this.t > 330)) d.down();
        return;
      }
      case "finish":
      case "post": {
        const side = foe ? Math.sign((foe.x - me.x) * (CT.rimY - me.y) - (foe.y - me.y) * (CT.rimX - me.x)) || 1 : 1;
        const a = Math.atan2(CT.rimY - me.y, CT.rimX - me.x) - side * 0.35 * skill;
        d.stick(Math.cos(a), Math.sin(a));
        if (rng.next() < 0.015 + skill * 0.03) d.move();
        if (rimDist(me.x, me.y) < 4.8 || (rimDist(me.x, me.y) < 7 && s.openness(me) > 0) || this.t > 300) d.down();
        return;
      }
      case "pnr": {
        if (!d.has()) return;
        toward(CT.rimX, CT.rimY + 6);
        if (this.t < 50) return;
        const mate = s.side(0).filter((e) => e !== me).sort((a, b) => s.openness(b) - s.openness(a))[0]!;
        if (s.openness(mate) > 0.3 - (1 - skill) * 0.5 && rng.next() < 0.03 + skill * 0.05) d.pass(mate.i);
        else if (rimDist(me.x, me.y) < 9 || (s.openness(me) > 0.4 && rng.next() < 0.05)) d.down();
        return;
      }
      case "slide":
      case "rim": {
        // Mostly hands off (his feet know the job); a poor thumb drifts, a good one leaves the floor on time.
        if (skill < 0.5 && rng.next() < 0.3) d.stick(this.aim, this.aim);
        else d.stick(0, 0);
        const sh = foe?.shot;
        if (sh && sh.rel < 0 && sh.t > 20 - skill * 12 && Math.hypot(foe.x - me.x, foe.y - me.y) < 7) d.down();
        if (d.kind === "slide" && foe && foe.mv > 0 && foe.mv < 10 && rng.next() < skill * 0.06) d.steal();
        return;
      }
      case "box": {
        const b = s.ball;
        if (b.state === "shot" || b.state === "loose") {
          const o = s.ents[1]!;
          if (b.state === "shot") toward((o.x + CT.rimX) / 2, (o.y + CT.rimY) / 2 + 1);
          else toward(b.x, b.y);
          if (b.state === "loose" && Math.hypot(b.x - me.x, b.y - me.y) < 4.4 - skill * 1.6 && b.z < 12.5 - skill * 2 && me.jump === 0 && rng.next() < 0.1 + skill * 0.4) d.down();
        }
        return;
      }
    }
  }
}
