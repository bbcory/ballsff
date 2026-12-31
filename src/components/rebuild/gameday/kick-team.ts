/**
 * A kick by hand, the kicking team's side: who does which move, where each of them starts, and where the ball is from the moment the thumb's pull is real until the foot meets it. One clock for all of it
 * (scripts/athlete/football/pk_kicking.py makes the moves by the same one). A picture only: what becomes of the kick is decided elsewhere.
 */

/** The foot is on the ball this long after the pull is real (seconds), in every kick. */
export const FOOT_AT = 1.1;
export type TeamKick = "fg" | "xp" | "punt" | "kickoff" | "onside";
export type KickWay = "far" | "high" | "pin" | "deep" | "squib";
type Spot = readonly [left: number, ahead: number];
/** From where the kicker stands at the start to the ball he meets, in his own heights: to his left, ahead. And how high it is then. */
const MEETS: Record<"place" | "punt" | "tee", { at: Spot; high: number }> = { place: { at: [-0.6, 1.2], high: 0.07 }, punt: { at: [-0.075, 1.5], high: 0.31 }, tee: { at: [-0.75, 2.55], high: 0.1 } };
/** The holder: the spot from where he kneels, and when he has the ball and when it stands (frames of his move, 30 a second). */
const HOLDER = { spot: [0.17, 0.31] as Spot, hands: [-0.09, 0.43, 0.27] as const, has: 12 / 30, down: 20 / 30 };
/** The long snap leaves the center's hands. The punter lets go of the ball. */
const SNAPPED = 2 / 30, DROPPED = 24 / 30;
const kindOf = (k: TeamKick): keyof typeof MEETS => (k === "punt" ? "punt" : k === "fg" || k === "xp" ? "place" : "tee");

/** The kicker's move. A long field goal takes all he has, an extra point half a swing. */
export function kickerMove(kick: TeamKick, way: KickWay | undefined, yards: number): string {
  if (kick === "xp") return "kkRunShort";
  if (kick === "fg") return yards >= 45 ? "kkRunFar" : yards < 30 ? "kkRunShort" : "kkRun";
  if (kick === "punt") return way === "high" ? "kkSky" : way === "pin" ? "kkCorner" : "kkBoom";
  if (kick === "onside") return "kkDribbler";
  return way === "squib" ? "kkSquib" : "kkOff";
}
/** What the others do from the pull on: the center (not on a punt: there the ball is back already) and the holder. */
export const othersMoves = (kick: TeamKick): { center?: string; holder?: string } => (kindOf(kick) === "place" ? { center: "kkSnap", holder: "kkPlace" } : {});

/** A blocked one: the ball is on his hand this long after the foot, and that hand is up this long after he starts for it (seconds). */
export const BLOCK_AT = 0.3, REACH_AT = 12 / 30;
/** Where his hand meets it: to his left, ahead, how high (his heights). */
export const REACHES = [0.09, 0.2, 1.13] as const;
/** The ball after a foot and into a hand: `t` seconds after the foot. From the foot in a flat line up to `hand`, off it back over the spot, down, and it rolls out. (Field: right, up the field, height.) */
export function blockedBall(t: number, foot: readonly [number, number, number], hand: readonly [number, number, number]): [number, number, number] {
  const u = Math.min(1, t / BLOCK_AT);
  if (u < 1) return [foot[0] + (hand[0] - foot[0]) * u, foot[1] + (hand[1] - foot[1]) * u, foot[2] + (hand[2] - foot[2]) * Math.sin((u * Math.PI) / 2)];
  // (Off his palm: up a little, back towards the kicker and to the side; two hops, each lower, and slower every time.)
  const s = t - BLOCK_AT, up = 3.4, g = 17, low = 0.17, fall = (up + Math.sqrt(up * up + 2 * g * (hand[2] - low))) / g;
  let z: number, far = Math.min(s, fall) * 5.2;
  if (s < fall) z = hand[2] + up * s - (g * s * s) / 2;
  else {
    const hops = [0.62, 0.4, 0.22];
    let left = s - fall, v = 3.6;
    z = low;
    for (const h of hops) {
      if (left <= h) { const k = left / h; z = low + h * h * (g / 2) * k * (1 - k); far += left * v; left = 0; break; }
      (far += h * v), (left -= h), (v *= 0.6);
    }
    far += (v / 2.5) * (1 - Math.exp(-2.5 * left));
  }
  // (Well to the side: straight back it rolled through the kicker and the man who held it for him.)
  return [hand[0] + far * 0.8, hand[1] - far * 0.72, z];
}

/** Their end man on the side it falls to comes round the line and has it in his hands this long after the foot (seconds); from then on the screen stays for `HAS_IT` more. */
export const PICKED_AT = 2, HAS_IT = 1.1, PICKER = "DL6";
/**
 * Where he is on his way there, `t` seconds after the foot (he sets off with the snap, before it): round the outside of the line, then straight to the ball.
 * From where he stood to `to`, even all the way, and which way he runs (yards a second).
 */
export function comesFor(t: number, from: Spot2, to: Spot2, starts = -0.35, there = PICKED_AT - 0.3): { x: number; y: number; vx: number; vy: number } {
  const side = from[0] >= to[0] ? 1 : -1, bend: Spot2 = [from[0] + side * 1.5, from[1] - 2.2];
  const a = Math.hypot(bend[0] - from[0], bend[1] - from[1]), b = Math.hypot(to[0] - bend[0], to[1] - bend[1]), pace = (a + b) / (there - starts);
  const gone = Math.max(0, Math.min(a + b, (t - starts) * pace)), first = gone < a, [p, q, k, l] = first ? [from, bend, gone, a] : [bend, to, gone - a, b];
  const moving = gone > 0 && gone < a + b ? pace : 0, u = l ? k / l : 1;
  return { x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, vx: l ? ((q[0] - p[0]) / l) * moving : 0, vy: l ? ((q[1] - p[1]) / l) * moving : 0 };
}
type Spot2 = readonly [number, number];

/** What they make of it: the kicker, his holder, a man or two of the line. `big`: it counted for a lot (not an ordinary extra point). Never the same all day, always the same on every phone. */
export function afterKick(good: boolean, big: boolean, n: number): [id: string, move: string][] {
  const of = <T,>(l: readonly T[], k: number): T => l[(((Math.round(n) * 7 + k) % l.length) + l.length) % l.length]!;
  if (!good) return [["K", of(["kkMissed", "kkMissed", "idKnees"], 0)], [of(["OL2", "OL4"], 3), "frArms"]];
  if (!big) return [["K", "gsClap"]];
  // (The holder is right behind him: every other time it is the slap on the helmet, made for the two of them.)
  const slap = of([true, false], 5), all: [string, string][] = slap ? [["K", "kkPatted"], ["H", "kkPats"]] : [["K", of(["clPump", "clArms", "clRoar"], 1)], ["H", of(["gsClap", "clArms"], 2)]];
  return [...all, [of(["OL2", "OL4"], 3), "clArms"]];
}

/** Where the kicker has to stand so that his foot meets a ball at `ball` (field: to the right, up the field), for a man `tall` yards high who faces up the field. */
export function kickerSpot(kick: TeamKick, ball: Spot, tall: number): [number, number] {
  const { at } = MEETS[kindOf(kick)];
  return [ball[0] + at[0] * tall, ball[1] - at[1] * tall];
}
/** Which way the holder faces: across the field, at the ball and the kicker. (Facing up the field he knelt so near the ball that the kicking leg went through his thigh and his arm.) */
export const HOLDER_FACES = -1.2;
/** A place of his own (to his left, ahead; heights) as a step on the field (right, up). */
const his = ([l, a]: Spot, tall: number): [number, number] => [(a * Math.sin(HOLDER_FACES) - l * Math.cos(HOLDER_FACES)) * tall, (a * Math.cos(HOLDER_FACES) + l * Math.sin(HOLDER_FACES)) * tall];
/** Where the holder has to kneel, facing HOLDER_FACES, so that he sets the ball down at `ball`. */
export const holderSpot = (ball: Spot, tall: number): [number, number] => { const [x, y] = his(HOLDER.spot, tall); return [ball[0] - x, ball[1] - y]; };

/** Where the ball is, `t` seconds after the pull (field: right, up the field, height in yards), up to the foot. "hands": the punter has it, wherever his hands are; `down`: 0 in his hands … 1 on his foot. */
export type BallNow = { at: [number, number, number]; hands?: false } | { hands: true } | { hands?: false; drop: number; to: [number, number, number] };
export function ballBefore(kick: TeamKick, t: number, o: { /** Where it is kicked from. */ ball: Spot; /** Where the center has it (placekicks). */ center?: Spot; /** How tall the kicker is, and the holder. */ tall: number; holder?: number }): BallNow {
  const kind = kindOf(kick);
  if (kind === "tee") return { at: [o.ball[0], o.ball[1], 0.2] };
  if (kind === "punt") {
    if (t < DROPPED) return { hands: true };
    const u = Math.min(1, (t - DROPPED) / (FOOT_AT - DROPPED));
    // (It falls: slowly first.)
    return { drop: u * u, to: [o.ball[0], o.ball[1], MEETS.punt.high * o.tall] };
  }
  const h = o.holder ?? o.tall, knee = holderSpot(o.ball, h), at = his([HOLDER.hands[0], HOLDER.hands[2]], h), hands: [number, number, number] = [knee[0] + at[0], knee[1] + at[1], HOLDER.hands[1] * h], rest: [number, number, number] = [o.ball[0], o.ball[1], 0.17], from = o.center ?? [o.ball[0], o.ball[1] + 7];
  const between = (a: readonly number[], b: readonly number[], u: number, up = 0): { at: [number, number, number] } => ({ at: [a[0]! + (b[0]! - a[0]!) * u, a[1]! + (b[1]! - a[1]!) * u, a[2]! + (b[2]! - a[2]!) * u + up * 4 * u * (1 - u)] });
  if (t <= SNAPPED) return { at: [from[0], from[1], 0.17] };
  if (t < HOLDER.has) return between([from[0], from[1], 0.35], hands, (t - SNAPPED) / (HOLDER.has - SNAPPED), 0.12);
  if (t < HOLDER.down) { const u = (t - HOLDER.has) / (HOLDER.down - HOLDER.has); return between(hands, rest, u * u * (3 - 2 * u)); }
  return { at: rest };
}
