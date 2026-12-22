/**
 * Rebuild NBA — coaching systems. A system sets a team's tempo and shot diet and fits some
 * players better than others; a good fit lifts the team a little, a bad one costs a little.
 */
import type { NPlayer } from "./types";

export interface System {
  k: string;
  name: string;
  note: string;
  pace: number;
  three: number;
  /** How well one player fits, −1…1. */
  fit: (p: NPlayer) => number;
}

const z = (v: number, mid: number, span: number) => Math.max(-1, Math.min(1, (v - mid) / span));

export const SYSTEMS: System[] = [
  { k: "space", name: "Pace and space", note: "Push the ball, spread the floor, let it fly from three.", pace: 1, three: 2, fit: (p) => z(p.a.tp, 74, 14) * 0.7 + z(p.a.ath, 70, 18) * 0.3 },
  { k: "motion", name: "Motion", note: "Constant cutting and passing. Everyone touches the ball.", pace: 0, three: 1, fit: (p) => z(p.a.pas, 68, 16) * 0.5 + z(p.a.iq, 72, 14) * 0.5 },
  { k: "star", name: "Star-driven", note: "The ball goes to your best player and everyone plays off him.", pace: 0, three: 0, fit: (p) => (p.td.us >= 70 ? z(p.ovr, 82, 8) : z(p.a.tp, 72, 16) * 0.6 + z(p.a.pdf, 70, 16) * 0.4) },
  { k: "inside", name: "Inside-out", note: "Play through the post and the paint, kick out when the defense collapses.", pace: -1, three: -1, fit: (p) => z(p.a.ins, 76, 14) * 0.6 + z(p.a.orb, 60, 22) * 0.4 },
  { k: "grind", name: "Grit and grind", note: "Slow it down, defend every possession, win ugly.", pace: -2, three: -1, fit: (p) => z(p.a.pdf, 70, 14) * 0.45 + z(p.a.idf, 68, 16) * 0.35 + z(p.a.drb, 62, 20) * 0.2 },
  { k: "run", name: "Seven seconds", note: "Run on everything. Shots come early in the clock.", pace: 2, three: 1, fit: (p) => z(p.a.ath, 72, 14) * 0.6 + z(p.a.hnd, 68, 18) * 0.4 },
  { k: "switch", name: "Switch everything", note: "Long, quick defenders who can guard anyone. Offense comes from stops.", pace: 0, three: 0, fit: (p) => z(p.a.pdf, 72, 12) * 0.6 + z(p.a.ath, 72, 14) * 0.4 - (p.ht >= 84 && p.a.pdf < 60 ? 0.5 : 0) },
  { k: "balanced", name: "Balanced", note: "No hard identity. Fits every roster a little.", pace: 0, three: 0, fit: () => 0.25 },
];

export const systemOf = (k: string | undefined): System => SYSTEMS.find((s) => s.k === k) ?? SYSTEMS[SYSTEMS.length - 1]!;

/** A roster's fit with a system, −1…1, weighted toward the players who play. */
export function rosterFit(players: NPlayer[], k: string | undefined): number {
  const sys = systemOf(k);
  const top = [...players].sort((a, b) => b.ovr - a.ovr).slice(0, 9);
  if (!top.length) return 0;
  let s = 0;
  let w = 0;
  top.forEach((p, i) => {
    const wt = i < 5 ? 1.4 : 0.8;
    s += sys.fit(p) * wt;
    w += wt;
  });
  return s / w;
}

/** The system that suits a roster best. */
export function bestSystem(players: NPlayer[]): string {
  let best = SYSTEMS[0]!;
  let bv = -9;
  for (const s of SYSTEMS) {
    const v = rosterFit(players, s.k);
    if (v > bv) {
      bv = v;
      best = s;
    }
  }
  return best.k;
}

export function fitWord(v: number): string {
  return v >= 0.45 ? "Great fit" : v >= 0.2 ? "Good fit" : v >= -0.05 ? "Fine" : v >= -0.3 ? "Awkward fit" : "Poor fit";
}
