/**
 * Rebuild NBA — how a player feels about where he is, and why. The number (0–100) drifts
 * toward what his situation says: minutes against what he expects, winning, his contract,
 * his coach. The same reasons drive the weekly change (people.ts) and what the screen shows.
 */
import { mixSeed } from "../../games/rng";
import { standings } from "./league";
import { lastYear, type NbaSave } from "./save";
import type { NPlayer } from "./types";

export interface MoodFactor {
  v: number;
  why: string;
}

export function moodFactors(save: NbaSave, p: NPlayer): MoodFactor[] {
  const out: MoodFactor[] = [];
  if (p.t < 0) return out;
  const row = standings(save)[p.t];
  const gp = row ? row.w + row.l : 0;
  const want = p.want ?? 0;
  if (p.s.gp >= 8 && p.r !== "gl" && !p.inj) {
    const mpg = p.s.min / p.s.gp;
    if (want >= 12 && mpg < want - 6) out.push({ v: -Math.min(26, (want - mpg) * 1.7), why: `Wants more minutes: he's getting ${Math.round(mpg)}, expects about ${want}.` });
    else if (mpg >= want + 4 && want > 0) out.push({ v: 8, why: "Playing more than he expected." });
  }
  if (p.r === "gl" && p.ovr >= 70) out.push({ v: -10, why: "Doesn't think he belongs in the G League." });
  if (row && gp >= 15) {
    if (row.pct >= 0.62) out.push({ v: 10, why: "Likes winning." });
    else if (row.pct <= 0.36 && p.age >= 27 && p.ovr >= 80) out.push({ v: -14, why: "Tired of losing. He wants to compete while he's in his prime." });
    else if (row.pct <= 0.36 && p.age <= 23) out.push({ v: 3, why: "Getting to play through mistakes on a young team." });
  }
  if (p.c && lastYear(p) === save.season && p.c.k !== "tw" && p.c.k !== "d10" && p.ovr >= 76 && save.phase !== "off") out.push({ v: -6, why: "In the last year of his deal with no extension." });
  if (p.c && p.c.at !== undefined && p.c.s === save.season && (p.c.y.length >= 3 || p.c.k === "max")) out.push({ v: 9, why: "Just signed a long deal." });
  const coach = save.fo[p.t]?.coach;
  if (coach) {
    if (coach.ppl >= 82) out.push({ v: 6, why: `Gets along with ${coach.n}.` });
    else if (coach.ppl <= 58) out.push({ v: -6, why: `Doesn't click with ${coach.n}.` });
  }
  // Year after year of losing wears a star down.
  if (p.ovr >= 82 && p.age >= 24) {
    const past = save.hist.slice(-2).filter((h) => (h.rec[p.t]?.[2] ?? 6) <= 1).length;
    if (past === 2) out.push({ v: -16, why: "Two straight seasons without a playoff series. He's running out of patience." });
    else if (past === 1 && row && gp >= 25 && row.pct < 0.42) out.push({ v: -8, why: "Last season went nowhere and this one looks the same." });
  }
  if (p.dem) out.push({ v: -12, why: "He asked for a trade and he's still here." });
  const mk = save.teams[p.t]?.mk ?? 3;
  if (mk >= 5 && p.ovr >= 84) out.push({ v: 4, why: "Enjoys the big stage." });
  return out;
}

/** Where his mood is heading. */
export function moodTarget(save: NbaSave, p: NPlayer): number {
  // Some players shrug things off and some don't.
  const nature = ((mixSeed(save.seed, `mood:${p.id}`) >>> 0) % 31) - 16;
  return Math.max(5, Math.min(96, 60 + nature + moodFactors(save, p).reduce((s, f) => s + f.v, 0)));
}

export function moodWord(mo: number): string {
  return mo >= 75 ? "Happy" : mo >= 56 ? "Content" : mo >= 40 ? "Restless" : mo >= 25 ? "Unhappy" : "Wants out";
}

export function moodOf(save: NbaSave, p: NPlayer): { word: string; why: string[] } {
  const f = moodFactors(save, p).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  return { word: moodWord(p.mo), why: f.length ? f.slice(0, 3).map((x) => x.why) : ["Nothing is bothering him."] };
}
