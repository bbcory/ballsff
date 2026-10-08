import type { SportKey } from "@/lib/sports-config";

export type GraphicTable = {
  team: string;
  title: string;
  columns: string[];
  rows: Array<{ athleteId: string; name: string; detail: string; headshot: string; values: string[] }>;
};

export type GraphicStat = { label: string; value: string; group: string };

export type GraphicPlayer = {
  athleteId: string;
  name: string;
  detail: string;
  headshot: string;
  team: string;
  stats: GraphicStat[];
};

const LIMITS: Record<SportKey, number> = {
  nfl: 9,
  ncaaf: 9,
  nba: 11,
  ncaam: 11,
  ncaaw: 11,
  mlb: 10,
  nhl: 9,
  soccer: 8,
  ufc: 9,
};

const PRIORITY: Record<string, number> = {
  PTS: 100, REB: 99, AST: 98, STL: 97, BLK: 96, "FG%": 95, FG: 94, "3P%": 93, "3PT": 92, "FT%": 91, TO: 90,
  YDS: 88, TD: 87, "C/ATT": 86, REC: 85, CAR: 84, TGT: 83, INT: 82, SACKS: 81,
  G: 80, A: 79, SOG: 78, SV: 77, "SV%": 76, H: 75, R: 74, RBI: 73, HR: 72, ERA: 71, IP: 70,
};

export function statHasValue(value: string) {
  const clean = value.trim().toLowerCase();
  if (!clean || clean === "-" || clean === "–" || clean === "n/a") return false;
  if (/^0(?:\.0+)?%?$/.test(clean) || /^0(?:\.0+)?[-/]0(?:\.0+)?$/.test(clean)) return false;
  return true;
}

/** Joins every category row for an athlete into one sport-aware share-card line. */
export function playerForGraphic(sport: SportKey, tables: GraphicTable[], athleteId: string): GraphicPlayer | null {
  const matches = tables.flatMap((table) => table.rows
    .filter((row) => row.athleteId === athleteId)
    .map((row) => ({ table, row })));
  if (matches.length === 0) return null;
  const first = matches[0];
  if (!first) return null;

  const seen = new Set<string>();
  const stats = matches.flatMap(({ table, row }) => table.columns.flatMap((column, index) => {
    const value = row.values[index] ?? "";
    const label = column.trim().toUpperCase();
    const key = `${table.title}:${label}:${value}`;
    if (!label || !statHasValue(value) || seen.has(key) || label === "MIN") return [];
    seen.add(key);
    return [{ label, value, group: table.title }];
  })).sort((a, b) => (PRIORITY[b.label] ?? 0) - (PRIORITY[a.label] ?? 0));
  const repeated = new Set(stats.filter((stat, index) => stats.some((other, otherIndex) => otherIndex !== index && other.label === stat.label)).map((stat) => stat.label));
  // Repeated labels (YDS, TD, AVG…) get a real category prefix; groups without a
  // known prefix keep the plain label and later duplicates are dropped below.
  const GROUP_PREFIX: Record<string, string> = {
    rushing: "RUSH", receiving: "REC", passing: "PASS", defense: "DEF", tackling: "DEF",
    kicking: "KICK", punting: "PUNT", returns: "RET", fumbles: "FUM", interceptions: "DEF",
    batting: "BAT", pitching: "PITCH", fielding: "FIELD", baserunning: "RUN",
    scoring: "SCOR", goaltending: "GOAL", penalties: "PEN",
  };
  const usedLabels = new Set<string>();
  const namedStats = stats.flatMap((stat) => {
    if (!repeated.has(stat.label)) {
      if (usedLabels.has(stat.label)) return [];
      usedLabels.add(stat.label);
      return [stat];
    }
    const prefix = GROUP_PREFIX[stat.group.trim().toLowerCase()];
    const label = prefix ? `${prefix} ${stat.label}` : stat.label;
    if (usedLabels.has(label)) return [];
    usedLabels.add(label);
    return [{ ...stat, label }];
  });

  return {
    athleteId,
    name: first.row.name,
    detail: first.row.detail,
    headshot: first.row.headshot,
    team: first.table.team,
    stats: namedStats.slice(0, LIMITS[sport]),
  };
}

export function graphicFilename(kind: "game" | "player", gameId: string, playerName = "") {
  const suffix = kind === "player" ? `-${playerName}` : "";
  const safe = `bb-sports-${gameId}${suffix}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${safe || "bb-sports-box-score"}.png`;
}
