/**
 * Free football's camera while he is off his feet. Behind him it shows a flat dive as shoes and a back; so for a jump
 * or a dive it comes closer and a little round to the side, so that he is seen laid out, or going up over a man, and
 * swings back when he runs again. It takes the shot there is (air-shot.ts, Football gameplay's) and gives it back
 * changed; the stage eases every number over (stage3d.ts `aim`: no cut, about a third of a second to get most of the
 * way). Pure: scripts/air/see-leap.ts measures that the ball is in the picture as long as without it.
 *
 * His stick means what it meant: it steers him on the field, not on the screen, and the swing is small enough
 * (under 25 degrees) that up on the stick is still up the picture.
 */
import type { AirPractice } from "@/lib/rebuild/play/air-practice";
import type { CamWant } from "./stage3d";

export const LEAP_CAM = {
  on: true,
  /** How much of its distance behind him is left: a jump, a dive. */
  near: { jump: 0.8, dive: 0.68 },
  /** How far round him it goes at most (radians): a jump, a dive. */
  round: { jump: 0.32, dive: 0.6 },
  /** A dive: how much lower it sits (he is on the grass, not the top of a jump). */
  low: 0.82,
  /** While the ball is still this far over his head (yards) it stays where it was: the ball comes first. */
  clear: 5.5,
  /** He covers (the camera looks back at the passer, the ball comes at it): this much of it all. None for now: with
   *  half of it a wide dive lost the ball for a tenth of a second longer than today (see-leap.ts, corner wide). */
  cover: 0,
  /** Sideways speed (yards a second) from which he is already seen from the side, and needs no swing. */
  across: 4,
};
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** How strongly it is on (0 to 1) and which way round (−1 left of him, 1 right), from what he is doing now. */
export function leapLook(s: AirPractice): { kind: "jump" | "dive"; k: number; way: number } | null {
  const m = s.me, l = m.leap;
  if (!LEAP_CAM.on || !l) return null;
  const b = s.free.ball, up = b && !s.free.held && !s.free.dead ? b : null;
  // (A ball still high above him has to stay in the picture: the nearer it is, the more the camera may come in.)
  const k = (up ? clamp(1 - (up.z - m.up - m.tall - 1) / LEAP_CAM.clear, 0, 1) : 1) * (s.mode === "corner" ? LEAP_CAM.cover : 1);
  // Round to the side he is not going to, so that he moves across the picture and not out of it; hardly at all when
  // he is already going across. Straight up the field: to the side the ball is on, else the side with more field.
  const side = Math.abs(m.vx) > 0.4 ? -Math.sign(m.vx) : up && Math.abs(up.x - m.x) > 0.3 ? Math.sign(up.x - m.x) : m.x > 26.67 ? -1 : 1;
  return { kind: l.kind, k, way: side * (1 - clamp(Math.abs(m.vx) / LEAP_CAM.across, 0, 1) * 0.7) };
}

/** The shot there is, as it should be while he is in the air. On his feet (or with it off) it is given back untouched. */
export function leapShot(s: AirPractice, base: CamWant): CamWant {
  const look = leapLook(s);
  if (!look || look.k <= 0) return base;
  const { kind, k, way } = look, C = LEAP_CAM, flip = base.flip ? -1 : 1;
  return {
    ...base,
    back: base.back * (1 - (1 - C.near[kind]) * k),
    height: base.height * (kind === "dive" ? 1 - (1 - C.low) * k : 1),
    orbit: C.round[kind] * k * way * flip,
  };
}
