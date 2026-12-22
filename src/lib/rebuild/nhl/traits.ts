/**
 * Rebuild NHL — development traits and growth arcs. Pure, seeded.
 *
 * Every player carries two hidden facts about how he grows:
 *   a trait  — Steady, Climber, Core or Franchise (how fast, how long he holds his peak, what he can earn)
 *   an arc   — Early, On time or Late (when the growth comes; defensemen and goalies bloom late more often)
 * Both are rolled when he enters the league. Draft position moves the odds and never decides them,
 * and neither is read off his overall: a sixth-round pick rated 52 can be a Franchise player on a Late arc.
 *
 * What the user sees is a scout's read, not the truth. Knowledge (0–100) builds as he plays;
 * until it is full the read can be wrong, and the way it is wrong is fixed for each player,
 * so more games can only correct a read, never scramble it. Goalies take longer to read.
 *
 * Abilities come from the trait plus games played, never from the overall: a Core player earns
 * his Calling Card once he has proven it, a Franchise player earns it sooner and then Big Stage.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { hashId } from "./ratings";
import { clamp, type HArc, type HPlayer, type HPos, type HTrait } from "./types";

export const TRAIT_LABEL = ["Steady", "Climber", "Core", "Franchise"] as const;
export const TRAIT_NOTE = [
  "Grows at a normal pace.",
  "Grows faster than most while he's young.",
  "Grows fast, holds his peak a year longer, and earns a Calling Card once he has proven it in games.",
  "Grows fastest, holds his peak two years longer, and earns a Calling Card and then Big Stage.",
] as const;
export const ARC_LABEL = ["Early", "On time", "Late"] as const;
export const ARC_NOTE = ["Most of his growth comes by 21. What you see is close to what you get.", "Peaks around 25 to 27.", "Keeps growing into his late twenties."] as const;

/** Growth speed, extra years at his peak, and games needed for the Calling Card, by trait. */
export const GROW = [1, 1.25, 1.5, 1.8] as const;
export const PEAK_BONUS = [0, 0, 1, 2] as const;
export const CARD_GAMES = [0, 0, 120, 60] as const;
export const STAGE_GAMES = 200;
export const FIELD_MAX = 320;
/** Share of the players on teams that hold each trait when a league is seeded. */
export const TRAIT_SHARE = { 3: 0.013, 2: 0.04, 1: 0.16 } as const;

/** Age his growth stops and his decline starts, by position, before the arc and trait move it. */
export const PEAK: Record<HPos, [number, number]> = { C: [25, 30], L: [25, 30], R: [25, 30], D: [26, 31], G: [27, 33] };

export const traitOf = (p: Pick<HPlayer, "dev">): HTrait => clamp(p.dev ?? 0, 0, 3) as HTrait;
export const arcOf = (p: Pick<HPlayer, "arc">): HArc => clamp(p.arc ?? 1, 0, 2) as HArc;

/** [age growth ends, age decline begins] for this player. */
export function peakOf(p: HPlayer): [number, number] {
  const [a, b] = PEAK[p.p];
  const shift = arcOf(p) === 0 ? -2 : arcOf(p) === 2 ? 2 : 0;
  return [a + shift, b + Math.round(shift / 2) + PEAK_BONUS[traitOf(p)]];
}

// ---------------------------------------------------------------- knowledge and games of proof

/** How well his trait is known, 0–100. */
export function knownOf(p: HPlayer): number {
  if (p.dk != null) return clamp(p.dk, 0, 100);
  if (p.st === "dp") return Math.round((p.kn ?? 0) * 0.35);
  const perGame = p.p === "G" ? 0.9 : 0.55;
  return clamp(Math.round(20 + p.gpn * perGame + p.pro * 6), 0, 100);
}
/** NHL games of proof toward his abilities. */
export const fieldTimeOf = (p: HPlayer) => clamp(p.ft ?? p.gpn, 0, FIELD_MAX);

export const hasCard = (p: HPlayer | undefined) => !!p && traitOf(p) >= 2 && fieldTimeOf(p) >= CARD_GAMES[traitOf(p)];
export const hasStage = (p: HPlayer | undefined) => !!p && traitOf(p) === 3 && fieldTimeOf(p) >= STAGE_GAMES;

/** The Calling Card a role earns: its name, what it does, and which two skills it lifts by 2. */
export const CARDS: Record<string, { n: string; note: string; a: [string, string] }> = {
  sniper: { n: "One-Timer", note: "A shot that beats goalies clean.", a: ["sht", "ofs"] },
  playmaker: { n: "Seeing-Eye Pass", note: "Finds the open man through traffic.", a: ["pas", "hnd"] },
  twoway: { n: "200 Feet", note: "Good in all three zones.", a: ["dfs", "ofs"] },
  power: { n: "Net Front", note: "Owns the crease on the power play.", a: ["sht", "phy"] },
  grinder: { n: "Heavy Forecheck", note: "Wears defensemen down.", a: ["phy", "dfs"] },
  checker: { n: "Shadow", note: "Takes the other team's best player away.", a: ["dfs", "skt"] },
  mover: { n: "Quarterback", note: "Runs the power play from the point.", a: ["pas", "ofs"] },
  twowayd: { n: "Minutes Man", note: "Plays half the game without slipping.", a: ["dfs", "skt"] },
  shutdown: { n: "Stopper", note: "Hard minutes, nothing given.", a: ["dfs", "phy"] },
  physical: { n: "Crease Clearer", note: "Nobody stands in front of his net.", a: ["phy", "dfs"] },
  starter: { n: "The Wall", note: "Steals games.", a: ["gre", "gco"] },
  tandem: { n: "The Wall", note: "Steals games.", a: ["gre", "gco"] },
  backup: { n: "The Wall", note: "Steals games.", a: ["gre", "gco"] },
};
export const cardOf = (p: HPlayer) => CARDS[p.role] ?? (CARDS["twoway"] as (typeof CARDS)[string]);

// ---------------------------------------------------------------- what the user sees

export type ReadConf = "none" | "early" | "building" | "strong" | "known";
export const CONF_LABEL: Record<ReadConf, string> = { none: "Too early to tell", early: "Early read", building: "Read firming up", strong: "Strong read", known: "Confirmed" };
const confOf = (kn: number): ReadConf => (kn >= 100 ? "known" : kn >= 80 ? "strong" : kn >= 50 ? "building" : kn >= 15 ? "early" : "none");

export interface TraitRead {
  tier: HTrait | null;
  arc: HArc | null;
  conf: ReadConf;
  known: number;
}
interface Seeded {
  seed: number;
  settings?: { sandbox?: boolean } | undefined;
}

/** The scouts' read on a player's trait and arc. A wrong read is off by one step, and always the same way for him. */
export function traitRead(save: Seeded, p: HPlayer): TraitRead {
  const truth = traitOf(p);
  const arc = arcOf(p);
  const kn = save.settings?.sandbox || hasCard(p) ? 100 : knownOf(p);
  const conf = confOf(kn);
  if (conf === "known") return { tier: truth, arc, conf, known: 100 };
  if (conf === "none") return { tier: null, arc: null, conf, known: kn };
  const u = (hashId(`${save.seed}:${p.id}:tr`) % 1000) / 1000;
  const doubt = 1 - kn / 100;
  let tier: number = truth;
  if (u < 0.6 * doubt) {
    const up = hashId(`${save.seed}:${p.id}:trd`) % 2 === 0;
    tier = truth + (up ? 1 : -1);
    if (tier < 0) tier = 1;
    if (tier > 3) tier = 2;
  }
  const ua = (hashId(`${save.seed}:${p.id}:ar`) % 1000) / 1000;
  let arcRead: number = arc;
  if (ua < 0.5 * doubt) arcRead = arc === 1 ? (hashId(`${save.seed}:${p.id}:ard`) % 2 === 0 ? 0 : 2) : 1;
  return { tier: tier as HTrait, arc: arcRead as HArc, conf, known: kn };
}

export function traitText(r: TraitRead): string {
  if (r.tier == null) return "No read yet";
  return r.conf === "known" ? TRAIT_LABEL[r.tier] : `Reads as ${TRAIT_LABEL[r.tier]}`;
}

/** Potential as the user sees it: exact once he is known or past the age where it's in doubt, a range before that. The truth is always inside the range. */
export function potentialRead(save: Seeded, p: HPlayer): { lo: number; hi: number; mid: number; exact: boolean; text: string } {
  const [, decline] = peakOf(p);
  const kn = save.settings?.sandbox || p.age >= decline - 2 || hasCard(p) ? 100 : knownOf(p);
  if (kn >= 100) return { lo: p.pot, hi: p.pot, mid: p.pot, exact: true, text: String(p.pot) };
  const w = Math.round(2 + (p.p === "G" ? 11 : 9) * (1 - kn / 100));
  const share = 0.15 + ((hashId(`${save.seed}:${p.id}:pot`) % 1000) / 1000) * 0.7;
  const lo = Math.max(p.ovr, Math.max(40, Math.round(p.pot - w * 2 * share)));
  const hi = Math.min(99, Math.max(p.pot, lo + w * 2));
  return { lo, hi, mid: (lo + hi) / 2, exact: lo === hi, text: lo === hi ? String(lo) : `${lo}–${hi}` };
}

// ---------------------------------------------------------------- credit and events

export type DevEventKind = "reveal" | "card" | "stage";
export interface DevEvent {
  id: string;
  kind: DevEventKind;
  trait: HTrait;
}

/** Add knowledge and games of proof, and report what that unlocked. Earning the Calling Card lifts its two skills by 2, once. */
export function credit(p: HPlayer, know: number, games: number, out?: DevEvent[]) {
  const k0 = knownOf(p);
  const f0 = fieldTimeOf(p);
  let k1 = clamp(k0 + know, 0, 100);
  const f1 = Math.min(FIELD_MAX, f0 + games);
  const t = traitOf(p);
  const card = t >= 2 && f0 < CARD_GAMES[t] && f1 >= CARD_GAMES[t];
  const stage = t === 3 && f0 < STAGE_GAMES && f1 >= STAGE_GAMES;
  if (card || stage) k1 = 100;
  p.dk = Math.round(k1 * 10) / 10;
  p.ft = Math.round(f1 * 10) / 10;
  if (card) {
    for (const key of cardOf(p).a) {
      const a = p.a as Record<string, number>;
      if (a[key] != null) a[key] = Math.min(99, (a[key] as number) + 2);
    }
  }
  if (!out) return;
  if (card) out.push({ id: p.id, kind: "card", trait: t });
  else if (k0 < 100 && k1 >= 100) out.push({ id: p.id, kind: "reveal", trait: t });
  if (stage) out.push({ id: p.id, kind: "stage", trait: t });
}

// ---------------------------------------------------------------- handing out traits

/** Odds of [Franchise, Core, Climber] for a prospect at a draft slot. */
function slotOdds(overall: number): [number, number, number] {
  if (overall <= 5) return [0.1, 0.22, 0.3];
  if (overall <= 15) return [0.04, 0.13, 0.26];
  if (overall <= 32) return [0.02, 0.08, 0.22];
  if (overall <= 64) return [0.01, 0.045, 0.17];
  if (overall <= 128) return [0.006, 0.025, 0.12];
  return [0.004, 0.014, 0.08];
}
/** Odds of [Early, On time, Late] by position. */
const ARC_ODDS: Record<HPos, [number, number, number]> = { C: [0.3, 0.5, 0.2], L: [0.3, 0.5, 0.2], R: [0.3, 0.5, 0.2], D: [0.18, 0.47, 0.35], G: [0.1, 0.4, 0.5] };

function rollArc(seed: number, p: HPlayer): HArc {
  const u = (hashId(`${seed}:${p.id}:arc`) % 10000) / 10000;
  const [e, o] = ARC_ODDS[p.p];
  return u < e ? 0 : u < e + o ? 1 : 2;
}

/** A drafted prospect's trait and arc, and his true ceiling: the public view moved by what nobody can see yet. */
export function prospectTrait(seed: number, p: HPlayer, overall: number) {
  const rng = makeRng(mixSeed(seed, `trait:${p.id}`));
  const [f, c, r] = slotOdds(overall);
  const u = rng.next();
  const t: HTrait = u < f ? 3 : u < f + c ? 2 : u < f + c + r ? 1 : 0;
  p.dev = t;
  p.arc = rollArc(seed, p);
  // The ceiling moves with what is hidden: a rare trait lifts it, a late arc hides part of it, and some picks simply miss.
  let pot = p.pot + ([-1.5, 1, 4, 8][t] as number) + (p.arc === 2 ? 2 : p.arc === 0 ? -1 : 0) + rng.normal() * 2.5;
  const gem = overall > 64 && rng.next() < 0.03;
  const bust = overall <= 32 && rng.next() < 0.12;
  if (gem) pot += 7 + rng.next() * 7;
  if (bust) pot -= 6 + rng.next() * 6;
  p.pot = Math.round(clamp(pot, p.ovr, 99));
}

/**
 * Give every player in a new league a trait and an arc. Players are ranked on a hidden talent
 * score (ceiling plus luck, plus a little draft capital when young); the top slices get the rare
 * traits. The luck is wide enough that the best-rated players are not simply the Franchise ones.
 * Young players' ceilings then move with what was rolled, the way a prospect's does.
 */
export function seedTraits(save: { seed: number; players: HPlayer[] }) {
  const rng = makeRng(mixSeed(save.seed, "traits:seed"));
  const rows = save.players.map((p) => {
    const capital = p.dr ? Math.max(0, 1 - Math.log(p.dr[2]) / Math.log(224)) : 0;
    let score = p.pot + rng.normal() * 3.8;
    if (p.age <= 24) score += capital * 2.5;
    const [, decline] = PEAK[p.p];
    if (p.age > decline) score -= (p.age - decline) * 1.2;
    return { p, score, luck: rng.normal() };
  });
  const ranked = rows.filter((r) => r.p.t >= 0).sort((a, b) => b.score - a.score);
  const n = ranked.length;
  const at = (share: number) => ranked[Math.max(0, Math.round(n * share) - 1)]?.score ?? Infinity;
  const cut3 = at(TRAIT_SHARE[3]);
  const cut2 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2]);
  const cut1 = at(TRAIT_SHARE[3] + TRAIT_SHARE[2] + TRAIT_SHARE[1]);
  for (const { p, score, luck } of rows) {
    const t = (n === 0 ? 0 : score >= cut3 ? 3 : score >= cut2 ? 2 : score >= cut1 ? 1 : 0) as HTrait;
    p.dev = t;
    p.arc = rollArc(save.seed, p);
    const [grow] = peakOf(p);
    if (p.age < grow && p.gpn < 164) {
      // Still growing and not yet proven: the ceiling moves with what's hidden.
      const gem = (p.dr?.[2] ?? 300) > 64 && (hashId(`${save.seed}:${p.id}:gem`) % 1000) < 25;
      const pot = p.pot + ([-1.5, 0.5, 3, 6][t] as number) + (p.arc === 2 ? 2 : p.arc === 0 ? -1 : 0) + luck * 1.5 + (gem ? 7 + (hashId(`${save.seed}:${p.id}:gem2`) % 7) : 0);
      p.pot = Math.round(clamp(pot, p.ovr, 99));
    }
    p.dk = knownOf({ ...p, dk: undefined } as unknown as HPlayer);
    p.ft = Math.min(FIELD_MAX, p.gpn);
    if (hasCard(p)) p.dk = 100;
  }
}

/** How many players on teams hold each trait. */
export function traitCensus(players: HPlayer[]): { tiers: [number, number, number, number]; arcs: [number, number, number]; total: number } {
  const tiers: [number, number, number, number] = [0, 0, 0, 0];
  const arcs: [number, number, number] = [0, 0, 0];
  let total = 0;
  for (const p of players) {
    if (p.t < 0) continue;
    total++;
    tiers[traitOf(p)]++;
    arcs[arcOf(p)]++;
  }
  return { tiers, arcs, total };
}
