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
import { heroLook } from "@/lib/career/hero-look";
import { BUILD_RANGE, FACE, HAIR, type FaceHair, type HairStyle, type LookPatch } from "@/lib/rebuild/nba/play/appearance";
import type { CareerExt, Fine } from "@/lib/rebuild/nba/play/career";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { animsOn } from "./anims";
import { gearLook } from "../world/gear-look";
import { carried } from "../../pie";
import { wornTier } from "../../badge-points";
import { boostOf, hotOf } from "./slices";
import { TABLES } from "./tables";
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
    const t = wornTier(p, id);
    if (t > 0) out[id] = t;
  }
  // His main ability rides along (it costs no loadout points): from his pie, or the signature he picked if he was made before pies.
  const c = carried(TABLES[p.pos as HoopsPos], p);
  if (c) {
    out[c.main.ability.id] = c.main.tier;
    if (c.also) out[c.also.ability.id] = c.also.tier;
    return out;
  }
  if (p.sig && (p.badges[p.sig]?.tier ?? 0) > 0) out[p.sig] = p.badges[p.sig]!.tier;
  return out;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * His look for the 3D player. Skin, hair and beard carry over when their ids are ones the basketball model knows
 * (appearance.ts HAIR / FACE); anything else keeps the model's steady made-up choice for him. The body-shape
 * sliders map onto the model's build, kept inside its sensible range. Gear: the model keeps only the headband (the world's
 * `gearLook`); the rest is drawn onto him by the world's `dress()` from `cx.gear`.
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
  // His own face (the creator's sliders), so he looks the same in games as in the menus.
  if (Object.keys(look.face).length) out.features = look.face;
  // Everything else he picked, for the modelled player.
  out.hero = heroLook(look);
  if (gear) Object.assign(out, gearLook(gear));
  return out;
}

/** The created player, ready to put on a roster. `outfit` picks the saved gear ("home", "away", "cold"). */
export function toGame(p: CareerPlayer, outfit = "home"): PPlayer {
  const now: Ratings = { ...p.now, [FEEL]: feelOf(p.now, p.age) };
  const cx: CareerExt = { f: fineFrom(now), b: badgesOn(p) };
  const gear = p.gear[outfit] ?? p.gear["home"];
  // Made in the open builder: every rating he paid for is something he feels (play/ratings.ts). Nobody made before it.
  if (p.open) cx.feel = true;
  if (gear) cx.gear = gear;
  const c = carried(TABLES[p.pos as HoopsPos], p);
  if (c) {
    cx.sig = c.main.ability.id;
    cx.kind = c.main.slice.k;
    const hot = hotOf(c.main.ability.id, c.main.tier);
    if (hot) cx.hot = hot;
    if (c.main.tier > 0) cx.rare = c.main.tier;
    if (c.also) {
      const more = hotOf(c.also.ability.id, c.also.tier);
      cx.also = { sig: c.also.ability.id, kind: c.also.slice.k, ...(more ? { hot: more } : {}), ...(c.also.tier > 0 ? { rare: c.also.tier } : {}) };
    }
    cx.two = boostOf([c.second, ...(c.edge ? [c.edge] : [])].map((x) => ({ id: x.ability.id, tier: x.tier })));
  } else if (p.sig) cx.sig = p.sig;
  cx.an = animsOn({ now, body: p.body, anims: p.anims, ...(p.pie ? { pie: p.pie } : {}) });
  return {
    id: p.id,
    n: `${p.first} ${p.last}`.trim(),
    j: p.num,
    p: p.pos as HoopsPos,
    ht: p.body.ht,
    wt: p.body.wt,
    look: lookOf(p.look, p.body.hand, gear),
    a: to14(now),
    td: tendOf(now, p.pos as HoopsPos),
    cx,
  };
}
