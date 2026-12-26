// Only for counts, nothing of it is in the game: what if a defender on the ball went for where his man is going, and not for where he was a moment ago?
//   AHEAD=14: this many steps of a sixtieth ahead for a good defender (90); an 80 half of it, a 70 none, a poor one stays as he is.   SLIDE=1.2: and quicker feet (1.04 as it is).
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const A = Number(process.env["AHEAD"] ?? 0), P = HoopSim.prototype as any, was = P.was;
if (process.env["SLIDE"]) (ARC as any).slide = Number(process.env["SLIDE"]);
export const TRIAL = `${A ? ` ahead ${A}` : ""}${process.env["SLIDE"] ? ` slide ${process.env["SLIDE"]}` : ""}` || " as it is";
if (A) P.was = function (this: any, lag: number) {
  const h = this.handler(), d = h ? this.ents[h.man] : null; if (!h || !d || h.side === d.side) return was.call(this, lag);
  const k = Math.max(0, Math.min(1.3, (d.pl.a.pdf - 70) / 20)); if (!k) return was.call(this, lag);
  const at = was.call(this, lag) ?? [h.x, h.y]; return [at[0] * (1 - k) + (h.x + (h.vx * A) / 60) * k, at[1] * (1 - k) + (h.y + (h.vy * A) / 60) * k];
};
