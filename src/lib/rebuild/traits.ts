/**
 * Rebuild — development traits. Pure, seeded.
 *
 * Every player carries one of four traits that sets how he grows:
 * Standard, Riser, Blue-Chip or Cornerstone. The trait is a fact about the
 * player, not a label for his rating: it is rolled when he enters the league
 * (draft position moves the odds, it never decides them), it can be earned
 * and lost, and a 71-rated rookie can be carrying a Cornerstone trait that
 * nobody has seen yet.
 *
 * What the user sees is a read, not the truth. Knowledge (0–100) builds as a
 * player practices and plays; until it is full the read can be wrong, and the
 * way it is wrong is fixed per player, so a read only ever changes once, when
 * it becomes right.
 *
 * Abilities come from the trait plus field time (starts), never from the
 * overall: a Blue-Chip earns a signature ability once he has proven it on the
 * field, a Cornerstone earns it sooner and later adds Spotlight.
 */
import { makeRng, mixSeed } from "../games/rng";
import { AGE_CURVE, potGrade } from "./positions";
import { hashId } from "./ratings";
import type { RebuildSave } from "./season";
import type { Dev, Player } from "./types";

export type Trait = 0 | 1 | 2 | 3;

export const TRAIT_LABEL = ["Standard", "Riser", "Blue-Chip", "Cornerstone"] as const;

/** What each trait does, in one line. */
export const TRAIT_NOTE = [
  "Grows at a normal pace and peaks on schedule.",
  "Grows faster than most while he's young.",
  "Grows fast, holds his peak a year longer, and earns a signature ability once he's proven on the field.",
  "Grows fastest, holds his peak two years longer, and earns a signature ability and then Spotlight.",
] as const;

/** Extra years at his peak, by trait. */
export const PEAK_BONUS = [0, 0, 1, 2] as const;
/** Starts needed for the signature ability, by trait (0 = never). */
export const SIGNATURE_STARTS = [0, 0, 16, 10] as const;
/** Starts a Cornerstone needs for Spotlight. */
export const SPOTLIGHT_STARTS = 24;
/** Field time stops counting here. */
export const FIELD_MAX = 40;
/** Share of the players on teams that hold each trait when a league is seeded. */
export const TRAIT_SHARE = { 3: 0.013, 2: 0.036, 1: 0.16 } as const;

const clamp100 = (x: number) => Math.max(0, Math.min(100, x));
const round1 = (x: number) => Math.round(x * 10) / 10;

export const traitOf = (p: Pick<Player, "dev">): Trait => Math.max(0, Math.min(3, p.dev ?? 0)) as Trait;

// ---------------------------------------------------------------- knowledge and field time

/** How well his trait is known, 0–100. */
export function knownOf(p: Player): number {
  if (p.dk != null) return clamp100(p.dk);
  // A prospect: only what your scouts have seen, and tape never settles it.
  if (p.pr) return Math.round(p.pr.kn * 0.4);
  return p.exp >= 2 ? 100 : p.exp === 1 ? 60 : 25;
}

/** Games of proof on the field (a start counts 1). */
export function fieldTimeOf(p: Player): number {
  if (p.ft != null) return Math.max(0, Math.min(FIELD_MAX, p.ft));
  return p.exp >= 3 ? FIELD_MAX : p.exp === 2 ? 20 : p.exp === 1 ? 8 : 0;
}

/** A prospect becomes a player: keep what your scouts learned about how he'll develop. Call before his scouting file is dropped. */
export function turnPro(p: Player) {
  p.dk = Math.max(25, Math.round((p.pr?.kn ?? 0) * 0.4));
  p.ft = 0;
}

const canHaveAbility = (p: Player) => p.p !== "K" && p.p !== "P";

/** He has earned his signature ability. */
export function hasSignature(p: Player | undefined): boolean {
  if (!p || !canHaveAbility(p)) return false;
  const t = traitOf(p);
  return t >= 2 && fieldTimeOf(p) >= SIGNATURE_STARTS[t];
}

/** He has earned Spotlight (Cornerstones only). */
export function hasSpotlight(p: Player | undefined): boolean {
  return !!p && canHaveAbility(p) && traitOf(p) === 3 && fieldTimeOf(p) >= SPOTLIGHT_STARTS;
}

export interface AbilityTrack {
  /** Starts banked so far and starts needed. */
  have: number;
  need: number;
  done: boolean;
}

/** Progress toward the signature ability and Spotlight (null when his trait doesn't earn one). */
export function abilityTracks(p: Player): { signature: AbilityTrack | null; spotlight: AbilityTrack | null } {
  const t = traitOf(p);
  const have = Math.floor(fieldTimeOf(p));
  if (!canHaveAbility(p) || t < 2) return { signature: null, spotlight: null };
  const need = SIGNATURE_STARTS[t];
  return {
    signature: { have: Math.min(have, need), need, done: have >= need },
    spotlight: t === 3 ? { have: Math.min(have, SPOTLIGHT_STARTS), need: SPOTLIGHT_STARTS, done: have >= SPOTLIGHT_STARTS } : null,
  };
}

// ---------------------------------------------------------------- what the user sees

export type ReadConf = "none" | "early" | "building" | "strong" | "known";

export const CONF_LABEL: Record<ReadConf, string> = {
  none: "Too early to tell",
  early: "Early read",
  building: "Read firming up",
  strong: "Strong read",
  known: "Confirmed",
};

export interface TraitRead {
  /** The trait as it reads right now (null = no read yet). */
  tier: Trait | null;
  conf: ReadConf;
  /** Knowledge, 0–100. */
  known: number;
}

const confOf = (kn: number): ReadConf => (kn >= 100 ? "known" : kn >= 80 ? "strong" : kn >= 50 ? "building" : kn >= 15 ? "early" : "none");

/**
 * The read on a player's trait. Wrong reads are off by one tier (now and then
 * by two, early on); whether and which way a player is misread is fixed for
 * him, so more knowledge can only correct a read, never scramble it.
 */
export function traitRead(save: Pick<RebuildSave, "seed" | "settings">, p: Player): TraitRead {
  const truth = traitOf(p);
  const kn = save.settings?.sandbox || hasSignature(p) ? 100 : knownOf(p);
  const conf = confOf(kn);
  if (conf === "known") return { tier: truth, conf, known: 100 };
  if (conf === "none") return { tier: null, conf, known: kn };
  const u = (hashId(`${save.seed}:${p.id}:tr`) % 1000) / 1000;
  const doubt = 1 - kn / 100;
  let off = u < 0.15 * doubt ? 2 : u < 0.6 * doubt ? 1 : 0;
  let tier: number = truth;
  if (off) {
    const up = hashId(`${save.seed}:${p.id}:trd`) % 2 === 0;
    tier = truth + (up ? off : -off);
    // Off the end of the scale: miss by one the other way instead.
    if (tier < 0 || tier > 3) {
      off = 1;
      tier = truth + (up ? -1 : 1);
    }
    if (tier < 0) tier = 1;
    if (tier > 3) tier = 2;
  }
  return { tier: tier as Trait, conf, known: kn };
}

/** "Cornerstone", "Reads as a Riser" or "No read yet". */
export function traitText(r: TraitRead): string {
  if (r.tier == null) return "No read yet";
  const name = TRAIT_LABEL[r.tier];
  return r.conf === "known" ? name : `Reads as ${name === "Standard" ? "Standard" : name}`;
}

/**
 * Potential as the user sees it: a letter grade once his trait is known (or
 * he's past the age where it's in doubt), a range of grades before that.
 * The truth is always inside the range.
 */
export function potentialRead(save: Pick<RebuildSave, "seed" | "settings">, p: Player): { text: string; lo: number; hi: number; mid: number; exact: boolean } {
  const kn = save.settings?.sandbox || p.age > 25 || hasSignature(p) ? 100 : knownOf(p);
  if (kn >= 100) return { text: potGrade(p.pot), lo: p.pot, hi: p.pot, mid: p.pot, exact: true };
  const w = Math.round(2 + 8 * (1 - kn / 100));
  const share = 0.2 + ((hashId(`${save.seed}:${p.id}:pot`) % 1000) / 1000) * 0.6;
  const lo = Math.max(35, Math.round(p.pot - w * 2 * share));
  const hi = Math.min(99, lo + w * 2);
  const a = potGrade(lo);
  const b = potGrade(hi);
  return { text: a === b ? a : `${a}–${b}`, lo, hi, mid: (lo + hi) / 2, exact: false };
}

// ---------------------------------------------------------------- credit and events

export type DevEventKind = "reveal" | "signature" | "spotlight" | "rise" | "dip" | "up" | "down";

export interface DevEvent {
  id: string;
  kind: DevEventKind;
  /** His trait when it happened. */
  trait: Trait;
  /** Rating before and after (rise, dip). */
  from?: number;
  to?: number;
}

/**
 * Add knowledge and field time, and report what that unlocked. Earning an
 * ability settles the question of his trait: everyone can see it now.
 */
export function credit(p: Player, know: number, starts: number, out?: DevEvent[]) {
  const k0 = knownOf(p);
  const f0 = fieldTimeOf(p);
  let k1 = clamp100(k0 + know);
  const f1 = Math.min(FIELD_MAX, f0 + starts);
  const t = traitOf(p);
  const sig = canHaveAbility(p) && t >= 2 && f0 < SIGNATURE_STARTS[t] && f1 >= SIGNATURE_STARTS[t];
  const spot = canHaveAbility(p) && t === 3 && f0 < SPOTLIGHT_STARTS && f1 >= SPOTLIGHT_STARTS;
  if (sig || spot) k1 = 100;
  p.dk = round1(k1);
  p.ft = round1(f1);
  if (!out) return;
  if (sig) out.push({ id: p.id, kind: "signature", trait: t });
  else if (k0 < 100 && k1 >= 100) out.push({ id: p.id, kind: "reveal", trait: t });
  if (spot) out.push({ id: p.id, kind: "spotlight", trait: t });
}

/** Knowledge and field time from one game: starters prove the most, anyone else who got on the stat sheet a little. */
export function creditGame(starters: Iterable<Player>, others: Iterable<Player>, out?: DevEvent[]) {
  for (const p of starters) credit(p, 8, 1, out);
  for (const p of others) credit(p, 4, 0.4, out);
}

// ---------------------------------------------------------------- handing out traits

/** Odds of [Cornerstone, Blue-Chip, Riser] for a prospect at a board rank. */
function prospectOdds(rk: number): [number, number, number] {
  if (rk <= 10) return [0.05, 0.14, 0.26];
  if (rk <= 32) return [0.022, 0.085, 0.22];
  if (rk <= 64) return [0.011, 0.045, 0.17];
  if (rk <= 100) return [0.006, 0.028, 0.12];
  if (rk <= 260) return [0.003, 0.012, 0.07];
  return [0.001, 0.005, 0.035];
}

/**
 * A prospect's trait. Board rank moves the odds, and a hidden gem or a bust
 * leans one tier, but every part of the board can produce every trait.
 */
export function prospectTrait(seed: number, id: string, rk: number, flag?: "gem" | "red" | null): Trait {
  const rng = makeRng(mixSeed(seed, `trait:${id}`));
  const [c, b, r] = prospectOdds(rk);
  const u = rng.next();
  let t: number = u < c ? 3 : u < c + b ? 2 : u < c + b + r ? 1 : 0;
  if (flag === "gem" && t < 3 && rng.next() < 0.6) t += 1;
  if (flag === "red" && t > 0 && rng.next() < 0.6) t -= 1;
  return t as Trait;
}

/** Career games before today: real ones from before the save, this save's finished seasons, and the season in progress. */
function careerGames(save: RebuildSave, p: Player): number {
  let gp = save.pre?.[p.id]?.gp ?? 0;
  for (const line of save.career?.[p.id] ?? []) gp += line.l.gp ?? 0;
  gp += save.stats?.[p.id]?.gp ?? 0;
  return gp;
}

/**
 * Give every player in a league a trait (a new save, or a save from before
 * traits existed). Players are ranked on a hidden talent score: their ceiling
 * plus luck, plus a little draft capital when they're young, less the years
 * past their peak. The top slices get the rare traits. The luck is wide enough
 * that the best-rated players are not simply the Cornerstones.
 * Knowledge and field time start from the games each player has really played.
 */
export function seedTraits(save: RebuildSave, opts: { migrate?: boolean } = {}) {
  const rng = makeRng(mixSeed(save.seed, "traits:seed"));
  const rows = save.players.map((p) => {
    const [, peak] = AGE_CURVE[p.p];
    const capital = p.dp > 0 ? Math.max(0, 1 - Math.log(p.dp) / Math.log(262)) : 0;
    let score = p.pot + rng.normal() * 3.5;
    if (p.age <= 25) score += capital * 2.5;
    if (p.age > peak) score -= (p.age - peak) * 1.5;
    if (p.p === "K" || p.p === "P") score -= 8;
    // A save from before traits: lean on the development speed he already had.
    if (opts.migrate) score += Math.min(4, p.dev ?? 1) - 1;
    return { p, score };
  });
  const ranked = rows.filter((r) => r.p.t >= 0).sort((a, b) => b.score - a.score);
  const n = ranked.length;
  const at = (share: number) => ranked[Math.max(0, Math.round(n * share) - 1)]?.score ?? Infinity;
  const cut3 = at(TRAIT_SHARE[3]);
  const cut2 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2]);
  const cut1 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2] + TRAIT_SHARE[1]);
  for (const { p, score } of rows) {
    p.dev = (n === 0 ? 0 : score >= cut3 ? 3 : score >= cut2 ? 2 : score >= cut1 ? 1 : 0) as Dev;
    const gp = careerGames(save, p);
    p.dk = round1(clamp100(25 + gp * 8));
    p.ft = round1(Math.min(FIELD_MAX, gp * 0.8));
    if (hasSignature(p)) p.dk = 100;
    delete p.ig;
  }
  if (opts.migrate) for (const p of save.prospects ?? []) p.dev = prospectTrait(save.seed, p.id, p.pr?.rk ?? 300, p.pr?.red ? "red" : null) as Dev;
}

/** How many players on teams hold each trait, and how many have earned abilities. */
export function traitCensus(save: RebuildSave): { tiers: [number, number, number, number]; signature: number; spotlight: number; total: number } {
  const tiers: [number, number, number, number] = [0, 0, 0, 0];
  let signature = 0;
  let spotlight = 0;
  let total = 0;
  for (const p of save.players) {
    if (p.t < 0) continue;
    total++;
    tiers[traitOf(p)]++;
    if (hasSignature(p)) signature++;
    if (hasSpotlight(p)) spotlight++;
  }
  return { tiers, signature, spotlight, total };
}
