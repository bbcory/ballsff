/**
 * Rebuild — the realism check. Sims seasons and compares league-wide averages
 * with real NFL numbers. Used by the tests and the admin "Realism check" tool;
 * if the engine drifts, the targets catch it. Pure.
 */
import type { RebuildPack } from "./pack";
import { newSave, simWeek, SEASON_OVER, type RebuildSave } from "./season";
import type { StatLine } from "./types";

/**
 * Real NFL league averages (recent seasons, rounded; from public season totals).
 * `lo`/`hi` are the band the sim must land in.
 */
export const NFL_TARGETS = {
  ppg: { label: "Points per team per game", real: 22.5, lo: 20.5, hi: 24.5 },
  comp: { label: "Completion %", real: 65.0, lo: 62.5, hi: 67.5 },
  ypa: { label: "Passing yards per attempt", real: 6.9, lo: 6.4, hi: 7.4 },
  sackRate: { label: "Sacks per dropback %", real: 6.8, lo: 5.6, hi: 8.0 },
  intRate: { label: "Interceptions per attempt %", real: 2.2, lo: 1.7, hi: 2.8 },
  ypc: { label: "Rushing yards per carry", real: 4.4, lo: 4.0, hi: 4.8 },
  passAtt: { label: "Pass attempts per team per game", real: 33, lo: 29.5, hi: 36.5 },
  rushAtt: { label: "Rushing attempts per team per game", real: 27, lo: 23.5, hi: 30 },
  fgPct: { label: "Field goal %", real: 85, lo: 80, hi: 90 },
  d3: { label: "Third-down conversion %", real: 39, lo: 34, hi: 44 },
  to: { label: "Turnovers per team per game", real: 1.25, lo: 0.95, hi: 1.55 },
  punts: { label: "Punts per team per game", real: 3.8, lo: 3.0, hi: 4.6 },
  homeWin: { label: "Home team win %", real: 54, lo: 49, hi: 59 },
  ot: { label: "Games to overtime %", real: 5.5, lo: 2.5, hi: 9.5 },
} as const;

export type RealismKey = keyof typeof NFL_TARGETS;

export interface RealismReport {
  games: number;
  values: Record<RealismKey, number>;
  /** Keys outside their band. */
  misses: RealismKey[];
  /** Season leaders, averaged across simmed seasons (sanity: 4,500-yard passers, 1,500-yard rushers). */
  leaders: { passYds: number; rushYds: number; recYds: number; sacks: number };
}

/** Average league numbers from the box scores in one or more finished saves. */
export function measure(saves: RebuildSave[]): RealismReport {
  const t: StatLine & { games: number; pts: number; d3c: number; d3a: number; to: number; homeW: number; decided: number; ot: number; teamGames: number } = {
    games: 0,
    pts: 0,
    d3c: 0,
    d3a: 0,
    to: 0,
    homeW: 0,
    decided: 0,
    ot: 0,
    teamGames: 0,
  };
  const lead = { passYds: 0, rushYds: 0, recYds: 0, sacks: 0 };
  let sums = { pc: 0, pa: 0, py: 0, sk: 0, int: 0, ra: 0, ry: 0, fgm: 0, fga: 0, pn: 0 };
  for (const save of saves) {
    for (const g of save.schedule) {
      const box = save.box[g.id];
      if (!box || g.po) continue;
      t.games++;
      t.teamGames += 2;
      t.pts += box.team[0].pts + box.team[1].pts;
      t.d3c += box.team[0].d3c + box.team[1].d3c;
      t.d3a += box.team[0].d3a + box.team[1].d3a;
      t.to += box.team[0].to + box.team[1].to;
      if (g.ot) t.ot++;
      if ((g.hs ?? 0) !== (g.as ?? 0)) {
        t.decided++;
        if ((g.hs ?? 0) > (g.as ?? 0)) t.homeW++;
      }
      for (const line of Object.values(box.players)) {
        sums = {
          pc: sums.pc + (line.pc ?? 0),
          pa: sums.pa + (line.pa ?? 0),
          py: sums.py + (line.py ?? 0),
          sk: sums.sk + (line.sk ?? 0),
          int: sums.int + (line.int ?? 0),
          ra: sums.ra + (line.ra ?? 0),
          ry: sums.ry + (line.ry ?? 0),
          fgm: sums.fgm + (line.fgm ?? 0),
          fga: sums.fga + (line.fga ?? 0),
          pn: sums.pn + (line.pn ?? 0),
        };
      }
    }
    // Season leaders over simulated games only (scaled to 17 games).
    const per: Record<string, StatLine> = {};
    let weeks = 0;
    const seen = new Set<number>();
    for (const g of save.schedule) {
      const box = save.box[g.id];
      if (!box || g.po) continue;
      if (!seen.has(g.week)) {
        seen.add(g.week);
        weeks++;
      }
      for (const [id, line] of Object.entries(box.players)) {
        const p = (per[id] ??= {});
        p.py = (p.py ?? 0) + (line.py ?? 0);
        p.ry = (p.ry ?? 0) + (line.ry ?? 0);
        p.wy = (p.wy ?? 0) + (line.wy ?? 0);
        p.sks = (p.sks ?? 0) + (line.sks ?? 0);
      }
    }
    const scale = weeks ? 17 / Math.max(1, weeks * (16 / 17)) : 0;
    const top = (k: "py" | "ry" | "wy" | "sks") => Math.max(0, ...Object.values(per).map((l) => l[k] ?? 0)) * scale;
    lead.passYds += top("py");
    lead.rushYds += top("ry");
    lead.recYds += top("wy");
    lead.sacks += top("sks");
  }
  const tg = Math.max(1, t.teamGames);
  const values: Record<RealismKey, number> = {
    ppg: t.pts / tg,
    comp: (100 * sums.pc) / Math.max(1, sums.pa),
    ypa: sums.py / Math.max(1, sums.pa),
    sackRate: (100 * sums.sk) / Math.max(1, sums.pa + sums.sk),
    intRate: (100 * sums.int) / Math.max(1, sums.pa),
    ypc: sums.ry / Math.max(1, sums.ra),
    passAtt: sums.pa / tg,
    rushAtt: sums.ra / tg,
    fgPct: (100 * sums.fgm) / Math.max(1, sums.fga),
    d3: (100 * t.d3c) / Math.max(1, t.d3a),
    to: t.to / tg,
    punts: sums.pn / tg,
    homeWin: (100 * t.homeW) / Math.max(1, t.decided),
    ot: (100 * t.ot) / Math.max(1, t.games),
  };
  const n = Math.max(1, saves.length);
  const misses = (Object.keys(NFL_TARGETS) as RealismKey[]).filter((k) => values[k] < NFL_TARGETS[k].lo || values[k] > NFL_TARGETS[k].hi);
  return {
    games: t.games,
    values,
    misses,
    leaders: { passYds: lead.passYds / n, rushYds: lead.rushYds / n, recYds: lead.recYds / n, sacks: lead.sacks / n },
  };
}

/** Sim `seasons` full seasons from the pack's starting rosters (whole schedule, real results cleared). */
export function simSeasons(pack: RebuildPack, seasons: number, seed = 1): RebuildSave[] {
  const out: RebuildSave[] = [];
  for (let i = 0; i < seasons; i++) {
    const clean: RebuildPack = {
      ...pack,
      week: 1,
      schedule: pack.schedule.map((g) => ({ id: g.id, week: g.week, h: g.h, a: g.a })),
      stats: {},
    };
    const save = newSave(clean, 0, 0, seed * 7919 + i);
    // The realism run doesn't need play-by-play for team 0.
    save.team = -1;
    let guard = 0;
    while (save.week < SEASON_OVER && guard++ < 40) simWeek(save);
    out.push(save);
  }
  return out;
}
