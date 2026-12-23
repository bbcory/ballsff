/**
 * Career · Basketball engine — the created player as the game engine sees him.
 *
 * `toGame` is the one place a CareerPlayer becomes a `PPlayer`: the league's 14 skills (attrs.ts `to14`), his
 * tendencies, and `cx`, the finer ratings the game reads in a career game (rebuild/nba/play/career.ts): the four
 * finishing skills, handle and speed with ball, pass accuracy and vision, and the five body ratings. Badges that
 * are on for the game and his chosen moves ride along in the same place.
 * Pure.
 */
import type { CareerLook, CareerPlayer, GearPick, HoopsPos, Ratings } from "../../contract";
import { BUILD_RANGE, FACE, HAIR, type FaceHair, type HairStyle, type LookPatch } from "@/lib/rebuild/nba/play/appearance";
import type { CareerExt, Fine } from "@/lib/rebuild/nba/play/career";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { animsOn } from "./anims";
import { FEEL, feelOf, tendOf, to14 } from "./attrs";

const FINE: (keyof Fine)[] = ["cls", "lay", "dnk", "pst", "hnd", "swb", "pac", "vsn", "spd", "acc", "vrt", "str", "sta"];

export function fineFrom(r: Ratings): Fine {
  const f = {} as Fine;
  for (const k of FINE) f[k] = Math.round(r[k] ?? 50);
  return f;
}

/** The badges that are on for a game: the ones in his active loadout that he has earned, by rarity. */
export function badgesOn(p: CareerPlayer): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of p.loadouts[p.loadout] ?? []) {
    const t = p.badges[id]?.tier ?? 0;
    if (t > 0) out[id] = t;
  }
  // His signature ability rides along (it costs no loadout points).
  if (p.sig && (p.badges[p.sig]?.tier ?? 0) > 0) out[p.sig] = p.badges[p.sig]!.tier;
  return out;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * His look for the 3D player. Skin, hair and beard carry over when their ids are ones the basketball model knows
 * (appearance.ts HAIR / FACE); anything else keeps the model's steady made-up choice for him. The body-shape
 * sliders map onto the model's build, kept inside its sensible range. Gear is added by `gear` (the world chat's
 * slots; see HANDOFF.md for the ids this understands).
 */
export function lookOf(look: CareerLook, hand: "left" | "right", gear?: GearPick): LookPatch {
  const out: LookPatch = { hand };
  if (/^#[0-9a-f]{6}$/i.test(look.skin)) out.skin = look.skin;
  const hair = HAIR.find((h) => h.v === look.hair.style)?.v as HairStyle | undefined;
  if (hair) out.hair = { style: hair, color: look.hair.color };
  const beard = FACE.find((h) => h.v === look.beard.style)?.v as FaceHair | undefined;
  if (beard) out.face = { style: beard, color: look.beard.color };
  const build: NonNullable<LookPatch["build"]> = {};
  for (const k of Object.keys(BUILD_RANGE) as (keyof typeof BUILD_RANGE)[]) {
    const v = look.shape[k];
    if (typeof v === "number") build[k] = clamp(v, ...BUILD_RANGE[k]);
  }
  if (Object.keys(build).length) out.build = build;
  const tat = look.tattoos;
  const l = !!tat["armL"];
  const r = !!tat["armR"];
  if (l || r) out.tattoos = l && r ? "both" : l ? "left" : "right";
  if (gear) Object.assign(out, gearLook(gear));
  return out;
}

const SIDES = new Set(["none", "left", "right", "both"]);
/** Gear the basketball model can already draw, by the slot keys it answers to. Unknown slots are ignored. */
export function gearLook(g: GearPick): LookPatch {
  const out: LookPatch = {};
  const side = (k: string) => (SIDES.has(g[k] ?? "") ? (g[k] as "none" | "left" | "right" | "both") : undefined);
  const color = (k: string) => (/^#[0-9a-f]{6}$/i.test(g[k] ?? "") ? g[k]! : undefined);
  const band = g["headband"];
  if (band === "wide" || band === "thin" || band === "none") out.band = { kind: band, ...(color("headbandColor") ? { color: color("headbandColor")! } : {}) };
  const sleeve = side("armSleeve");
  if (sleeve) out.sleeve = sleeve;
  const wrist = side("wristband");
  if (wrist) out.wristband = wrist;
  const knee = side("kneePad");
  if (knee) out.kneePad = knee;
  const leg = side("legSleeve");
  if (leg) out.legSleeve = leg;
  if (g["goggles"] === "on" || g["goggles"] === "off") out.goggles = g["goggles"] === "on";
  if (color("shoeColor")) out.shoe = color("shoeColor")!;
  if (color("sockColor")) out.sock = color("sockColor")!;
  return out;
}

/** The created player, ready to put on a roster. `outfit` picks the saved gear ("home", "away", "cold"). */
export function toGame(p: CareerPlayer, outfit = "home"): PPlayer {
  const now: Ratings = { ...p.now, [FEEL]: feelOf(p.now, p.age) };
  const cx: CareerExt = { f: fineFrom(now), b: badgesOn(p) };
  if (p.sig) cx.sig = p.sig;
  cx.an = animsOn({ now, body: p.body, anims: p.anims });
  return {
    id: p.id,
    n: `${p.first} ${p.last}`.trim(),
    j: p.num,
    p: p.pos as HoopsPos,
    ht: p.body.ht,
    wt: p.body.wt,
    look: lookOf(p.look, p.body.hand, p.gear[outfit] ?? p.gear["home"]),
    a: to14(now),
    td: tendOf(now, p.pos as HoopsPos),
    cx,
  };
}
