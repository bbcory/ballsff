/**
 * The arcade game, once it is over: the game stops where it is, with a man who won it at the rim still up there and everybody's last speed
 * still in them. These are the same men a moment later, as the game itself would have brought them down. Only drawn; the game never sees them.
 */
import type { Ent } from "@/lib/rebuild/nba/play/sim";

export class Landing {
  readonly men: Ent[];
  private left = 0;
  private readonly peak: { jump: number; shot: number }[];
  constructor(ents: readonly Ent[]) {
    this.men = ents.map((e) => ({ ...e, vx: 0, vy: 0, shot: e.shot ? { ...e.shot } : e.shot }));
    this.peak = ents.map((e) => {
      const u = e.jump > 0 ? 1 - e.jump / 28 : 0;
      const w = e.shot ? (e.shot.t - e.shot.lift) / Math.max(1, e.shot.ideal - e.shot.lift) : 0;
      return { jump: e.z / Math.max(0.1, 4 * u * (1 - u)), shot: e.z / Math.max(0.1, 1 - (w - 1) * (w - 1)) };
    });
  }
  step(dt: number) {
    for (this.left += dt * 60; this.left >= 1; this.left--) this.men.forEach((e, i) => this.on(e, this.peak[i]!));
  }
  private on(e: Ent, peak: { jump: number; shot: number }) {
    if (e.since < 999) e.since++;
    if (e.caught < 999) e.caught++;
    if (e.stun > 0) e.stun--;
    if (e.react > 0) e.react--;
    if (e.hands > 0) e.hands--;
    const s = e.shot;
    if (s) {
      s.t++;
      const u = (s.t - s.lift) / Math.max(1, s.ideal - s.lift);
      e.z = s.kind === "ft" || u <= 0 || u >= 2 ? 0 : peak.shot * (1 - (u - 1) * (u - 1));
      if (u >= 2) {
        e.shot = null;
        e.act = "idle";
      }
    } else if (e.jump > 0) {
      const u = 1 - --e.jump / 28;
      e.z = e.jump ? Math.max(0, peak.jump * 4 * u * (1 - u)) : 0;
    } else if (e.z > 0) e.z = Math.max(0, e.z - 0.2);
  }
}
