/**
 * Free football's camera while he is off his feet. Behind him it shows a flat dive as shoes and a back; so for a jump
 * or a dive it comes closer and round to the side, so that he is seen laid out, or going up over a man, and swings
 * back when he runs again. It takes the shot there is (air-shot.ts, Football gameplay's) and gives it back changed.
 *
 * It goes by THE CONTACT (lib/rebuild/play/contact.ts): from the moment that is settled (`at`) it moves at one even
 * speed and is where it wants to be when the ball is at his hands (`t`), stays there while he lands and lies, and goes
 * back when he is on his feet. Never faster round him than SWING degrees a second: with little time it goes less far,
 * not faster. The stage eases every number it is given (stage3d.ts `aim`), which would do most of the way at once and
 * the rest late; so what is asked for runs ahead of what is wanted by just as much as the stage will lag (`lead`).
 * Until the rules fill `man.contact`, the same few things are read off his leap (`contactOf`).
 *
 * His stick means what it meant: it steers him on the field, not on the screen. Pure: scripts/air/see-leap.ts measures
 * that the ball is in the picture as long as without it, and how he is seen at the catch.
 */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import type { CamWant } from "./stage3d";

const DEG = Math.PI / 180;
export const LEAP_CAM = {
  on: true,
  /** How much of its distance behind him is left at the catch: a jump, a dive. */
  near: { jump: 0.8, dive: 0.74 },
  /** How far round him it is at the catch (radians): a jump, a dive straight ahead. */
  round: { jump: 16 * DEG, dive: 27 * DEG },
  /** A dive: how much lower it sits (he is on the grass, not the top of a jump). */
  low: 0.8,
  /** Never faster round him than this (radians a second). */
  swing: 70 * DEG,
  /** While the ball is still this far over his head (yards) it stays where it was: the ball comes first. */
  clear: 5.5,
  /** He covers (the camera looks back at the passer, the ball comes at it): none of it for now, a wide dive lost the ball there. */
  cover: 0,
  /** Sideways speed (yards a second) from which he is already seen from the side, and needs little swing. */
  across: 4,
  /** How fast the stage eases what it is given (stage3d.ts `aim`, a second): round him, and distance and height. */
  ease: { orbit: 2.2, back: 2.6 },
  /** A ball that needs a dive: the swing starts when it is thrown, and is there this long before the ball is due (seconds). */
  early: 0.15,
  /** Such a dive is seen from this far off the way he flies (radians); never more swing than `most`, never slower than `least` a second. */
  seen: 22 * DEG,
  most: 40 * DEG,
  least: 8 * DEG,
  /** And how fast it goes back from there when it is over (radians a second). */
  back: 40 * DEG,
};
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** What it needs of the contact: these are contact.ts's own names, so `man.contact` fits as it is. */
export interface LeapContact {
  /** World seconds: when it was settled, when the ball is at his hands. */
  at: number;
  t: number;
  stance: "stand" | "run" | "jump" | "dive" | "stretch";
  /** Which way he faces at `t` (0 = up the field), which way he flies if that is another (a dive), and how fast he is. */
  body: { dir: number; way?: number; speed: number };
  /** World seconds he is back on the grass (null: he never leaves it). */
  lands: number | null;
}
/** His contact as the rules wrote it; until they do, the same read off his leap and the ball. Null: on his feet, nothing coming. */
export function contactOf(s: AirPractice): LeapContact | null {
  const m = s.me, own = (m as { contact?: LeapContact | null }).contact;
  if (own) return own;
  const l = m.leap, b = s.free.ball;
  if (!l) return null;
  const v = Math.hypot(m.vx, m.vy);
  return { at: l.at, t: l.meets?.t ?? (b && !s.free.held && !s.free.dead ? b.aim.t : l.at + l.len * 0.45), stance: l.kind, body: { dir: Math.atan2(m.vx, m.vy), speed: v }, lands: l.at + l.len };
}

/**
 * A ball that needs a dive (the rules say so from the throw: `ball.needs`, a hint) gives the camera its whole flight:
 * the swing starts at the throw, slow and even, and is all the way round a little before the ball is due. The side is
 * taken once, from where the ball comes down as he sees it, and kept when the contact arrives: it never changes over
 * in the middle. If he doesn't dive there is nothing here any more and the shot there is comes back by its easing.
 */
interface Early { aim: number; due: number; /** Which side of the picture he is to fly to (1 right, -1 left). */ side: number; /** How far round it is (radians, signed) and how fast it is going there. */ got: number; rate: number; last: number; off: boolean; h: number }
const EARLY = new WeakMap<object, Early>();
function early(s: AirPractice, base: CamWant, c: LeapContact | null): Early | null {
  const b = s.free.ball, now = s.free.t, m = s.me, C = LEAP_CAM;
  let e = EARLY.get(s) ?? null;
  if (!C.on || s.mode === "corner") return null;
  const coming = !!b && s.flying && b.needs === "dive", diving = !!e && (m.leap?.kind === "dive" || (m.down > 0 && now < e.aim + 4));
  if (coming && (!e || e.aim !== b!.aim.t)) {
    // (Still out from the ball before: it goes on from where it is.)
    e = { aim: b!.aim.t, due: Math.max(now + 0.2, b!.aim.t - C.early), side: 0, got: e && now < e.aim + 2.5 ? e.got : 0, rate: 0, last: now, off: false, h: 0 };
    EARLY.set(s, e);
  }
  if (!e) return null;
  const dt = Math.max(0, Math.min(0.1, now - e.last)), h = (s as { heading?: number }).heading ?? 0;
  e.last = now;
  if (coming || (diving && s.flying)) {
    // The way he will fly, as the picture there is sees it (0 = straight away from the camera): to the ball's landing
    // while he still runs, his real flight once he is off.
    const o = base.orbit ?? 0, f = base.flip ? -1 : 1, way = diving && c ? c.body.way ?? c.body.dir : null;
    const [dx, dy] = way !== null ? [Math.sin(way), Math.cos(way)] : [b!.aim.x - m.x, b!.aim.y - m.y];
    const fly = Math.atan2(dx * f * Math.cos(o) + dy * Math.sin(o), -dx * f * Math.sin(o) + dy * Math.cos(o));
    // He is to cross the picture at `seen` to its depth: only as much swing as that still takes, toward the side he
    // flies to anyway (straight ahead: the side with more field), chosen once.
    e.side ||= Math.abs(fly) > 3 * DEG ? Math.sign(fly) : (m.x - 26.67) * f * Math.cos(o) > 0 ? 1 : -1;
    const want = e.side * clamp(C.seen - e.side * fly, 0, C.most), left = want - e.got;
    e.rate = Math.min(C.swing, Math.max(C.least, Math.abs(left) / Math.max(0.1, e.due - now)));
    e.got += Math.sign(left) * Math.min(Math.abs(left), e.rate * dt);
    e.off = false;
    return e;
  }
  e.rate = 0;
  // (Decided: it holds while he is in that dive, or lying from it.)
  if (diving) return ((e.off = false), e);
  // Over, or he never dived: back at an even pace, not all at once (the easing would make a whip of that).
  // (Not while he turns round at the end of the field: the picture is turning with him then, one thing at a time.)
  if (e.off && h === e.h) e.got = Math.sign(e.got) * Math.max(0, Math.abs(e.got) - C.back * dt);
  [e.off, e.h] = [true, h];
  return e.got ? e : null;
}

/** How far along it is (0 to 1, and how fast that grows a second), which leap, how much of it, and which way round. */
export function leapLook(s: AirPractice, c = contactOf(s), base?: CamWant): { kind: "jump" | "dive"; go: number; rate: number; k: number; way: number } | null {
  const m = s.me;
  if (!LEAP_CAM.on || !c || c.stance === "stand" || c.stance === "run") return null;
  const now = s.free.t, kind = c.stance === "jump" ? "jump" : "dive";
  // (Over once he is on his feet again and not lying: then the shot there is comes back by the stage's own easing.)
  if (c.lands !== null && now > c.lands && m.down <= 0 && !m.leap) return null;
  const span = Math.max(0.05, c.t - c.at), go = clamp((now - c.at) / span, 0, 1);
  const b = s.free.ball, up = b && !s.free.held && !s.free.dead ? b : null;
  // (A ball still high above him has to stay in the picture: the nearer it is, the more the camera may come in.)
  const k = (up ? clamp(1 - (up.z - m.up - m.tall - 1) / LEAP_CAM.clear, 0, 1) : 1) * (s.mode === "corner" ? LEAP_CAM.cover : 1);
  // Round to the side he is not going to, so that he moves across the picture and not out of it; little when he is
  // already going across. Straight away from the camera: to the side with more field. (From the contact: it stays all
  // leap.) Left and right are the picture's: the shot there is may already stand round him (he runs back down the field).
  const o = base?.orbit ?? 0, f = base?.flip ? -1 : 1, dir = c.body.way ?? c.body.dir;
  const across = (x: number, y: number) => x * f * Math.cos(o) + y * Math.sin(o);
  const vx = across(Math.sin(dir), Math.cos(dir)) * c.body.speed, mid = across(m.x - 26.67, 0);
  const side = Math.abs(vx) > 0.4 ? -Math.sign(vx) : mid > 0 ? -1 : 1;
  return { kind, go, rate: go < 1 ? 1 / span : 0, k, way: side * (1 - clamp(Math.abs(vx) / LEAP_CAM.across, 0, 1) * 0.7) };
}

/** The shot there is, as it should be while he is in the air. On his feet (or with it off) it is given back untouched. */
export function leapShot(s: AirPractice, base: CamWant): CamWant {
  const c = contactOf(s), look = leapLook(s, c, base), pre = early(s, base, c);
  const C = LEAP_CAM, eased = (base as { round?: number }).round ?? C.ease.orbit;
  if (pre) {
    // From the throw: round him only, at one even speed (and ahead by what the easing will lag). Closer and lower come with the dive itself.
    const orbit = (base.orbit ?? 0) + (pre.got + (pre.rate / eased) * Math.sign(pre.got || pre.side)) * (base.flip ? -1 : 1);
    if (pre.off) return { ...base, orbit };
    if (!look || !c || look.kind !== "dive") return { ...base, orbit };
    const lead = (r: number) => look.go + look.rate / r;
    return { ...base, back: base.back * (1 - (1 - C.near.dive) * look.k * lead(C.ease.back)), height: base.height * (1 - (1 - C.low) * look.k * lead(C.ease.back)), orbit };
  }
  if (!look || !c || look.k <= 0) return base;
  const { kind, go, rate, k, way } = look, flip = base.flip ? -1 : 1;
  // Round him at one even speed: all of it by the catch if there is time for that, else as far as the speed limit
  // lets it get by then, and the rest while he lands.
  const all = C.round[kind] * Math.abs(way), speed = Math.min(all / Math.max(0.05, c.t - c.at), C.swing);
  const now = Math.min(all, speed * Math.max(0, s.free.t - c.at));
  // (It was out to one side for a ball that asked for a dive, and he jumped: it stays on that side.)
  const had = EARLY.get(s), sign = had && had.got && s.free.t < had.aim + 2.5 ? Math.sign(had.got) : Math.sign(way);
  const round = (now + (now < all ? speed / eased : 0)) * sign * k;
  // (What is wanted now, plus what the stage's easing will lag behind while it is still moving.)
  const lead = (r: number) => go + rate / r;
  const [near, low] = [(1 - C.near[kind]) * k, kind === "dive" ? (1 - C.low) * k : 0];
  return {
    ...base,
    back: base.back * (1 - near * lead(C.ease.back)),
    height: base.height * (1 - low * lead(C.ease.back)),
    orbit: (base.orbit ?? 0) + round * flip,
  };
}
