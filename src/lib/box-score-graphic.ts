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
  wnba: 11,
  ncaabsb: 10,
  nascar: 12,
  f1: 12,
  golf: 12,
  tennis: 6,
};

const PRIORITY: Record<string, number> = {
  PTS: 100, REB: 99, AST: 98, STL: 97, BLK: 96, "FG%": 95, FG: 94, "3P%": 93, "3PT": 92, "FT%": 91, TO: 90,
  YDS: 88, TD: 87, "C/ATT": 86, REC: 85, CAR: 84, TGT: 83, INT: 82, SACKS: 81,
  G: 80, A: 79, SOG: 78, SV: 77, "SV%": 76, H: 75, R: 74, RBI: 73, HR: 72, ERA: 71, IP: 70,
};

/** Category keywords matched inside feed titles such as "Ohio State Receiving". */
const CATEGORIES: Array<[RegExp, string]> = [
  [/kick\s*return/i, "KR"], [/punt\s*return/i, "PR"], [/return/i, "RET"],
  [/passing/i, "PASS"], [/rushing/i, "RUSH"], [/receiving/i, "REC"],
  [/intercept/i, "INT"], [/defen|tackl/i, "DEF"], [/fumble/i, "FUM"],
  [/kicking/i, "KICK"], [/punting/i, "PUNT"],
  [/batting|hitting/i, "BAT"], [/pitching/i, "PITCH"], [/fielding/i, "FIELD"], [/baserunning/i, "RUN"],
  [/goalie|goaltend/i, "GOAL"], [/skater|scoring/i, "SCOR"], [/penalt/i, "PEN"],
];

export function graphicCategory(title: string): string {
  return CATEGORIES.find(([re]) => re.test(title))?.[1] ?? "";
}

/** Within a football category, the stats worth showing first. */
const FOOTBALL_COLUMN: Record<string, number> = {
  YDS: 10, TD: 9, REC: 8, CAR: 8, "C/ATT": 8, INT: 7, TOT: 8, SACKS: 9, TFL: 7, FG: 9, XP: 6, PTS: 6,
  SOLO: 5, PD: 5, "QB HUR": 4, TGT: 6, AVG: 3, LONG: 2, QBR: 4, NO: 4, LOST: 3,
};

const num = (value: string) => {
  const n = Number(String(value).split(/[-/]/)[0]);
  return Number.isFinite(n) ? n : 0;
};

/** How much a football category says about this player's game (bigger = shown first). */
function footballGroupWeight(category: string, columns: string[], values: string[]) {
  const get = (label: string) => {
    const i = columns.findIndex((c) => c.trim().toUpperCase() === label);
    return i >= 0 ? num(values[i] ?? "") : 0;
  };
  const tds = get("TD") * 25;
  switch (category) {
    case "PASS": return Math.abs(get("YDS")) * 0.6 + tds;
    case "RUSH": case "REC": return Math.abs(get("YDS")) + tds + (category === "REC" ? get("REC") * 3 : get("CAR"));
    case "KR": case "PR": case "RET": return Math.abs(get("YDS")) * 0.5 + tds;
    case "DEF": return get("TOT") * 8 + get("SACKS") * 25 + get("TFL") * 10 + tds;
    case "INT": return get("INT") * 40 + tds;
    case "KICK": return get("PTS") * 4;
    case "PUNT": return get("NO") * 2;
    case "FUM": return 1;
    default: return 0;
  }
}

export function statHasValue(value: string) {
  const clean = value.trim().toLowerCase();
  if (!clean || clean === "-" || clean === "–" || clean === "n/a") return false;
  if (/^0(?:\.0+)?%?$/.test(clean) || /^0(?:\.0+)?[-/]0(?:\.0+)?$/.test(clean)) return false;
  return true;
}

type Raw = GraphicStat & { category: string; weight: number; order: number };

/** Joins every category row for an athlete into one sport-aware share-card line. */
export function playerForGraphic(sport: SportKey, tables: GraphicTable[], athleteId: string): GraphicPlayer | null {
  const matches = tables.flatMap((table) => table.rows
    .filter((row) => row.athleteId === athleteId)
    .map((row) => ({ table, row })));
  if (matches.length === 0) return null;
  const first = matches[0];
  if (!first) return null;
  const football = sport === "nfl" || sport === "ncaaf";

  const seen = new Set<string>();
  const raw: Raw[] = matches.flatMap(({ table, row }) => {
    const category = graphicCategory(table.title);
    const weight = football ? footballGroupWeight(category, table.columns, row.values) : 0;
    return table.columns.flatMap((column, index) => {
      const value = row.values[index] ?? "";
      const label = column.trim().toUpperCase();
      const key = `${table.title}:${label}:${value}`;
      if (!label || !statHasValue(value) || seen.has(key) || label === "MIN") return [];
      seen.add(key);
      const order = football ? (FOOTBALL_COLUMN[label] ?? 1) : (PRIORITY[label] ?? 0);
      return [{ label, value, group: table.title, category, weight, order }];
    });
  });

  // Football leads with the player's biggest category (a receiver's receiving
  // line before a one-carry rush), then each category's key columns.
  const stats = raw.sort((a, b) => football
    ? (b.weight - a.weight) || (b.order - a.order)
    : b.order - a.order);

  const counts = new Map<string, number>();
  for (const stat of stats) counts.set(stat.label, (counts.get(stat.label) ?? 0) + 1);
  const used = new Set<string>();
  const named = stats.flatMap(({ category, weight: _w, order: _o, ...stat }) => {
    const repeated = (counts.get(stat.label) ?? 0) > 1;
    const label = repeated && category && category !== stat.label ? `${category} ${stat.label}` : stat.label;
    if (used.has(label)) return [];
    used.add(label);
    return [{ ...stat, label }];
  });

  return {
    athleteId,
    name: first.row.name,
    detail: first.row.detail,
    headshot: first.row.headshot,
    team: first.table.team,
    stats: named.slice(0, LIMITS[sport]),
  };
}

export function graphicFilename(kind: "game" | "player", gameId: string, playerName = "") {
  const suffix = kind === "player" ? `-${playerName}` : "";
  const safe = `bb-sports-${gameId}${suffix}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${safe || "bb-sports-box-score"}.png`;
}

const col = (columns: string[], values: string[], label: string) => {
  const i = columns.findIndex((c) => c.trim().toUpperCase() === label);
  return i >= 0 ? num(values[i] ?? "") : 0;
};

/** Standard PPR points from a football box score (no bonuses; 2-pt conversions aren't in the feed). */
export function footballPpr(tables: GraphicTable[], athleteId: string): number {
  let pts = 0;
  for (const table of tables) {
    const row = table.rows.find((r) => r.athleteId === athleteId);
    if (!row) continue;
    const get = (label: string) => col(table.columns, row.values, label);
    switch (graphicCategory(table.title)) {
      case "PASS": pts += get("YDS") * 0.04 + get("TD") * 4 - get("INT") * 2; break;
      case "RUSH": pts += get("YDS") * 0.1 + get("TD") * 6; break;
      case "REC": pts += get("REC") + get("YDS") * 0.1 + get("TD") * 6; break;
      case "KR": case "PR": case "RET": pts += get("TD") * 6; break;
      case "FUM": pts -= get("LOST") * 2; break;
    }
  }
  return Math.round(pts * 10) / 10;
}

export type TopPerformer = GraphicPlayer & { bbScore: number | null; ppr: number | null };
export type TopRank = "bb" | "ppr";

/** Ranks every athlete in the game: BB Score or PPR (football), falling back to the other, then the stat line weight. */
export function topPerformers(sport: SportKey, tables: GraphicTable[], grades: Array<{ athleteId: string; score: number }>, rank: TopRank, count = 5): TopPerformer[] {
  const football = sport === "nfl" || sport === "ncaaf";
  const scores = new Map(grades.map((g) => [g.athleteId, g.score]));
  const ids = Array.from(new Set(tables.flatMap((t) => t.rows.map((r) => r.athleteId)).filter(Boolean)));
  const players = ids.flatMap((id) => {
    const player = playerForGraphic(sport, tables, id);
    if (!player || player.stats.length === 0) return [];
    const weight = football
      ? tables.reduce((sum, t) => { const row = t.rows.find((r) => r.athleteId === id); return row ? sum + footballGroupWeight(graphicCategory(t.title), t.columns, row.values) : sum; }, 0)
      : player.stats.reduce((sum, s) => sum + (PRIORITY[s.label] ? num(s.value) : 0), 0);
    return [{ ...player, bbScore: scores.get(id) ?? null, ppr: football ? footballPpr(tables, id) : null, weight }];
  });
  const key = (p: (typeof players)[number]) => {
    const primary = rank === "ppr" && football ? p.ppr : p.bbScore;
    const secondary = rank === "ppr" ? p.bbScore : p.ppr;
    return [primary ?? -Infinity, secondary ?? -Infinity, p.weight];
  };
  return players
    .sort((a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < 3; i++) if (kb[i]! !== ka[i]!) return kb[i]! - ka[i]!; return 0; })
    .slice(0, count)
    .map(({ weight: _w, ...p }) => p);
}
