/**
 * Rebuild NHL — the realism check. Pure.
 *
 * The sim is measured against real league numbers that the data build measured from real
 * games (pack.targets), not against remembered ones. NHL_BANDS says how close each measure
 * has to be. Retune engine.ts TUNE against this, never by feel.
 */
import { advanceDay } from "./flow";
import type { HTargets } from "./pack";
import { standings, zeroLeague, type HSave } from "./season";
import { pts, type HStat } from "./types";

export type RealismKey = "gpg" | "spg" | "sv" | "ppPct" | "ppOpp" | "pim" | "hits" | "blocks" | "apg" | "fifty" | "forty" | "hundred" | "leader" | "goalLeader" | "ptsSd" | "best" | "worst" | "otShare" | "shutouts";

export interface Band {
  label: string;
  /** Allowed gap from the real number: a share of it (rel) or a fixed amount (abs). */
  rel?: number;
  abs?: number;
  digits: number;
}
export const NHL_BANDS: Record<RealismKey, Band> = {
  gpg: { label: "Goals per team per game", rel: 0.05, digits: 2 },
  spg: { label: "Shots per team per game", rel: 0.04, digits: 1 },
  sv: { label: "Save percentage", abs: 0.005, digits: 3 },
  ppPct: { label: "Power-play success", abs: 0.018, digits: 3 },
  ppOpp: { label: "Power plays per team per game", rel: 0.08, digits: 2 },
  pim: { label: "Penalty minutes per team per game", rel: 0.12, digits: 1 },
  hits: { label: "Hits per team per game", rel: 0.08, digits: 1 },
  blocks: { label: "Blocked shots per team per game", rel: 0.08, digits: 1 },
  apg: { label: "Assists per goal", abs: 0.07, digits: 2 },
  fifty: { label: "50-goal scorers", abs: 2.5, digits: 1 },
  forty: { label: "40-goal scorers", abs: 5, digits: 1 },
  hundred: { label: "100-point scorers", abs: 4, digits: 1 },
  leader: { label: "Scoring leader's points", rel: 0.12, digits: 0 },
  goalLeader: { label: "Goal leader's goals", rel: 0.15, digits: 0 },
  ptsSd: { label: "Spread of standings points", rel: 0.2, digits: 1 },
  best: { label: "Best team's points", rel: 0.07, digits: 0 },
  worst: { label: "Worst team's points", rel: 0.16, digits: 0 },
  otShare: { label: "Games decided after regulation", abs: 0.03, digits: 3 },
  shutouts: { label: "Shutouts in a season", rel: 0.25, digits: 0 },
};

/** League numbers of the games this save has simulated so far this season (per team per game where that applies). */
export function measure(save: HSave): Record<RealismKey, number> {
  const L = save.lg;
  const tg = Math.max(1, L.games * 2);
  const rows = standings(save);
  const ptsList = rows.map((r) => r.pts);
  const mean = ptsList.reduce((s, x) => s + x, 0) / ptsList.length;
  const sd = Math.sqrt(ptsList.reduce((s, x) => s + (x - mean) ** 2, 0) / ptsList.length);
  // Counting stats are scaled to an 82-game pace so they compare with the real seasons they were measured on.
  const gp = Math.max(1, Math.max(...rows.map((r) => r.gp)));
  const scale = 82 / gp;
  let fifty = 0;
  let forty = 0;
  let hundred = 0;
  let leader = 0;
  let goalLeader = 0;
  for (const s of Object.values(save.stats) as HStat[]) {
    const g = (s.g ?? 0) * scale;
    const p = pts(s) * scale;
    if (g >= 50) fifty++;
    if (g >= 40) forty++;
    if (p >= 100) hundred++;
    leader = Math.max(leader, p);
    goalLeader = Math.max(goalLeader, g);
  }
  return {
    gpg: L.goals / tg,
    spg: L.sog / tg,
    sv: 1 - L.goals / Math.max(1, L.sog),
    ppPct: L.ppn ? L.ppg / L.ppn : 0,
    ppOpp: L.ppn / tg,
    pim: L.pim / tg,
    hits: L.hits / tg,
    blocks: L.blk / tg,
    apg: L.goals ? L.ast / L.goals : 0,
    fifty,
    forty,
    hundred,
    leader,
    goalLeader,
    ptsSd: sd * Math.sqrt(scale),
    best: Math.max(...ptsList) * scale,
    worst: Math.min(...ptsList) * scale,
    otShare: L.games ? L.ot / L.games : 0,
    shutouts: (L.shut * 1312) / Math.max(1, L.games),
  };
}

export interface RealismRow {
  key: RealismKey;
  label: string;
  real: number;
  sim: number;
  ok: boolean;
  digits: number;
}
export function compare(sim: Record<RealismKey, number>, real: HTargets): RealismRow[] {
  return (Object.keys(NHL_BANDS) as RealismKey[]).map((key) => {
    const band = NHL_BANDS[key];
    const r = real[key];
    const gap = Math.abs(sim[key] - r);
    const ok = band.abs != null ? gap <= band.abs : gap <= Math.abs(r) * (band.rel ?? 0.1);
    return { key, label: band.label, real: r, sim: sim[key], ok, digits: band.digits };
  });
}

/** Wipe this season's results and stats so a whole season can be simulated from opening night (testing only). */
export function resetSeason(save: HSave) {
  for (const g of save.schedule) {
    delete g.hs;
    delete g.as;
    delete g.ot;
    delete g.real;
  }
  save.stats = {};
  save.lg = zeroLeague();
  save.day = 0;
  save.phase = "season";
  save.paid = save.teams.map(() => 0);
  save.lt = save.teams.map(() => 0);
  save.last = save.teams.map(() => -9);
  for (const p of save.players) {
    if (p.inj) delete p.inj;
    if (p.st === "ir" || p.st === "ltir") p.st = "nhl";
  }
}

/** Sim the regular season to its end (stops when the playoffs are seeded). */
export function simRegularSeason(save: HSave) {
  let guard = 0;
  while (save.phase === "season" && guard++ < 400) advanceDay(save, { upkeepMine: () => true });
}
