/**
 * Rebuild NBA — how players change. Every player has a hidden development trait (Standard,
 * Riser, Blue-Chip, Cornerstone) and a hidden ceiling; neither is tied to his current rating,
 * so a 68-rated rookie can be hiding a star. Screens show a read that firms up the more he
 * plays for you and the more you scout him. Ratings move a little during the season for young
 * players who play, and once a year in the summer for everyone.
 */
import { makeRng, mixSeed, type Rng } from "../../games/rng";
import { fitOverall, overallOf } from "./ratings";
import { pushNews, type NbaSave } from "./save";
import { clamp, NATTRS, type NAttr, type NPlayer, type NTrait } from "./types";

export const TRAIT_LABEL = ["Standard", "Riser", "Blue-Chip", "Cornerstone"] as const;
export const TRAIT_NOTE = [
  "Grows at a normal pace and ages like most players.",
  "Improves faster than most while he's young.",
  "Improves quickly, peaks higher, and holds his prime longer.",
  "A franchise talent: the fastest growth, the highest peak, the longest prime.",
] as const;

/** Growth speed by trait, and how much slower each ages. */
export const GROWTH = [0.8, 1.05, 1.32, 1.6] as const;
export const AGING = [1, 0.95, 0.82, 0.68] as const;

/** How sure the read on a player is, 0–100 (100 = known). */
export const knownOf = (p: NPlayer) => clamp(p.dk ?? (p.exp >= 4 ? 100 : 30), 0, 100);

export interface TraitRead {
  /** The trait to show (the truth once known, otherwise the scouts' best guess) and whether it's confirmed. */
  trait: NTrait;
  known: boolean;
  /** "Too early to tell", "Early read", "Strong read", "Confirmed". */
  conf: string;
}

/** What the scouts think his trait is. Wrong guesses get rarer as the read firms up. */
export function traitRead(seed: number, p: NPlayer): TraitRead {
  const kn = knownOf(p);
  if (kn >= 100) return { trait: p.dev, known: true, conf: "Confirmed" };
  if (kn < 25) return { trait: 0, known: false, conf: "Too early to tell" };
  const roll = ((mixSeed(seed, `tr:${p.id}`) >>> 0) % 1000) / 1000;
  const miss = (100 - kn) / 100;
  let guess: number = p.dev;
  if (roll < miss * 0.55) guess = p.dev + (roll < miss * 0.28 ? 1 : -1);
  return { trait: clamp(guess, 0, 3) as NTrait, known: false, conf: kn >= 70 ? "Strong read" : kn >= 45 ? "Building" : "Early read" };
}

/** His ceiling as the scouts see it: a range that always holds the truth and narrows as the read firms up. */
export function potRange(seed: number, p: NPlayer): { lo: number; hi: number; exact: boolean } {
  const kn = p.pr ? p.pr.kn : knownOf(p);
  if (kn >= 100 || p.age >= 28) return { lo: p.pot, hi: p.pot, exact: true };
  const width = Math.max(1, Math.round(((100 - kn) / 100) * 11));
  const off = (mixSeed(seed, `pot:${p.id}`) >>> 0) % (width + 1);
  const lo = clamp(p.pot - off, Math.min(p.ovr, p.pot), 99);
  const hi = clamp(lo + width, p.pot, 99);
  return { lo, hi, exact: false };
}
export function potText(seed: number, p: NPlayer): string {
  const r = potRange(seed, p);
  return r.exact || r.lo === r.hi ? String(r.hi) : `${r.lo}–${r.hi}`;
}

/** A prospect's current rating as the scouts see it (same idea as the ceiling). */
export function ovrRange(seed: number, p: NPlayer): { lo: number; hi: number } {
  const kn = p.pr ? p.pr.kn : 100;
  if (kn >= 100) return { lo: p.ovr, hi: p.ovr };
  const width = Math.max(1, Math.round(((100 - kn) / 100) * 9));
  const off = (mixSeed(seed, `ovr:${p.id}`) >>> 0) % (width + 1);
  const lo = clamp(p.ovr - off, 40, 99);
  return { lo, hi: clamp(lo + width, p.ovr, 99) };
}

const GROW_W: Record<NAttr, number> = { ins: 1, mid: 1, tp: 1.25, ft: 0.8, hnd: 1, pas: 1, orb: 0.5, drb: 0.7, idf: 1, pdf: 1, stl: 0.6, blk: 0.5, ath: 0.25, iq: 1.45 };
const FADE_W: Record<NAttr, number> = { ins: 1.2, mid: 0.3, tp: 0.15, ft: 0.05, hnd: 0.5, pas: 0.2, orb: 1, drb: 0.8, idf: 1.1, pdf: 1.45, stl: 1.2, blk: 1.1, ath: 2.3, iq: -0.35 };

/** Move a player's overall by `delta`, changing the skills that change at his age. */
export function applyChange(p: NPlayer, delta: number, rng: Rng) {
  if (!delta) return;
  const w = delta > 0 ? GROW_W : FADE_W;
  const a = { ...p.a };
  for (const k of NATTRS) a[k] = clamp(a[k] + delta * w[k] * (0.75 + rng.next() * 0.5), 25, 99);
  if (delta > 0 && p.age <= 22) a.ath = clamp(a.ath + delta * 0.5, 25, 99);
  const target = clamp(p.ovr + delta, 40, 99);
  p.a = fitOverall(a, p.p, target);
  p.ovr = overallOf(p.a, p.p);
  // His role in an offense grows and shrinks with him.
  p.td.us = clamp(Math.round(p.td.us + delta * 0.9), 15, 95);
}

/** Credit a game: the read on a young player firms up as he plays. */
export function creditMinutes(p: NPlayer, min: number) {
  if ((p.dk ?? 100) >= 100) return;
  p.dk = clamp((p.dk ?? 30) + min * 0.035, 0, 100);
}

/** Four times a season, young players who are playing can take a step. */
export const DEV_DAYS = [58, 98, 142, 186];
export function inSeasonDev(save: NbaSave) {
  if (!DEV_DAYS.includes(save.day)) return;
  const rng = makeRng(mixSeed(save.seed, `dev:${save.season}:${save.day}`));
  for (const p of save.players) {
    if (p.t < 0 || p.age > 25 || p.pot - p.ovr < 2 || (!p.s.gp && p.r !== "gl" && p.r !== "tw")) continue;
    const mpg = p.s.gp ? p.s.min / p.s.gp : 0;
    const coach = save.fo[p.t]?.coach.dev ?? 70;
    const chance = [0.16, 0.27, 0.4, 0.55][p.dev]! * (mpg >= 24 ? 1.25 : mpg >= 12 ? 1 : p.r === "gl" || p.r === "tw" ? 0.8 : 0.45) * (1 + (coach - 70) * 0.008) * (p.age <= 21 ? 1.2 : 1);
    if (rng.next() >= chance) continue;
    const before = p.ovr;
    applyChange(p, 1, rng);
    if (p.t === save.team && p.ovr > before) pushNews(save, { k: "dev", t: `${p.n} is getting better (${before} → ${p.ovr})`, x: mpg >= 12 ? "The minutes are paying off." : "He's putting in the work behind the scenes.", tm: p.t, p: p.id });
  }
}

export interface YearChange {
  d: number;
  why: string[];
}

/** The summer: one season's change for one player, with the reasons. */
export function yearlyChange(save: NbaSave, p: NPlayer, rng: Rng): YearChange {
  const why: string[] = [];
  const age = p.age;
  const mins = p.s.min;
  const coach = p.t >= 0 ? (save.fo[p.t]?.coach.dev ?? 70) : 68;
  let d = 0;
  if (age <= 27 && p.pot > p.ovr) {
    const rate = age <= 21 ? 0.34 : age <= 23 ? 0.28 : age <= 25 ? 0.2 : 0.11;
    let g = (p.pot - p.ovr) * rate * GROWTH[p.dev];
    if (mins >= 1400) {
      g *= 1.15;
      why.push("Played real minutes");
    } else if (mins < 300 && p.exp > 0 && (p.r === "gl" || p.r === "tw")) {
      why.push("Got his minutes in the G League");
    } else if (mins < 300 && p.exp > 0) {
      g *= 0.78;
      why.push("Barely played");
    }
    if (coach >= 82) {
      g *= 1.1;
      why.push("Good development staff");
    } else if (coach <= 60) g *= 0.92;
    d += g + rng.normal() * 1.1;
    if (g >= 2.5) why.unshift(age <= 22 ? "Young and still growing into his game" : "Still improving");
  } else if (age <= 30) {
    d += rng.normal() * 1.15 - (age >= 29 ? 0.25 : 0);
  } else {
    const fall = (age <= 31 ? 0.6 : age <= 32 ? 1.0 : age <= 33 ? 1.5 : age <= 34 ? 2.0 : age <= 36 ? 2.6 : 3.3) * AGING[p.dev];
    d -= fall + Math.abs(rng.normal()) * 0.9 - 0.45;
    why.push(age >= 34 ? "Age is catching up with him" : "Past his athletic peak");
    if (p.dev >= 2) why.push("Aging better than most");
  }
  // Breakouts and stalls.
  const r = rng.next();
  if (age <= 25 && r < 0.06 + p.dev * 0.015) {
    const jump = 2 + rng.int(3);
    d += jump;
    p.pot = clamp(p.pot + Math.round(jump * 0.8), p.ovr, 99);
    why.unshift("A breakout summer");
  } else if (age <= 25 && r > 0.955) {
    p.pot = clamp(p.pot - (2 + rng.int(3)), p.ovr, 99);
    d -= 0.5;
    why.unshift("His development stalled");
  }
  if (p.inj && p.inj.d >= 150) {
    d -= 1.5 + rng.next() * 1.5;
    why.unshift("Coming back from a major injury");
  }
  return { d: Math.round(clamp(d, -7, 7)), why: why.slice(0, 3) };
}

/** Apply the summer to everyone on a team, a free agent, or a draft-and-stash player. */
export function progressAll(save: NbaSave) {
  for (const p of save.players) {
    if (p.t <= -2) continue;
    const rng = makeRng(mixSeed(save.seed, `prog:${save.season}:${p.id}`));
    const ch = yearlyChange(save, p, rng);
    const before = p.ovr;
    applyChange(p, ch.d, rng);
    if (p.age >= 28) p.pot = p.ovr;
    else p.pot = Math.max(p.pot, p.ovr);
    p.chg = { d: p.ovr - before, why: ch.why };
  }
  anchorLeague(save);
}

/**
 * Keep the league's spread of talent where it started: the best player is about a 96, the
 * 30th about an 87, and so on down. Without this, ratings creep up a little every summer and
 * in ten years half the league is a star. Players keep their order; only the numbers are pulled back.
 */
/** League averages of every skill and tendency among the best 360 players (the ones who play). */
export function leagueMeans(players: NPlayer[]): Record<string, number> {
  const top = players
    .filter((p) => p.t >= -1)
    .sort((a, b) => b.ovr - a.ovr)
    .slice(0, 360);
  const out: Record<string, number> = {};
  const n = Math.max(1, top.length);
  for (const k of NATTRS) out[k] = top.reduce((s, p) => s + p.a[k], 0) / n;
  for (const k of ["us", "t3", "rim", "fd"] as const) out[`td:${k}`] = top.reduce((s, p) => s + p.td[k], 0) / n;
  return out;
}

export function anchorLeague(save: NbaSave) {
  if (!save.norm?.length) return;
  const rng = makeRng(mixSeed(save.seed, `anchor:${save.season}`));
  const list = save.players.filter((p) => p.t >= -1).sort((a, b) => b.ovr - a.ovr || b.pot - a.pot);
  list.forEach((p, i) => {
    const target = save.norm[Math.min(i, save.norm.length - 1)]!;
    const gap = target - p.ovr;
    if (Math.abs(gap) < 1) return;
    const before = p.ovr;
    applyChange(p, Math.round(gap * 0.8), rng);
    p.td.us = clamp(p.td.us - Math.round((p.ovr - before) * 0.9), 15, 95);
    if (p.chg) p.chg.d += p.ovr - before;
    p.pot = Math.max(p.ovr, Math.min(99, p.pot + Math.round((p.ovr - before) * 0.6)));
  });
  // The mix of skills: shift everyone by the league's drift in each skill, then settle each player back on his overall.
  if (save.normA) {
    const now = leagueMeans(save.players);
    const shift: Partial<Record<NAttr, number>> = {};
    for (const k of NATTRS) shift[k] = (save.normA[k] ?? now[k]!) - now[k]!;
    const tshift = { us: 0, t3: 0, rim: 0, fd: 0 };
    for (const k of ["us", "t3", "rim", "fd"] as const) tshift[k] = (save.normA[`td:${k}`] ?? now[`td:${k}`]!) - now[`td:${k}`]!;
    for (const p of list) {
      const a = { ...p.a };
      for (const k of NATTRS) a[k] = clamp(a[k] + shift[k]!, 25, 99);
      p.a = fitOverall(a, p.p, p.ovr);
      p.ovr = overallOf(p.a, p.p);
      p.td.us = clamp(Math.round(p.td.us + tshift.us), 15, 95);
      p.td.t3 = clamp(Math.round(p.td.t3 + tshift.t3 * (p.td.t3 >= 8 ? 1 : 0.2)), 0, 88);
      p.td.rim = clamp(Math.round(p.td.rim + tshift.rim), 18, 95);
      p.td.fd = clamp(Math.round(p.td.fd + tshift.fd), 5, 99);
    }
  }
}

/** A young player whose trait has shown itself: at 100 the read is confirmed. */
export function revealNews(save: NbaSave, p: NPlayer, before: number) {
  if (before < 100 && knownOf(p) >= 100 && p.t === save.team && p.dev >= 1) {
    pushNews(save, { k: "dev", t: `The staff is sure about ${p.n}: ${TRAIT_LABEL[p.dev]}`, x: TRAIT_NOTE[p.dev], tm: p.t, p: p.id });
  }
}
