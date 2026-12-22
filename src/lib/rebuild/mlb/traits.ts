/**
 * Rebuild MLB — development traits. Pure, seeded.
 *
 * Every player carries one of four traits that sets how he grows: Steady, Helium, Impact or Franchise.
 * The trait is a fact about the player, not a label for his rating: it is rolled when a league is seeded
 * or a player is drafted or signed (draft position moves the odds, it never decides them), and a
 * 45-rated teenager in Single-A can be carrying a Franchise trait nobody has seen yet.
 *
 * A second hidden fact is when he arrives: early, on time, or late. Late bloomers do their growing at
 * 25 and 26, which is how a player the league gave up on turns into a regular.
 *
 * What you see is a read, not the truth. Knowledge (0-100) builds as he plays; until it is full the read
 * can be wrong, and the way it is wrong is fixed per player, so a read only ever changes once: when it
 * becomes right.
 *
 * Abilities come from the trait plus proof in the majors, never from the overall: an Impact player earns
 * a Calling Card (the one thing he is known for) once he has done it in the majors; a Franchise player
 * earns it sooner and later adds Big Stage.
 */
import { hashString, makeRng, mixSeed } from "../../games/rng";
import { ageIn } from "./ratings";
import { HA, PA, isPitcherPos, type MPlayer } from "./types";

export type Trait = 0 | 1 | 2 | 3;
export const TRAIT_LABEL = ["Steady", "Helium", "Impact", "Franchise"] as const;
export const TRAIT_NOTE = [
  "Develops on schedule and peaks when most players do.",
  "Rises faster than most while he's young.",
  "Rises fast, holds his peak a year longer, and earns a Calling Card once he has proven it in the majors.",
  "Rises fastest, holds his peak two years longer, and earns his Calling Card and then Big Stage.",
] as const;

/** Extra years at his peak, how far past his listed ceiling he can go, and how fast he closes the gap, by trait. */
export const PEAK_BONUS = [0, 0, 1, 2] as const;
export const CEILING_BONUS = [0, 1.5, 4, 8] as const;
export const GROWTH_SPEED = [1, 1.25, 1.45, 1.7] as const;
/** Big-league games of proof needed for the Calling Card, by trait (0 = never), and for Big Stage. */
export const CARD_GAMES = [0, 0, 150, 100] as const;
export const STAGE_GAMES = 260;
export const PROOF_MAX = 400;
/** Share of the players in organizations that hold each trait when a league is seeded. */
export const TRAIT_SHARE = { 3: 0.011, 2: 0.036, 1: 0.16 } as const;

const clamp100 = (x: number) => Math.max(0, Math.min(100, x));
export const traitOf = (p: Pick<MPlayer, "dev">): Trait => Math.max(0, Math.min(3, p.dev ?? 0)) as Trait;

/** When he arrives: -1 early, 0 on time, 1 late. Fixed for the player; pitchers and catchers lean late. */
export function arrivalOf(seed: number, p: Pick<MPlayer, "id" | "p">): -1 | 0 | 1 {
  const u = (hashString(`${seed}:${p.id}:arr`) % 1000) / 1000;
  const late = p.p === "C" || isPitcherPos(p.p) ? 0.3 : 0.2;
  return u < 0.2 ? -1 : u > 1 - late ? 1 : 0;
}
export const ARRIVAL_LABEL = { [-1]: "Early", 0: "On time", 1: "Late bloomer" } as const;

/** The age he peaks at, before his trait's extra years: hitters 27, pitchers 27.5, catchers 28, moved by his arrival. */
export function peakAge(seed: number, p: Pick<MPlayer, "id" | "p">): number {
  const base = p.p === "C" ? 28 : isPitcherPos(p.p) ? 27.5 : 27;
  return base + arrivalOf(seed, p) * 1.5;
}

// ---------------------------------------------------------------- knowledge and proof

/** How well his trait is known, 0-100. */
export function knownOf(p: MPlayer, season: number): number {
  if (p.dk != null) return clamp100(p.dk);
  const age = ageIn(p.bd, season);
  if (p.sv >= 2 * 172 || age >= 28) return 100;
  if (p.sv >= 172) return 70;
  // Minor leaguers: the higher and older, the more there is to go on.
  return clamp100(18 + (5 - p.lv) * 7 + Math.max(0, age - 19) * 5);
}

/** Big-league games of proof. */
export function proofOf(p: MPlayer): number {
  if (p.ft != null) return Math.max(0, Math.min(PROOF_MAX, p.ft));
  return Math.min(PROOF_MAX, Math.round((p.sv / 172) * 120));
}

export function hasCard(p: MPlayer | undefined): boolean {
  if (!p) return false;
  const t = traitOf(p);
  return t >= 2 && proofOf(p) >= CARD_GAMES[t];
}
export function hasBigStage(p: MPlayer | undefined): boolean {
  return !!p && traitOf(p) === 3 && proofOf(p) >= STAGE_GAMES;
}

export type CardKind = "barrel" | "eye" | "spark" | "bat" | "putaway" | "painter" | "sinker" | "horse";
export const CARD_INFO: Record<CardKind, { name: string; note: string }> = {
  barrel: { name: "Barrel", note: "More of his fly balls leave the park." },
  eye: { name: "Deep Counts", note: "Draws walks other hitters don't." },
  spark: { name: "Spark", note: "Takes the extra base and steals at will." },
  bat: { name: "Bat Control", note: "Puts the ball in play and finds holes." },
  putaway: { name: "Put-Away Pitch", note: "Finishes hitters with two strikes." },
  painter: { name: "Painter", note: "Lives on the corners; walks almost nobody." },
  sinker: { name: "Heavy Sinker", note: "Gets the ground ball when he needs it." },
  horse: { name: "Workhorse", note: "Goes deeper into games than anyone on the staff." },
};
/** His Calling Card, picked from his own best tool, never by name. */
export function cardOf(p: MPlayer): CardKind | null {
  if (!hasCard(p)) return null;
  if (p.pt && (isPitcherPos(p.p) || !p.h)) {
    const [stf, ctl, , gb, sta] = p.pt;
    const best = Math.max(stf, ctl, gb, p.p === "SP" ? sta : 0);
    return best === stf ? "putaway" : best === ctl ? "painter" : best === gb ? "sinker" : "horse";
  }
  if (!p.h) return null;
  const h = p.h;
  const best = Math.max(h[HA.pow], h[HA.eye], h[HA.spd], (h[HA.con] + h[HA.avk]) / 2);
  return best === h[HA.pow] ? "barrel" : best === h[HA.eye] ? "eye" : best === h[HA.spd] ? "spark" : "bat";
}

// ---------------------------------------------------------------- what you see

export type ReadConf = "none" | "early" | "building" | "strong" | "known";
export const CONF_LABEL: Record<ReadConf, string> = { none: "Too early to tell", early: "Early read", building: "Read firming up", strong: "Strong read", known: "Confirmed" };
export interface TraitRead {
  tier: Trait | null;
  conf: ReadConf;
  known: number;
}
const confOf = (kn: number): ReadConf => (kn >= 100 ? "known" : kn >= 80 ? "strong" : kn >= 50 ? "building" : kn >= 20 ? "early" : "none");

/** The read on a player's trait. A wrong read is off by one tier (now and then two, early), always the same way for the same player. */
export function traitRead(seed: number, season: number, p: MPlayer, sandbox = false): TraitRead {
  const truth = traitOf(p);
  const kn = sandbox || hasCard(p) ? 100 : knownOf(p, season);
  const conf = confOf(kn);
  if (conf === "known") return { tier: truth, conf, known: 100 };
  if (conf === "none") return { tier: null, conf, known: kn };
  const u = (hashString(`${seed}:${p.id}:tr`) % 1000) / 1000;
  const doubt = 1 - kn / 100;
  let off = u < 0.15 * doubt ? 2 : u < 0.6 * doubt ? 1 : 0;
  let tier: number = truth;
  if (off) {
    const up = hashString(`${seed}:${p.id}:trd`) % 2 === 0;
    tier = truth + (up ? off : -off);
    if (tier < 0 || tier > 3) {
      off = 1;
      tier = truth + (up ? -1 : 1);
    }
    tier = Math.max(0, Math.min(3, tier));
  }
  return { tier: tier as Trait, conf, known: kn };
}

export function traitText(r: TraitRead): string {
  if (r.tier == null) return "No read yet";
  return r.conf === "known" ? TRAIT_LABEL[r.tier] : `Reads as ${TRAIT_LABEL[r.tier]}`;
}

/** His ceiling as you see it: exact once he is known, a range that always contains the truth before that. */
export function ceilingRead(seed: number, season: number, p: MPlayer, sandbox = false): { lo: number; hi: number; mid: number; exact: boolean } {
  const kn = sandbox || hasCard(p) || ageIn(p.bd, season) >= 27 ? 100 : knownOf(p, season);
  if (kn >= 100) return { lo: p.pot, hi: p.pot, mid: p.pot, exact: true };
  const w = Math.round(2 + 9 * (1 - kn / 100));
  const share = 0.2 + ((hashString(`${seed}:${p.id}:pot`) % 1000) / 1000) * 0.6;
  const lo = Math.max(p.ovr, 35, Math.round(p.pot - w * 2 * share));
  const hi = Math.min(99, Math.max(lo, Math.round(p.pot - w * 2 * share) + w * 2));
  return { lo, hi, mid: (lo + hi) / 2, exact: lo === hi };
}

// ---------------------------------------------------------------- credit

export interface DevEvent {
  id: string;
  kind: "reveal" | "card" | "stage";
  trait: Trait;
}

/** Add knowledge and big-league proof, and report what that unlocked. Earning his Calling Card settles the read. */
export function credit(p: MPlayer, season: number, know: number, games: number, out?: DevEvent[]) {
  const k0 = knownOf(p, season);
  const f0 = proofOf(p);
  let k1 = clamp100(k0 + know);
  const f1 = Math.min(PROOF_MAX, f0 + games);
  const t = traitOf(p);
  const card = t >= 2 && f0 < CARD_GAMES[t] && f1 >= CARD_GAMES[t];
  const stage = t === 3 && f0 < STAGE_GAMES && f1 >= STAGE_GAMES;
  if (card || stage) k1 = 100;
  p.dk = Math.round(k1 * 10) / 10;
  p.ft = Math.round(f1 * 10) / 10;
  if (!out) return;
  if (card) out.push({ id: p.id, kind: "card", trait: t });
  else if (k0 < 100 && k1 >= 100) out.push({ id: p.id, kind: "reveal", trait: t });
  if (stage) out.push({ id: p.id, kind: "stage", trait: t });
}

// ---------------------------------------------------------------- handing out traits

/** Odds of [Franchise, Impact, Helium] for an amateur by draft pick (0 = international or undrafted, judged by bonus in $K). */
function amateurOdds(pick: number, bonus: number): [number, number, number] {
  const rk = pick > 0 ? pick : bonus >= 3000 ? 12 : bonus >= 1500 ? 40 : bonus >= 600 ? 110 : 400;
  if (rk <= 5) return [0.04, 0.1, 0.26];
  if (rk <= 15) return [0.02, 0.065, 0.23];
  if (rk <= 40) return [0.009, 0.042, 0.19];
  if (rk <= 100) return [0.004, 0.02, 0.14];
  if (rk <= 300) return [0.0017, 0.009, 0.085];
  return [0.0007, 0.0038, 0.05];
}

/** A newly drafted or signed player's trait. The pick moves the odds; every part of the draft can produce every trait. */
export function amateurTrait(seed: number, id: string, pick: number, bonus = 0): Trait {
  const rng = makeRng(mixSeed(seed, `trait:${id}`));
  const [f, i, h] = amateurOdds(pick, bonus);
  const u = rng.next();
  return (u < f ? 3 : u < f + i ? 2 : u < f + i + h ? 1 : 0) as Trait;
}

/**
 * Give every player in a new league a trait. Players are ranked on a hidden talent score: ceiling plus
 * luck (wider for the young, who are less known), a little for draft capital, less for years past the
 * peak. The top slices get the rare traits. The luck is wide enough that the best-rated are not simply
 * the Franchise players.
 */
export function seedTraits(seed: number, season: number, players: MPlayer[]) {
  const rng = makeRng(mixSeed(seed, "traits:seed"));
  const rows = players.map((p) => {
    const age = ageIn(p.bd, season);
    const peak = peakAge(seed, p);
    const capital = p.dp && p.dp > 0 ? Math.max(0, 1 - Math.log(p.dp) / Math.log(600)) : (p.bonus ?? 0) >= 1500 ? 0.5 : 0;
    let score = p.pot + rng.normal() * (age <= 23 ? 6 : age <= 26 ? 4.5 : 3.5);
    if (age <= 25) score += capital * 2.5;
    if (age > peak) score -= (age - peak) * 1.4;
    return { p, score };
  });
  const ranked = rows.filter((r) => r.p.t >= 0).sort((a, b) => b.score - a.score);
  const n = ranked.length;
  const at = (share: number) => ranked[Math.max(0, Math.round(n * share) - 1)]?.score ?? Infinity;
  const cut3 = at(TRAIT_SHARE[3]);
  const cut2 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2]);
  const cut1 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2] + TRAIT_SHARE[1]);
  for (const { p, score } of rows) p.dev = (n === 0 ? 0 : score >= cut3 ? 3 : score >= cut2 ? 2 : score >= cut1 ? 1 : 0) as Trait;
}

/** How many players in organizations hold each trait. */
export function traitCensus(players: MPlayer[]): [number, number, number, number] {
  const out: [number, number, number, number] = [0, 0, 0, 0];
  for (const p of players) if (p.t >= 0) out[traitOf(p)]++;
  return out;
}

/** Stuff rating used by cardOf lives at PA.stf; exported for tests. */
export const _PA = PA;
