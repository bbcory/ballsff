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
const HOLDER = { spot: [0.2, 0.3] as Spot, hands: [0.21, 0.42, 0.26] as const, has: 12 / 30, down: 20 / 30 };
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

/** What they make of it: the kicker, his holder, a man or two of the line. `big`: it counted for a lot (not an ordinary extra point). Never the same all day, always the same on every phone. */
export function afterKick(good: boolean, big: boolean, n: number): [id: string, move: string][] {
  const of = <T,>(l: readonly T[], k: number): T => l[(((Math.round(n) * 7 + k) % l.length) + l.length) % l.length]!;
  if (!good) return [["K", of(["idKnees", "frArms"], 0)], ["H", "frArms"]];
  if (!big) return [["K", "gsClap"]];
  return [["K", of(["clPump", "clArms", "clRoar"], 1)], ["H", of(["gsClap", "clArms"], 2)], [of(["OL2", "OL4"], 3), "clArms"]];
}

/** Where the kicker has to stand so that his foot meets a ball at `ball` (field: to the right, up the field), for a man `tall` yards high who faces up the field. */
export function kickerSpot(kick: TeamKick, ball: Spot, tall: number): [number, number] {
  const { at } = MEETS[kindOf(kick)];
  return [ball[0] + at[0] * tall, ball[1] - at[1] * tall];
}
/** Where the holder has to kneel so that he sets the ball down at `ball`. */
export const holderSpot = (ball: Spot, tall: number): [number, number] => [ball[0] + HOLDER.spot[0] * tall, ball[1] - HOLDER.spot[1] * tall];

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
  const h = o.holder ?? o.tall, knee = holderSpot(o.ball, h), hands: [number, number, number] = [knee[0] - HOLDER.hands[0] * h, knee[1] + HOLDER.hands[2] * h, HOLDER.hands[1] * h], rest: [number, number, number] = [o.ball[0], o.ball[1], 0.17], from = o.center ?? [o.ball[0], o.ball[1] + 7];
  const between = (a: readonly number[], b: readonly number[], u: number, up = 0): { at: [number, number, number] } => ({ at: [a[0]! + (b[0]! - a[0]!) * u, a[1]! + (b[1]! - a[1]!) * u, a[2]! + (b[2]! - a[2]!) * u + up * 4 * u * (1 - u)] });
  if (t <= SNAPPED) return { at: [from[0], from[1], 0.17] };
  if (t < HOLDER.has) return between([from[0], from[1], 0.35], hands, (t - SNAPPED) / (HOLDER.has - SNAPPED), 0.12);
  if (t < HOLDER.down) { const u = (t - HOLDER.has) / (HOLDER.down - HOLDER.has); return between(hands, rest, u * u * (3 - 2 * u)); }
  return { at: rest };
}
