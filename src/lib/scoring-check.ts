/**
 * Pure comparison of BB's final team scores against ESPN's for the same week
 * (the featured league is linked to ESPN). Any difference over a tenth of a
 * point means a scoring rule disagrees — TE premium, return yards, two-point
 * plays, defense points allowed. Tested in tests/scoring-check.test.ts.
 */
export interface ScoreDiff {
  teamId: string;
  teamName: string;
  espnTeamId: number;
  espn: number;
  ours: number;
  diff: number;
}

export function compareTeamScores(
  espn: { espnTeamId: number; score: number }[],
  ours: Map<string, number>,
  teamOf: Map<number, { id: string; name: string }>,
  tolerance = 0.1,
): ScoreDiff[] {
  const out: ScoreDiff[] = [];
  for (const e of espn) {
    const team = teamOf.get(e.espnTeamId);
    if (!team) continue;
    const mine = ours.get(team.id);
    if (mine === undefined) continue;
    const diff = Math.round((mine - e.score) * 100) / 100;
    if (Math.abs(diff) > tolerance) out.push({ teamId: team.id, teamName: team.name, espnTeamId: e.espnTeamId, espn: e.score, ours: mine, diff });
  }
  return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}

/* ------------------------------------------------------------ player level */

/** One starter as ESPN scored him (ESPN boxscore: ESPN player id, D/ST ids are negative). */
export interface EspnStarter { espnId: number; name: string; slot: string; points: number }
/** One starter as BB scored him that week, with the itemised points when known. */
export interface OurStarter { id: string; name: string; slot: string; points: number; parts?: Array<{ label: string; value: string; points: number }> }

export interface PlayerDiff {
  name: string;
  /** "points" = both started him and scored him differently; "espn-only" / "ours-only" = only one side started him. */
  kind: "points" | "espn-only" | "ours-only";
  espn: number | null;
  ours: number | null;
  /** ours − ESPN (a starter only one side has counts fully). */
  diff: number;
  /** BB's itemised points for him, to see which stat rule differs. */
  parts?: Array<{ label: string; value: string; points: number }>;
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/**
 * Starter by starter, where BB's week differs from ESPN's for one team. Players are matched by
 * ESPN id (idOf: ESPN id → BB player id), never by name; a name is only what is shown.
 * Biggest gap first.
 */
export function comparePlayers(espn: EspnStarter[], ours: OurStarter[], idOf: Map<number, string>, tolerance = 0.1): PlayerDiff[] {
  const out: PlayerDiff[] = [];
  const byId = new Map(ours.map((p) => [p.id, p]));
  const matched = new Set<string>();
  for (const e of espn) {
    const id = idOf.get(e.espnId);
    const mine = id ? byId.get(id) : undefined;
    if (!mine) {
      if (Math.abs(e.points) > tolerance) out.push({ name: e.name, kind: "espn-only", espn: r2(e.points), ours: null, diff: r2(-e.points) });
      continue;
    }
    matched.add(mine.id);
    const diff = r2(mine.points - e.points);
    if (Math.abs(diff) > tolerance) out.push({ name: e.name, kind: "points", espn: r2(e.points), ours: r2(mine.points), diff, ...(mine.parts?.length ? { parts: mine.parts } : {}) });
  }
  for (const p of ours) {
    if (matched.has(p.id) || Math.abs(p.points) <= tolerance) continue;
    out.push({ name: p.name, kind: "ours-only", espn: null, ours: r2(p.points), diff: r2(p.points), ...(p.parts?.length ? { parts: p.parts } : {}) });
  }
  return out.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
}

/** Short line for one player gap: "Travis Kelce: 14.5 here vs 12.5 on ESPN". */
export function playerDiffText(d: PlayerDiff): string {
  if (d.kind === "espn-only") return `${d.name}: started on ESPN (${d.espn}), not in our lineup`;
  if (d.kind === "ours-only") return `${d.name}: started here (${d.ours}), not in ESPN's lineup`;
  return `${d.name}: ${d.ours} here vs ${d.espn} on ESPN`;
}
