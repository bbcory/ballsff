/** The camera of free football while one ball is thrown to one man. Pure, so that how long the ball can be seen can be measured (scripts/air/see.ts). */
import { parkField } from "@/lib/park/field";
import { FIELD_W } from "@/lib/rebuild/play/design";
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";
import { YouThrow } from "@/lib/rebuild/play/you-throw";
import { YouCover } from "@/lib/rebuild/play/you-cover";
import { leapShot } from "./air-leap";
import { feelOf, LOOKS } from "./feel";
import type { CamWant } from "./stage3d";

/** How far the camera drops back at most, how far behind the ball it stays and how much farther for a high one, how much it rises, how high it looks. */
const FAR = { most: 45, over: 6, extra: 4, rise: 1.6, up: 0.12, look: 5.5, side: 0.45, wide: 0.45, wmost: 9, glide: 45 };
/**
 * The same, calmer (off; for whoever gets dizzy from it): he is farther away all the time he runs, so that nothing rushes back as the ball is thrown, and the camera
 * takes its time. The ball is seen as long.
 */
export const CALM = { on: false, back: 13.5, height: 6.1, most: 9.5, over: 7, speed: 4.2 };
/** He covers: the ball comes at him over everybody. How far back, how high, how much it looks up after the ball: never so much that his own feet leave the picture. */
export const COVER = { back: 13.5, height: 6, look: .55, most: 4.6 };
/**
 * TWO ON TWO, while the quarterback has it: from behind and above him, so that he, both receivers and both corners are in it, more toward the person's side. As the ball leaves his hand it goes
 * to the man on the thumb (`airShot`), and if the ball is for the other one, to that one.
 */
export const PASSING = { back: 11.5, height: 8.4, ahead: 13, aside: 0.12, from: -8, follow: 0.16, most: 2.5 } as const;
function behindHim(s: TwoOnTwo): CamWant {
  const q = s.qb, m = s.me, deep = Math.max(0, Math.min(PASSING.most, m.y * PASSING.follow));
  return { fx: q.x + (m.x - q.x) * PASSING.aside, fy: Math.min(q.y + 0.6, PASSING.from + deep), back: PASSING.back, height: PASSING.height, ahead: PASSING.ahead, speed: 4, orbit: 0, round: 2.2, flip: false, lift: 0, pan: 1 };
}
/** So far off the middle the man on the thumb may be, and so much farther back it goes at most (yards). */
const CHASE = { his: 12, most: 14 } as const;
/** One of theirs runs with it: both are in the picture, in the middle, clear of the buttons, whoever is nearer to us; and brought down it stays where they lie. */
function chase(s: YouCover): CamWant {
  const m = s.me, r = s.wr, at = s.fell, y = at ? at.y : Math.max(r.y, m.y - 1);
  // (Right across the field from him: farther back, and he himself never leaves the picture, he is on the thumb.)
  const x = at ? at.x : Math.max(m.x - CHASE.his, Math.min(m.x + CHASE.his, (m.x + r.x * 2) / 3)), wide = at ? 0 : Math.min(CHASE.most, Math.abs(m.x - r.x) * 0.5 + Math.max(0, r.y - m.y - 2) * 0.25);
  return { fx: x, fy: y, back: 11.5 + wide, height: 6.8 + wide * 0.25, ahead: 6, speed: 7, orbit: Math.PI, round: 2.2, flip: false, lift: 0, pan: 1, lookUp: 0 };
}
/** He covers: from behind him, at the passer, who is to be read. Whoever has got past him comes toward us: it goes back with that one. */
function facing(s: YouCover): CamWant {
  if (s.carry && s.wr !== s.me) return chase(s);
  const m = s.me, r = s.end ? s.wr : s.his, past = Math.max(0, Math.min(11, Math.max(r.y, s.his.y) - m.y - 1)), b = s.flying ? s.free.ball : null;
  // (The ball is on its way, or somebody has it: he stands in the middle and farther off, clear of the buttons.)
  const his = s.gone0 ? 0.72 : 1, off = s.gone0 ? 9.5 : 13;
  return { fx: m.x * his + s.qb.x * (1 - his), fy: m.y, back: off + past, height: 6.2 + past * 0.18, ahead: 9, speed: 7, orbit: Math.PI, round: 2.2, flip: false, lift: 0, pan: 1, lookUp: b ? Math.min(4, 0.5 + Math.max(0, b.z - 3) * 0.5) : 0 };
}
/** The ball is for his mate, or he runs with it: so far off the middle of the picture at most (yards), so that he is in its middle third, upright too. */
const RUNS = { off: 2 } as const;
/** The ball is for his mate: that one, with the man on the thumb still in the picture, so that he can go and help. */
function theirs(s: TwoOnTwo): CamWant {
  const m = s.forWhom, me = s.me, wide = Math.min(6, Math.hypot(m.x - me.x, m.y - me.y) * 0.2);
  // (He has it: he is what is to be seen, in the middle. The other one across the field no longer pulls it off him.)
  const pull = (me.x - m.x) * 0.28, most = RUNS.off, off = Math.max(-most, Math.min(most, pull));
  return { fx: m.x + off, fy: Math.min(m.y, m.y * 0.8 + me.y * 0.2), back: 12 + wide, height: 6.8 + wide * 0.3, ahead: 6, speed: 7, orbit: 0, round: 2.2, flip: false, lift: 0, pan: 1 };
}
/**
 * The beat after a play: the camera goes over to the two of them, who won it and who lost it, far enough back for both (no turn: it keeps the side it looks
 * from, and glides as it always does).
 */
function beatShot(s: AirPractice, base: CamWant): CamWant {
  if (!s.beating) return base;
  const p = s.beatPair, w = p.won ? s.byId.get(p.won) : undefined, l = p.lost ? s.byId.get(p.lost) : undefined, a = w ?? l, b = l ?? w;
  if (!a || !b) return base;
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y), back = Math.max(6.5, Math.min(30, 4.5 + dx * 1.3 + dy * 0.5));
  // (The nearer of the two to the camera, whichever way it looks.)
  const fy = Math.cos(base.orbit ?? 0) >= 0 ? Math.min(a.y, b.y) : Math.max(a.y, b.y);
  return { ...base, fx: (a.x + b.x) / 2, fy, back, height: 3.1 + back * 0.17, ahead: dy / 2 + 1.5, lookUp: 0, speed: 4, pan: 1 };
}
/** Behind him and wide enough to run. With the ball on its way: farther back and higher the higher it is, so that the ball and he are both in the picture. */
export function airShot(s: AirPractice): CamWant {
  if (s instanceof YouCover) return facing(s);
  // (Until the ball is gone: the arm comes through in the last tenth of his wind-up.)
  if (s instanceof TwoOnTwo && (s.gone0 || s.thrownAway)) return behindHim(s);
  // (It was he himself who threw: a moment more, or he never sees his own throw.)
  if (s instanceof YouThrow && s.justThrew) return behindHim(s);
  if (s instanceof TwoOnTwo && s.forWhom !== s.me) return theirs(s);
  const m = s.me, w = s.free, b = w.ball, up = b && s.flying ? b : null;
  const flip = s.mode === "corner";
  const calm = CALM.on && !flip;
  // He covers: it looks back at the passer, and turns with them at the end of the field.
  const back = { orbit: -s.heading - Math.PI, round: 2.2, flip: false, lift: 0, pan: 1 };
  if (!up && flip) return { fx: m.x, fy: m.y, back: COVER.back - 1.2, height: COVER.height - 0.4, ahead: 7, speed: 7, ...back };
  if (flip) return { fx: m.x * 0.8 + up!.x * 0.2, fy: m.y, back: COVER.back, height: COVER.height, ahead: 6, speed: 7, ...back, lookUp: Math.min(COVER.most, 0.6 + Math.max(0, up!.z - 3) * COVER.look) };
  // Always along the way he runs: up the field, or back again after the turn at its end.
  const [dx, dy] = [Math.sin(s.heading), Math.cos(s.heading)], round = { orbit: -s.heading, round: 2.2, flip: false, lift: 0, pan: 1 };
  if (!up && calm) return { fx: m.x, fy: m.y, back: CALM.back, height: CALM.height, ahead: 7, speed: CALM.speed, lookUp: 0.8, ...round };
  if (!up) return { fx: m.x, fy: m.y, back: 8.6, height: 4.8, ahead: 7, speed: 7, ...round };
  // It comes from behind him: the camera drops back as it leaves the hand, until it has the ball in front of it too, and rides in with it. He runs in the lower
  // half of the picture, small and then bigger, and it comes down through the upper one.
  const [bx, by] = [up.x - m.x, up.y - m.y], behind = Math.max(0, -(bx * dx + by * dy)), aside = bx * dy - by * dx;
  const more = Math.max(0, Math.min(FAR.most, behind + FAR.over + Math.min(FAR.extra, Math.max(0, behind - 10)) + Math.max(0, up.z - 4) * FAR.rise - 9)), high = Math.max(0, up.z - 3);
  const at = (side: number, back: number) => ({ fx: m.x + dy * aside * side - dx * back, fy: m.y - dx * aside * side - dy * back });
  if (calm) {
    const far = Math.max(0, Math.min(CALM.most, behind + CALM.over + Math.max(0, up.z - 4) * FAR.rise - CALM.back));
    return { ...at(0.25, far), back: CALM.back, height: CALM.height + far * 0.08, ahead: 6 + far, speed: CALM.speed, lookUp: Math.min(FAR.look, 0.8 + high * 0.6), ...round };
  }
  const wide = Math.min(FAR.wmost, Math.max(0, Math.abs(aside) - 3) * FAR.wide);
  return { ...at(FAR.side, more), back: 9 + wide, height: 5 + wide * 0.35 + more * FAR.up, ahead: 6 + more, speed: 7, lookUp: Math.min(FAR.look, 0.8 + high * 0.6), ...round };
}

/** Mossed: so long after the touch the camera stays with both (seconds), this share of the way to the one who lost it, so much farther off, and only while he is this near (yards). */
const BESIDE = { for: 0.6, toHim: 0.6, back: 1.5, far: 7 } as const;
/** He runs with it and the corner is after him, this near (yards): so much farther off, at this pace, so that the one behind him is in the picture down to his feet. */
const AFTER = { near: 6, back: 1.8, pace: 5 } as const;
/** He covers and his man gets past him, towards the camera: from so many yards on it goes back with that man, at most so far. (Farther than that he is beaten, and the camera stays with its own.) */
const PAST = { from: 5, most: 10 } as const;
/** Whatever asks for it, the look from the side never swings faster than this (radians a second). */
const SWING = (80 * Math.PI) / 180;
/**
 * The camera of the practice: the shot above, and round him while he is in the air (air-leap.ts). The two swings are kept apart: the turn at the end of the field has to be
 * followed at once, the look from the side goes out and comes back gently.
 */
/** He has scored and stays there: so far round to his front the camera comes (radians), in so long (seconds), and so much nearer (yards). His face and his dance are seen. */
const SCORED = { round: (150 * Math.PI) / 180, in: 0.8, near: 2.2, /** The end zone is so deep, and the camera stays this far before its end (behind it are people, or a fence). */ deep: 10, before: 0.7 } as const;
export class AirCam {
  private scored = 0;
  private lean = 0;
  /** Tight feels: what the shot wants besides being where he is (yards), as far as it has come. */
  private aside: [number, number] = [0, 0];
  private room = 0;
  /** Whose place that is counted from, and where he was: in the same down it can become another man (he throws, and is the one it goes to). */
  private from: { s: AirPractice; id: string; x: number; y: number } | null = null;
  shot(s: AirPractice, dt: number, cut = false, /** A new line-up comes after this one, with a cut: the camera needn't find its way back. */ fresh = false): CamWant {
    const want = this.follow(s, dt, cut);
    this.scored = cut || !fresh || (s instanceof TwoOnTwo && s.forWhom !== s.me) || s.carry?.over !== "touchdown" || (s.mode === "corner" && s.free.held !== s.me.id) ? 0 : Math.min(1, this.scored + dt / SCORED.in);
    if (!this.scored) return want;
    // (Soon off and softly there: most of the dance is to be seen from the front.)
    // (Round by the inside of the field: outside there are people, or a fence.)
    const v = this.scored ** 0.75, u = v * v * (3 - 2 * v), way = s.mode === "corner" ? -s.way : s.way, side = (s.me.x > FIELD_W / 2 ? -1 : 1) * way;
    // (Only as far round as there is room in front of him: scored deep in the end zone, it stays more beside him.)
    const back = (want.back ?? 9) - SCORED.near * u, f = parkField(), end = (way > 0 ? (f ? f.from + f.len : 100) + SCORED.deep : (f ? f.from : 0) - SCORED.deep) - s.o.los, room = (end - s.me.y) * way - SCORED.before, most = Math.min(SCORED.round, Math.acos(Math.max(-1, Math.min(1, -room / back))));
    return { ...want, back, orbit: (want.orbit ?? 0) + side * most * u, round: 30 };
  }
  private follow(s: AirPractice, dt: number, cut: boolean): CamWant {
    const base = beatShot(s, airShot(s)), slow = base.round ?? 2.2, look = LOOKS[feelOf(s)];
    // (The look from the side is a receiver's. Who covers in TWO ON TWO keeps the passer before him, also in the air: swung round, he himself was out of the picture.)
    let want = s instanceof YouCover || s.beating ? base : leapShot(s, base);
    if (look) {
      // (It is where he is, at once; only what the ball asks for on top comes at the pace it always had. Trailing him, he slips about in the picture as if on ice.)
      // (Taken over a corner who goes down for it: for a moment the camera waits between the two, a little farther off, so that he is seen falling away.)
      const lost = s.end?.over && s.cb && (s.cb.down > 0 || s.cb.contact?.after === "down") && s.t - s.endAt < BESIDE.for && Math.hypot(s.cb.x - s.me.x, s.cb.y - s.me.y) < BESIDE.far ? s.cb : null;
      if (lost) want = { ...want, fx: want.fx + (lost.x - s.me.x) * BESIDE.toHim, fy: want.fy + (lost.y - s.me.y) * BESIDE.toHim, back: want.back + BESIDE.back };
      const chased = s.carry && !s.carry.over && s.cb && Math.hypot(s.cb.x - s.me.x, s.cb.y - s.me.y) < AFTER.near;
      const past = s.mode !== "corner" || !s.wr ? 0 : Math.max(0, Math.min(PAST.most, (s.wr.x - s.me.x) * Math.sin(s.heading) + (s.wr.y - s.me.y) * Math.cos(s.heading) - PAST.from));
      this.room = cut ? 0 : this.room + ((chased ? AFTER.back : past) - this.room) * (1 - Math.exp(-AFTER.pace * dt));
      want = { ...want, back: want.back + this.room };
      const m = s.me, to = [want.fx - m.x, want.fy - m.y] as const, k = cut ? 1 : 1 - Math.exp(-base.speed * dt);
      // (Then it goes over from where it is, it doesn't jump.)
      if (this.from?.s === s && this.from.id !== m.id) this.aside = [this.aside[0] + this.from.x - m.x, this.aside[1] + this.from.y - m.y];
      this.from = { s, id: m.id, x: m.x, y: m.y };
      // (It glides: never faster than this over the grass, or the throw reads as another shot.)
      const gx = (to[0] - this.aside[0]) * k, gy = (to[1] - this.aside[1]) * k, step = Math.hypot(gx, gy), slow = cut || step <= FAR.glide * dt ? 1 : (FAR.glide * dt) / step;
      this.aside = [this.aside[0] + gx * slow, this.aside[1] + gy * slow];
      want = { ...want, fx: m.x + this.aside[0], fy: m.y + this.aside[1], speed: look.follow, orbit: want.orbit === undefined ? undefined : (base.orbit ?? 0) + (want.orbit - (base.orbit ?? 0)) * look.swing } as CamWant;
    }
    if (base.round === undefined) return want;
    const go = ((want.orbit ?? 0) - (base.orbit ?? 0) - this.lean) * (1 - Math.exp(-slow * dt)), most = SWING * (look ? look.swing : 1) * dt;
    this.lean = cut ? 0 : this.lean + Math.max(-most, Math.min(most, go));
    return { ...want, orbit: (base.orbit ?? 0) + this.lean, round: 30 };
  }
}
