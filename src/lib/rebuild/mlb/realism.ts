/**
 * Rebuild MLB — the realism check. Sims seasons and compares league numbers with real MLB. Used by the
 * tests and the site admin's "Realism check" on the Rebuild front door; if the engine drifts, the
 * targets catch it. Pure.
 *
 * `real` is the 2026 figure and `lo`/`hi` the band the sim has to land in. The bands cover the real
 * range of 2024-26 (read from MLB's public stats feed on December 22, 2026) plus a little room.
 */
import type { MlbPack } from "./pack";
import { newSave, openSeason, simToEnd, type MlbSave } from "./season";
import { B, PI } from "./types";

export const MLB_TARGETS = {
  rpg: { label: "Runs per team per game", real: 4.48, lo: 4.25, hi: 4.7 },
  avg: { label: "Batting average", real: 0.244, lo: 0.239, hi: 0.25 },
  obp: { label: "On-base percentage", real: 0.319, lo: 0.309, hi: 0.324 },
  slg: { label: "Slugging percentage", real: 0.401, lo: 0.39, hi: 0.412 },
  hr: { label: "Home runs per team per game", real: 1.15, lo: 1.07, hi: 1.22 },
  k: { label: "Strikeout rate %", real: 22.1, lo: 21.4, hi: 23.2 },
  bb: { label: "Walk rate %", real: 8.9, lo: 7.9, hi: 9.2 },
  era: { label: "ERA", real: 4.17, lo: 3.95, hi: 4.4 },
  sb: { label: "Steals per team per game", real: 0.68, lo: 0.6, hi: 0.8 },
  sbPct: { label: "Steal success %", real: 77, lo: 74, hi: 81 },
  dbl: { label: "Doubles per team per game", real: 1.54, lo: 1.45, hi: 1.68 },
  gdp: { label: "Double plays grounded into per team per game", real: 0.65, lo: 0.55, hi: 0.75 },
  hr30: { label: "Hitters with 30 home runs", real: 22, lo: 16, hi: 36 },
  k200: { label: "Pitchers with 200 strikeouts", real: 13, lo: 8, hi: 18 },
  ip162: { label: "Pitchers with 162 innings", real: 46, lo: 36, hi: 62 },
  gs30: { label: "Pitchers with 30 starts", real: 44, lo: 36, hi: 62 },
  g150: { label: "Hitters with 150 games", real: 78, lo: 52, hi: 92 },
  cg: { label: "Complete games", real: 21, lo: 8, hi: 40 },
  avg300: { label: "Qualified .300 hitters", real: 7, lo: 3, hi: 16 },
  winSd: { label: "Spread of team wins (standard deviation)", real: 10.8, lo: 9, hi: 14 },
  maxW: { label: "Most wins", real: 103, lo: 96, hi: 110 },
  minW: { label: "Fewest wins", real: 58, lo: 46, hi: 66 },
  homeWin: { label: "Home team win %", real: 53, lo: 51, hi: 56 },
  extras: { label: "Games to extra innings %", real: 8.5, lo: 6, hi: 11 },
  sv30: { label: "Pitchers with 30 saves", real: 11, lo: 5, hi: 15 },
} as const;

export type MlbRealismKey = keyof typeof MLB_TARGETS;
export interface MlbRealismReport {
  seasons: number;
  values: Record<MlbRealismKey, number>;
  misses: MlbRealismKey[];
  leaders: { hr: number; k: number; wins: number };
}

/** League numbers from one or more finished regular seasons, averaged. */
export function measure(saves: MlbSave[]): MlbRealismReport {
  const acc: Record<string, number> = {};
  const add = (k: string, v: number) => (acc[k] = (acc[k] ?? 0) + v);
  for (const save of saves) {
    let pa = 0, ab = 0, h = 0, d = 0, t = 0, hr = 0, bb = 0, k = 0, hbp = 0, sf = 0, sb = 0, cs = 0, gdp = 0, hr30 = 0, a300 = 0, maxHr = 0, g150 = 0, gs30 = 0;
    for (const line of Object.values(save.bat)) {
      pa += line[B.pa]; ab += line[B.ab]; h += line[B.h]; d += line[B.d]; t += line[B.t]; hr += line[B.hr]; bb += line[B.bb]; k += line[B.k]; hbp += line[B.hbp]; sf += line[B.sf]; sb += line[B.sb]; cs += line[B.cs]; gdp += line[B.gdp];
      if (line[B.hr] >= 30) hr30++;
      if (line[B.g] >= 150) g150++;
      if (line[B.pa] >= 502 && line[B.h] / line[B.ab] >= 0.3) a300++;
      maxHr = Math.max(maxHr, line[B.hr]);
    }
    let er = 0, outs = 0, k200 = 0, ip162 = 0, cg = 0, sv30 = 0, maxK = 0, maxW = 0;
    for (const line of Object.values(save.pit)) {
      er += line[PI.er]; outs += line[PI.outs]; cg += line[PI.cg];
      if (line[PI.k] >= 200) k200++;
      if (line[PI.gs] >= 30) gs30++;
      if (line[PI.outs] >= 486) ip162++;
      if (line[PI.sv] >= 30) sv30++;
      maxK = Math.max(maxK, line[PI.k]);
      maxW = Math.max(maxW, line[PI.w]);
    }
    const played = save.games.filter((g) => g.hs != null);
    const tg = played.length * 2;
    const runs = save.rec.reduce((n, r) => n + r.rs, 0);
    const wins = save.rec.map((r) => (r.w / Math.max(1, r.w + r.l)) * 162);
    const mean = wins.reduce((a, b) => a + b, 0) / wins.length;
    add("rpg", runs / tg);
    add("avg", h / ab);
    add("obp", (h + bb + hbp) / (ab + bb + hbp + sf));
    add("slg", (h + d + 2 * t + 3 * hr) / ab);
    add("hr", hr / tg);
    add("k", (k / pa) * 100);
    add("bb", (bb / pa) * 100);
    add("era", (er * 27) / outs);
    add("sb", sb / tg);
    add("sbPct", (sb / Math.max(1, sb + cs)) * 100);
    add("dbl", d / tg);
    add("gdp", gdp / tg);
    add("hr30", hr30);
    add("k200", k200);
    add("ip162", ip162);
    add("cg", cg);
    add("gs30", gs30);
    add("g150", g150);
    add("avg300", a300);
    add("winSd", Math.sqrt(wins.reduce((a, b) => a + (b - mean) ** 2, 0) / wins.length));
    add("maxW", Math.max(...wins));
    add("minW", Math.min(...wins));
    add("homeWin", (played.filter((g) => (g.hs as number) > (g.as as number)).length / played.length) * 100);
    add("extras", (played.filter((g) => (g.inn ?? 9) > 9).length / played.length) * 100);
    add("sv30", sv30);
    add("lhr", maxHr);
    add("lk", maxK);
    add("lw", maxW);
  }
  const n = Math.max(1, saves.length);
  const values = {} as Record<MlbRealismKey, number>;
  const misses: MlbRealismKey[] = [];
  for (const key of Object.keys(MLB_TARGETS) as MlbRealismKey[]) {
    const v = (acc[key] ?? 0) / n;
    values[key] = Math.round(v * 1000) / 1000;
    if (v < MLB_TARGETS[key].lo || v > MLB_TARGETS[key].hi) misses.push(key);
  }
  return { seasons: saves.length, values, misses, leaders: { hr: Math.round((acc["lhr"] ?? 0) / n), k: Math.round((acc["lk"] ?? 0) / n), wins: Math.round((acc["lw"] ?? 0) / n) } };
}

/** Sim `n` first seasons from the pack with different seeds (regular season only) and measure them. */
export function simSeasons(pack: MlbPack, n: number, seed = 1): MlbRealismReport {
  const saves: MlbSave[] = [];
  for (let i = 0; i < n; i++) {
    const save = newSave(pack, 0, 200, seed + i * 7919);
    save.assist["roster"] = true;
    openSeason(save);
    simToEnd(save, { stopAtPost: true });
    saves.push(save);
  }
  return measure(saves);
}
