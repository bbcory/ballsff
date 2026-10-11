import { espnJson } from "./espn-http.server";
import type { StatCategory, StatTable } from "./sports-teams.server";

/**
 * ESPN's college "byathlete" feed leaves offensive season totals blank, so the
 * league-wide CFB table is rebuilt from the core leaders feed (top 25 per stat).
 */
const GROUPS: Array<{ name: string; label: string; cols: Array<{ stat: string; label: string }> }> = [
  { name: "passing", label: "Passing", cols: [{ stat: "passingYards", label: "YDS" }, { stat: "passingTouchdowns", label: "TD" }, { stat: "quarterbackRating", label: "RTG" }] },
  { name: "rushing", label: "Rushing", cols: [{ stat: "rushingYards", label: "YDS" }, { stat: "rushingTouchdowns", label: "TD" }] },
  { name: "receiving", label: "Receiving", cols: [{ stat: "receivingYards", label: "YDS" }, { stat: "receptions", label: "REC" }, { stat: "receivingTouchdowns", label: "TD" }] },
  { name: "defensive", label: "Defense", cols: [{ stat: "totalTackles", label: "TOT" }, { stat: "sacks", label: "SACK" }, { stat: "interceptions", label: "INT" }] },
];

type Leaders = { categories?: Array<{ name?: string; leaders?: Array<{ displayValue?: string; value?: number; athlete?: { $ref?: string }; team?: { $ref?: string } }> }> };
type Athlete = { athlete?: { displayName?: string; position?: { abbreviation?: string }; team?: { id?: string; abbreviation?: string; logos?: Array<{ href?: string }> } } };

const cache = new Map<number, { at: number; table: StatTable }>();
const people = new Map<string, Athlete["athlete"] | null>();

export async function getCollegeLeaderTable(season: number): Promise<StatTable | null> {
  const hit = cache.get(season);
  if (hit && Date.now() - hit.at < 60 * 60_000) return hit.table;
  const json = await espnJson<Leaders>(
    `https://sports.core.api.espn.com/v2/sports/football/leagues/college-football/seasons/${season}/types/2/leaders?limit=25`,
    { timeoutMs: 9_000 },
  );
  if (!json?.categories?.length) return null;
  const byStat = new Map(json.categories.map((c) => [c.name ?? "", c.leaders ?? []]));
  const idOf = (ref?: string) => ref?.match(/athletes\/(\d+)/)?.[1];
  const teamOf = (ref?: string) => ref?.match(/teams\/(\d+)/)?.[1] ?? "";

  const values = new Map<string, { teamId: string; values: Record<string, string[]> }>();
  for (const g of GROUPS) {
    g.cols.forEach((col, ci) => {
      for (const l of byStat.get(col.stat) ?? []) {
        const id = idOf(l.athlete?.$ref);
        if (!id) continue;
        const row = values.get(id) ?? { teamId: teamOf(l.team?.$ref), values: {} };
        const arr = row.values[g.name] ?? g.cols.map(() => "-");
        arr[ci] = l.displayValue ?? (l.value != null ? String(Math.round(l.value * 10) / 10) : "-");
        row.values[g.name] = arr;
        values.set(id, row);
      }
    });
  }

  const ids = [...values.keys()].filter((id) => !people.has(id));
  for (let i = 0; i < ids.length; i += 25) {
    await Promise.all(ids.slice(i, i + 25).map(async (id) => {
      const a = await espnJson<Athlete>(`https://site.web.api.espn.com/apis/common/v3/sports/football/college-football/athletes/${id}`, { timeoutMs: 6_000 });
      people.set(id, a?.athlete ?? null);
    }));
  }

  const categories: StatCategory[] = GROUPS.map((g) => ({
    name: g.name,
    label: g.label,
    columns: g.cols.map((c) => c.label),
    columnNames: g.cols.map((c) => `${g.name}.${c.stat}`),
    descriptions: [],
  }));
  const rows = [...values.entries()].flatMap(([id, r]) => {
    const p = people.get(id);
    if (!p?.displayName) return [];
    const teamId = p.team?.id ?? r.teamId;
    return [{
      id,
      name: p.displayName,
      detail: p.position?.abbreviation ?? "",
      logo: p.team?.logos?.[0]?.href ?? (teamId ? `https://a.espncdn.com/i/teamlogos/ncaa/500/${teamId}.png` : ""),
      teamCode: p.team?.abbreviation ?? "",
      teamId,
      values: r.values,
    }];
  });
  if (!rows.length) return null;
  const table: StatTable = { season, seasonLabel: String(season), isCurrentSeason: true, categories, rows, page: 1, pages: 1 };
  cache.set(season, { at: Date.now(), table });
  return table;
}
