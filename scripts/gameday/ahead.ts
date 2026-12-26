// Only for counts, nothing of it is in the game: plain basketball on a drive. Everything is off unless it is asked for.
//   AHEAD=14   a defender on the ball slides for where his man is going to the side, this many steps of a sixtieth ahead for a very good one (90); FLOOR=0.4 = what a 60 has of that, TOP=0.9 the most of it anybody has
//   HOLD=6     and holds his ground this far from the rim (feet) instead of backing up under it
//   BITE=12    a dribble move leaves him where he was for this many steps, more or fewer by handle against defense
//   LANE=2.2   a dunk needs a lane: nobody on his feet within this many feet of the way to the rim, and a run-up. Else it is a lay-up, or a shot over him
//   STILL=0.4 what is left of a move's freeze when his feet were still, and WITH=0.2 when they were going the same way (all of it when they were going the other way)
//   SLIDE=1.2  quicker feet (1.04 as it is)
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const E = (k: string, d = 0) => Number(process.env[k] ?? d), A = E("AHEAD"), FLOOR = E("FLOOR", 0), HOLD = E("HOLD"), TOP = E("TOP", 1), BITE = E("BITE"), LANE = E("LANE"), P = HoopSim.prototype as any, was = P.was, readAt = P.readAt;
const c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
if (process.env["SLIDE"]) (ARC as any).slide = Number(process.env["SLIDE"]);
export const TRIAL = " " + (["AHEAD", "FLOOR", "TOP", "HOLD", "BITE", "STILL", "WITH", "LANE", "SLIDE"].filter((k) => process.env[k]).map((k) => `${k.toLowerCase()} ${process.env[k]}`).join(" ") || "as it is");
if (A) P.was = function (this: any, lag: number) {
  const h = this.handler(), d = h ? this.ents[h.man] : null, old = was.call(this, lag); if (!h || !d || h.side === d.side || !old) return old;
  const r = rimDist(h.x, h.y); if (r > 30) return old;
  const pdf = d.pl.a.pdf, k = c(FLOOR + ((pdf - 60) / 30) * (TOP - FLOOR), 0, TOP); if (k <= 0) return old;
  // (He has gone for it: until his feet are under him again he only knows where the man was.)
  if (BITE && h.since2 < BITE + (fineOf(h.pl).hnd - pdf) * 0.35) return old;
  const [ux, uy] = [(CT.rimX - h.x) / (r || 1), (CT.rimY - h.y) / (r || 1)], side = h.vx * -uy + h.vy * ux;
  let [x, y] = [h.x + ((-uy * side) / 60) * A, h.y + ((ux * side) / 60) * A];
  // (His spot is about three feet nearer the rim than this: never deeper than where he holds.)
  if (HOLD) { const q = rimDist(x, y) || 1, w = Math.max(q, HOLD + 3); x = CT.rimX + ((x - CT.rimX) / q) * w; y = CT.rimY + ((y - CT.rimY) / q) * w; }
  return [old[0] * (1 - k) + x * k, old[1] * (1 - k) + y * k];
};
export function clear(s: any, e: any): boolean {
  const r = rimDist(e.x, e.y) || 1, [ux, uy] = [(CT.rimX - e.x) / r, (CT.rimY - e.y) / r];
  if (Math.hypot(e.vx, e.vy) < 6 && r > 4) return false;
  return !s.ents.some((d: any) => { if (d.side === e.side || d.down || d.stun > 0) return false; const [dx, dy] = [d.x - e.x, d.y - e.y], on = dx * ux + dy * uy; return on > 0.4 && on < r + 1.5 && Math.abs(dx * uy - dy * ux) < LANE; });
}
if (LANE) P.readAt = function (this: any, e: any, open: number, speed: number, toward: number, lob = false) {
  const r = readAt.call(this, e, open, speed, toward, lob); if (r.kind !== "dunk" || lob || clear(this, e)) return r;
  const pl = e.pl; e.pl = { ...pl, cx: { ...(pl.cx ?? {}), f: { ...fineOf(pl), vrt: 20, dnk: 20 } } }; const x = readAt.call(this, e, open, speed, toward, lob); e.pl = pl; return x;
};
const doMove = P.doMove;
if (process.env["STILL"]) P.doMove = function (this: any, e: any, sx: number, sy: number, ...rest: any[]) {
  const d = this.ents[e.man], had = d?.stun ?? 0, v = d ? [d.vx, d.vy] : [0, 0]; doMove.call(this, e, sx, sy, ...rest); if (!d || d.side === e.side || d.down || d.stun <= had || (!e.mvx && !e.mvy)) return;
  const l = Math.hypot(e.mvx, e.mvy) || 1, go = (v[0]! * e.mvx + v[1]! * e.mvy) / l, good = d.pl.a.pdf - 80, k = go < -2 ? c(1 - good * 0.035, 0.45, 1) : go > 2 ? E("WITH", 0.2) : c(E("STILL", 0.4) - good * 0.012, 0.15, 1); d.stun = Math.max(had, Math.round(d.stun * k));
};
