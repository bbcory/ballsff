/**
 * Park online: a person's own player, as one phone tells it to the others. With friends everybody plays as himself: his
 * career player as the Park page makes him (game/squad.ts `parkSquadFor`), said once when he joins.
 *
 * WHAT IS SAID: his number, position, height, weight, look, and his Park ratings (the ratings and how he plays). NOT
 * said: his name (the room has the person's name, and that is what stands over his head), and the career's extras
 * (finer ratings, badges, takeovers, chosen moves): those can't be checked from here, so with friends nobody has them.
 *
 * NOTHING ANOTHER PHONE SAYS IS BELIEVED BLINDLY. `manIn` takes only what a Park player can be: every rating a whole
 * number in range, the overall inside what the Park makes of anybody (`PARK_PAR` give or take `GROWN.most`), a
 * height and weight a player can have, a look made of the creation screen's own choices. Ratings or size that are
 * odd: no man at all, and he plays as the stand-in. An odd piece of the look is only left out.
 */
import { GROWN, PARK_PAR, parkOverall, parkSquad } from "@/lib/park/game/squad";
import { BUILD_RANGE, FACE, HAIR, type LookPatch } from "@/lib/rebuild/nba/play/appearance";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { NAttrs, NPos, NTend } from "@/lib/rebuild/nba/types";

export const MAN = {
  /** The most a man may be as text. */
  text: 3000,
  ht: [66, 90],
  wt: [140, 340],
  /** Each rating. */
  rating: [25, 99],
  /** The face's sliders, at most. */
  features: 60,
} as const;

/** What goes over the line. */
export interface ManCard {
  j: string;
  p: NPos;
  ht: number;
  wt?: number;
  look?: LookPatch;
  a: NAttrs;
  td: NTend;
}

const POS: readonly NPos[] = ["PG", "SG", "SF", "PF", "C"];
const SIDES = ["none", "left", "right", "both"];
const HEX = /^#[0-9a-f]{6}$/i;
const whole = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
const hex = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : undefined);
/** The ratings a Park player has: the stand-in's. */
const RATINGS = Object.keys(parkSquad()[0]!.a) as (keyof NAttrs)[];
const HOW: (keyof NTend)[] = ["us", "t3", "rim", "fd"];

/** His man, ready to be said. (The career's extras and his name stay at home.) */
export function manOut(p: PPlayer): ManCard {
  return {
    j: p.j,
    p: p.p,
    ht: p.ht,
    ...(p.wt !== undefined ? { wt: Math.round(p.wt) } : {}),
    ...(p.look ? { look: p.look } : {}),
    a: p.a,
    td: p.td,
  };
}

/** A look made only of what the creation screen offers; anything else in it is left out. */
function cleanLook(v: unknown): LookPatch | undefined {
  const l = obj(v);
  if (!l) return undefined;
  const out: Record<string, unknown> = {};
  const skin = hex(l["skin"]);
  if (skin) out["skin"] = skin;
  const styled = (key: "hair" | "face", list: readonly { v: string }[]) => {
    const h = obj(l[key]);
    if (!h) return;
    const style = list.some((x) => x.v === h["style"]) ? (h["style"] as string) : undefined;
    const color = hex(h["color"]);
    if (style || color) out[key] = { ...(style ? { style } : {}), ...(color ? { color } : {}) };
  };
  styled("hair", HAIR);
  styled("face", FACE);
  const band = obj(l["band"]);
  if (band) {
    const kind = ["none", "wide", "thin"].includes(band["kind"] as string)
      ? band["kind"]
      : undefined;
    const color = hex(band["color"]);
    if (kind || color) out["band"] = { ...(kind ? { kind } : {}), ...(color ? { color } : {}) };
  }
  if (typeof l["goggles"] === "boolean") out["goggles"] = l["goggles"];
  for (const k of ["sleeve", "legSleeve", "wristband", "kneePad", "tattoos"])
    if (SIDES.includes(l[k] as string)) out[k] = l[k];
  for (const k of ["shoe", "sock"]) {
    if (l[k] === null) out[k] = null;
    else if (hex(l[k])) out[k] = hex(l[k]);
  }
  if (l["hand"] === "left" || l["hand"] === "right") out["hand"] = l["hand"];
  const build = obj(l["build"]);
  if (build) {
    const b: Record<string, number> = {};
    for (const [k, [lo, hi]] of Object.entries(BUILD_RANGE)) {
      const n = build[k];
      if (typeof n === "number" && Number.isFinite(n)) b[k] = Math.max(lo, Math.min(hi, n));
    }
    if (Object.keys(b).length) out["build"] = b;
  }
  const features = obj(l["features"]);
  if (features) {
    const f: Record<string, number> = {};
    for (const [k, n] of Object.entries(features).slice(0, MAN.features))
      if (/^[A-Za-z][A-Za-z0-9]{0,23}$/.test(k) && typeof n === "number" && Number.isFinite(n))
        f[k] = Math.max(-1, Math.min(1, n));
    if (Object.keys(f).length) out["features"] = f;
  }
  return Object.keys(out).length ? (out as LookPatch) : undefined;
}

/**
 * A team of the friends' game: each seat's stand-in, or the person's own player where his phone told one that passes
 * (`cards` by seat; the stand-in's id is kept, so the clothes and everything else that goes by id still fits).
 */
export function ownMen(standIns: readonly PPlayer[], cards: readonly unknown[]): PPlayer[] {
  return standIns.map((p, k) => (cards[k] === undefined ? null : manIn(cards[k], p.id, p.n)) ?? p);
}

/**
 * What another phone said his man is, checked: a Park player with this `id` and `name`, or null (he then plays as the
 * stand-in). Never throws, whatever it is given.
 */
export function manIn(v: unknown, id: string, name: string): PPlayer | null {
  try {
    const m = obj(v);
    if (!m || JSON.stringify(m).length > MAN.text) return null;
    const j = m["j"];
    const p = m["p"];
    if (typeof j !== "string" || !/^\d{1,2}$/.test(j)) return null;
    if (!POS.includes(p as NPos)) return null;
    if (!whole(m["ht"], MAN.ht[0], MAN.ht[1])) return null;
    if (m["wt"] !== undefined && !whole(m["wt"], MAN.wt[0], MAN.wt[1])) return null;
    const a = obj(m["a"]);
    const td = obj(m["td"]);
    if (!a || !td) return null;
    if (Object.keys(a).length !== RATINGS.length || Object.keys(td).length !== HOW.length)
      return null;
    if (!RATINGS.every((k) => whole(a[k], MAN.rating[0], MAN.rating[1]))) return null;
    if (!HOW.every((k) => whole(td[k], 0, 99))) return null;
    const look = cleanLook(m["look"]);
    const man: PPlayer = {
      id,
      n: name,
      j,
      p: p as NPos,
      ht: m["ht"],
      ...(m["wt"] !== undefined ? { wt: m["wt"] as number } : {}),
      ...(look ? { look } : {}),
      a: Object.fromEntries(RATINGS.map((k) => [k, a[k]])) as NAttrs,
      td: Object.fromEntries(HOW.map((k) => [k, td[k]])) as unknown as NTend,
    };
    // Inside what the Park makes of anybody: no better than its best, no worse than its least.
    const ovr = parkOverall(man);
    if (ovr > PARK_PAR + GROWN.most || ovr < PARK_PAR - GROWN.most) return null;
    return man;
  } catch {
    return null;
  }
}
