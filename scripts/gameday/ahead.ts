// Only for counts, nothing of it is in the game: plain basketball on a drive. Everything is off unless it is asked for.
//   AHEAD=14   a defender on the ball slides for where his man is going to the side, this many steps of a sixtieth ahead for a very good one (90); FLOOR=0.4 = what a 60 has of that, TOP=0.9 the most of it anybody has
//   HOLD=6     and holds his ground this far from the rim (feet) instead of backing up under it
//   BITE=12    a dribble move leaves him where he was for this many steps, more or fewer by handle against defense
//   LANE=2.2   a dunk needs a lane: nobody on his feet within this many feet of the way to the rim, and a run-up. Else it is a lay-up, or a shot over him
//   STILL=0.4 what is left of a move's freeze when his feet were still, and WITH=0.2 when they were going the same way (all of it when they were going the other way)
//   REL=1.6   a release counts this much more, good and bad alike (about the same for an ordinary thumb)
//   CATCH=0.1 a teammate this open (or more) who gets it from the person's man shoots at once, and it is a good look: the pass is what made it
//   PASS=0.15 thrown out of two men, what the look it finds is worth more
//   OFF=0.12  a jump shot within a second of a move that beat his man, what it is worth more
//   READS=1   he doesn't read it equally well every time. Once for each move, and once for each new push to a side, he is either fooled (all of the freeze, and he only knows where the
//             man was) or he isn't (hardly any freeze, and he slides with him). How often, against a man who handles it as an 80 does: ODDS="step,still,away,with" for a 78, and
//             LESS="..." how much less for each point he is better at staying with people. No light, no word: his body shows which.
//   FRZ=0.1   what is left of the freeze when he read it
//   LEAN=15   (with READS) when he is fooled his weight goes the wrong way first, for this many steps: until it is over he is still in front of him, and only then is he beaten
//   What beating him could be worth (with READS and LEAN), one at a time:
//   OPEN=30   he is out of it for this many steps at least, once the lean is over
//   HELP=30   nobody else comes for this many steps after it
//   CLEAR=90  for this many steps he can't bother or block a shot at the rim from behind
//   KIND=2    all three only when his feet were going the other way
//   SLIDE=1.2  quicker feet (1.04 as it is)
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import { SHOT } from "@/lib/rebuild/nba/play/shot";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const E = (k: string, d = 0) => Number(process.env[k] ?? d), A = E("AHEAD"), FLOOR = E("FLOOR", 0), HOLD = E("HOLD"), TOP = E("TOP", 1), BITE = E("BITE"), LANE = E("LANE"), P = HoopSim.prototype as any, was = P.was, readAt = P.readAt;
const c = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
if (process.env["SLIDE"]) (ARC as any).slide = Number(process.env["SLIDE"]);
export const TRIAL = " " + (["AHEAD", "FLOOR", "TOP", "HOLD", "BITE", "STILL", "WITH", "LANE", "REL", "CATCH", "PASS", "OFF", "READS", "ODDS", "LESS", "FRZ", "LEAN", "OPEN", "HELP", "CLEAR", "KIND", "SLIDE"].filter((k) => process.env[k]).map((k) => `${k.toLowerCase()} ${process.env[k]}`).join(" ") || "as it is");
const READS = E("READS"), ODDS = (process.env["ODDS"] ?? "0.2,0.48,0.87,0.22").split(",").map(Number), LESS = (process.env["LESS"] ?? "0.009,0.018,0.018,0.012").split(",").map(Number);
/** How often he was fooled by a move, and how long he was frozen then (steps), for the page. */
export const LEANS = { n: 0, froze: 0 };
const LEAN = E("LEAN");
const fooled = (s: any, h: any, d: any, what: number) => {
  let x = Math.imul((s.opts?.seed ?? s.seed ?? 0) + 7, 0x9e3779b1) ^ Math.imul(s.n + 13 * h.i, 0x85ebca6b) ^ Math.imul((s.trips ?? 0) + 3, 0xc2b2ae35); x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d); x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296 < c(ODDS[what]! - (d.pl.a.pdf - 78 - (fineOf(h.pl).hnd - 80)) * LESS[what]!, 0.01, 1);
};
/** One reading for each push: a new one when somebody else has it, when he sets off, and when he turns to the other side. */
const lost = (s: any, h: any, d: any, side: number) => {
  const o = d.__see, way = Math.abs(side) > 4 ? Math.sign(side) : 0, fresh = !o || o.h !== h.i || s.n - o.at > 240;
  if (fresh || (way && o.way !== way && s.n - o.at > 30)) d.__see = { h: h.i, at: s.n, way, out: way ? fooled(s, h, d, 0) : false }; return d.__see.out && s.n - d.__see.at >= LEAN;
};
if (A) P.was = function (this: any, lag: number) {
  const h = this.handler(), d = h ? this.ents[h.man] : null, old = was.call(this, lag); if (!h || !d || h.side === d.side || !old) return old;
  const r = rimDist(h.x, h.y); if (r > 30) return old;
  const pdf = d.pl.a.pdf, k = c(FLOOR + ((pdf - 60) / 30) * (TOP - FLOOR), 0, TOP); if (k <= 0) return old;
  // (He has gone for it: until his feet are under him again he only knows where the man was.)
  if (BITE && h.since2 < BITE + (fineOf(h.pl).hnd - pdf) * 0.35) return old;
  const [ux, uy] = [(CT.rimX - h.x) / (r || 1), (CT.rimY - h.y) / (r || 1)], side = h.vx * -uy + h.vy * ux;
  if (READS && lost(this, h, d, side)) return old;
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
if (process.env["STILL"] || READS) P.doMove = function (this: any, e: any, sx: number, sy: number, ...rest: any[]) {
  const d = this.ents[e.man], had = d?.stun ?? 0, v = d ? [d.vx, d.vy] : [0, 0]; doMove.call(this, e, sx, sy, ...rest); if (!d || d.side === e.side || d.down || d.stun <= had || (!e.mvx && !e.mvy)) return;
  if (READS) { const l = Math.hypot(e.mvx, e.mvy), go = (v[0]! * e.mvx + v[1]! * e.mvy) / l, what = go < -2 ? 2 : go > 2 ? 3 : 1, out = fooled(this, e, d, what), [ux, uy] = [CT.rimX - e.x, CT.rimY - e.y]; d.__see = { h: e.i, at: this.n, way: Math.sign(e.mvx * -uy + e.mvy * ux), out, what }; const pays = out && (!E("KIND") || what === E("KIND")); d.__won = pays ? { h: e.i, help: this.n + LEAN + E("HELP"), clear: this.n + LEAN + E("CLEAR") } : undefined; if (pays && E("OPEN")) d.stun = Math.max(d.stun, E("OPEN")); if (pays && E("HELP")) for (const o of this.ents) if (o.side === d.side && o !== d) o.late = Math.max(o.late, LEAN + E("HELP")); if (out) { LEANS.n++; LEANS.froze += d.stun; if (LEAN) { d.__due = { at: this.n + LEAN, by: d.stun, h: e.i }; d.stun = had; } } else d.__due = undefined; if (!out) d.stun = Math.max(had, Math.round(d.stun * E("FRZ", 0.1))); return; }
  const l = Math.hypot(e.mvx, e.mvy) || 1, go = (v[0]! * e.mvx + v[1]! * e.mvy) / l, good = d.pl.a.pdf - 80, k = go < -2 ? c(1 - good * 0.035, 0.45, 1) : go > 2 ? E("WITH", 0.2) : c(E("STILL", 0.4) - good * 0.012, 0.15, 1); d.stun = Math.max(had, Math.round(d.stun * k));
};
if (E("REL")) { const S = SHOT as any, k = E("REL"); S.perfect = S.perfect.map((v: number) => v * k); S.good = S.good.map((v: number) => v - (k - 1) * 0.05); S.off *= k; S.offMax *= k; }
const step = P.step;
if (process.env["CATCH"]) P.step = function (this: any) {
  step.call(this); const b = this.ball; if (this.phase !== "live" || b.state !== "held") return; const h = this.ents[b.holder], me = this.me?.(); if (!me || h === me || h.side !== 0 || h.team !== me.team || h.from !== me.i || h.act !== "idle" || h.caught > 3) return;
  if (this.park && !this.park.clear) return; if (this.openness(h) >= E("CATCH")) this.gather(h, true);
};
if (E("PASS") || E("OFF")) {
  const st = P.step, rd = P.readAt;
  P.step = function (this: any) {
    st.call(this); const n0 = this.__read ?? 0; this.__read = this.events.length; const me = this.me?.(); if (!me) return;
    for (let i = n0; i < this.events.length; i++) { const e = this.events[i]; if (e.k === "pass" && e.e === me.i && this.ents.filter((d: any) => d.side !== me.side && !d.down && Math.hypot(d.x - me.x, d.y - me.y) < 7).length > 1) this.__out = { to: e.to, n: this.n }; if (e.k === "move" && e.e === me.i) this.__off = e.beat >= 12 ? this.n : -999; }
  };
  P.readAt = function (this: any, e: any, ...rest: any[]) {
    const r = rd.call(this, e, ...rest), o = this.__out; if (E("PASS") && o && o.to === e.i && this.n - o.n < 110) r.base = c(r.base + E("PASS"), 0.01, 0.985);
    if (E("OFF") && r.kind === "jumper" && e === this.me?.() && this.n - (this.__off ?? -999) < 60) r.base = c(r.base + E("OFF"), 0.01, 0.985); return r;
  };
}
if (LEAN && READS) {
  const st = P.step;
  P.step = function (this: any) {
    st.call(this); for (const d of this.ents) { const u = d.__due; if (!u) continue; const h = this.handler(); if (!h || h.i !== u.h || h.side === d.side || d.down) d.__due = undefined; else if (this.n >= u.at) (d.stun = Math.max(d.stun, u.by)), (d.__due = undefined); }
  };
}
if (E("HELP")) {
  const st = P.step;
  P.step = function (this: any) { const h = this.handler(), w = h ? this.ents[h.man]?.__won : null, mem = this.park?.mem; if (w && mem && w.h === h.i && this.n < w.help) for (const m of mem) if (m.helpFor === h.i) m.helpAt = Math.max(m.helpAt, w.help); st.call(this); };
}
if (E("CLEAR")) {
  // (He isn't there, as far as this shot goes: only from behind, only near the rim.)
  const past = (s: any, e: any) => { const d = s.ents[e.man], w = d?.__won; return w && w.h === e.i && s.n < w.clear && rimDist(e.x, e.y) < 9 && rimDist(d.x, d.y) > rimDist(e.x, e.y) - 0.3 ? d : null; };
  for (const f of ["readAt", "openness"]) { const was0 = P[f]; P[f] = function (this: any, e: any, ...rest: any[]) { const d = past(this, e); if (!d || d.down) return was0.call(this, e, ...rest); d.down = 1; try { return was0.call(this, e, ...rest); } finally { d.down = 0; } }; }
  const st = P.step; P.step = function (this: any) { const h = this.ents.find((e: any) => e.shot); const d = h ? past(this, h) : null; if (d) d.react = -1; st.call(this); };
}
