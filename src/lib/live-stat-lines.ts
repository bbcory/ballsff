import type { SportKey } from "@/lib/sports-config";

/**
 * Right-side in-game stat lines for live play cards. The box score feed is
 * the single source: one player's running game line, shown beside every play
 * they appear in. Matched by last name (the play feed writes full names, the
 * box score writes abbreviated ones) inside the play's team first.
 */

export type StatTable = {
  team: string;
  title: string;
  columns: string[];
  rows: Array<{ name: string; values: string[] }>;
};

type StatEntry = { line: string; priority: number };

const num = (value: string | undefined): number => {
  const n = Number((value ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const lastName = (name: string) =>
  name.trim().split(/\s+/).slice(-1)[0]?.replace(/[^a-z'-]/gi, "").toLowerCase() ?? "";

const findIndex = (columns: string[], want: string[]) => {
  for (const w of want) {
    const wanted = w.toLowerCase().replace(/[^a-z/%]/g, "");
    const i = columns.findIndex((c) => c.toLowerCase().replace(/[^a-z/%]/g, "") === wanted);
    if (i >= 0) return i;
  }
  return -1;
};

const parts = (items: string[]) => items.filter(Boolean).join(" · ");

/** One sport's stat line from a box-score row, keeping it under ~3 facts. */
function formatLine(sport: SportKey, tableTitle: string, columns: string[], values: string[]): string {
  const v = (label: string) => {
    const i = findIndex(columns, [label]);
    return i >= 0 ? values[i] ?? "" : "";
  };
  const n = (label: string) => num(v(label));

  if (sport === "mlb") {
    if (/pitch/i.test(tableTitle)) {
      return parts([
        v("IP") ? `${v("IP")} IP` : "",
        n("K") ? `${n("K")} K` : "",
        n("ER") ? `${n("ER")} ER` : "",
      ]);
    }
    const hits = v("H-AB") || (v("H") && v("AB") ? `${v("H")}-${v("AB")}` : "");
    return parts([
      hits,
      n("RBI") ? `${n("RBI")} RBI` : "",
      n("R") ? `${n("R")} R` : "",
      n("HR") ? `${n("HR")} HR` : "",
    ]);
  }

  if (sport === "nfl" || sport === "ncaaf") {
    const compAtt = v("C/ATT");
    if (compAtt) {
      return parts([
        compAtt,
        n("YDS") ? `${n("YDS")} YDS` : "",
        n("TD") ? `${n("TD")} TD` : "",
        n("INT") ? `${n("INT")} INT` : "",
      ]);
    }
    const carries = v("CAR");
    if (carries) return parts([`${carries} CAR`, n("YDS") ? `${n("YDS")} YDS` : "", n("TD") ? `${n("TD")} TD` : ""]);
    const catches = v("REC");
    if (catches) return parts([`${catches} REC`, n("YDS") ? `${n("YDS")} YDS` : "", n("TD") ? `${n("TD")} TD` : ""]);
    const tackles = v("TOT") || v("SOLO");
    if (tackles) return parts([n("TOT") ? `${n("TOT")} TOT` : "", n("INT") ? `${n("INT")} INT` : "", n("SACKS") ? `${v("SACKS")}` : ""]);
    return "";
  }

  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") {
    return parts([
      n("PTS") ? `${n("PTS")} PTS` : "",
      n("REB") ? `${n("REB")} REB` : "",
      n("AST") ? `${n("AST")} AST` : "",
      v("MIN") ? `${v("MIN")} MIN` : "",
    ]);
  }

  if (sport === "nhl") {
    return parts([
      n("G") ? `${n("G")} G` : "",
      n("A") ? `${n("A")} A` : "",
      n("SOG") ? `${n("SOG")} SOG` : "",
      n("SV") || n("SA") ? `${n("SV")}-${n("SA")} SV` : "",
    ]);
  }

  if (sport === "soccer") {
    return parts([
      n("G") ? `${n("G")} G` : "",
      n("A") ? `${n("A")} A` : "",
      n("SH") ? `${n("SH")} SH` : "",
    ]);
  }

  return parts(values.slice(0, 3));
}

/**
 * A box row during a live game can still be that player's *season* line —
 * ESPN keeps season stats in the box until the player first appears in the
 * game. Games cap out well below these totals, so totals beyond them are
 * season noise and get dropped rather than shown as today's numbers.
 */
function looksLikeSeasonLine(sport: SportKey, tableTitle: string, columns: string[], values: string[]): boolean {
  const v = (label: string) => {
    const i = findIndex(columns, [label]);
    return i >= 0 ? values[i] ?? "" : "";
  };
  if (sport === "mlb") {
    if (/pitch/i.test(tableTitle)) {
      if (!/\d/.test(v("PC-ST"))) return true;
      return num(v("IP")) >= 15;
    }
    return num(v("AB")) >= 20;
  }
  if (sport === "nba" || sport === "ncaam" || sport === "ncaaw") return num(v("MIN")) >= 100;
  if (sport === "nfl" || sport === "ncaaf") {
    if (v("C/ATT")) return num(v("C/ATT").split("/")[1]) >= 90;
    return num(v("CAR")) >= 90 || num(v("REC")) >= 90 || num(v("YDS")) >= 400;
  }
  if (sport === "nhl") {
    const toi = v("TOI");
    if (toi.includes(":")) return Number(toi.split(":")[0]) >= 100;
  }
  return false;
}

const NFL_PRIORITY = ["pass", "rush", "receiv", "defensive", "kicking", "fumbl"];

/**
 * Index a game's box-score tables into per-player stat lines. Keyed by
 * team|lastName with a team-agnostic fallback, because the play feed does
 * not always tag the play's team the way the box score spells it.
 */
export function buildStatLineIndex(
  sport: SportKey,
  tables: StatTable[],
  status: "pre" | "in" | "post" = "in",
): Map<string, StatEntry> {
  const index = new Map<string, StatEntry>();
  const put = (key: string, entry: StatEntry) => {
    const current = index.get(key);
    // Prefer the richer table: the one with a real priority (passing before
    // rushing before receiving in football) wins ties.
    if (!current || (current.priority === 0 && entry.priority > 0)) index.set(key, entry);
  };
  const skipStatus = status === "in";

  for (const table of tables) {
    if (sport === "ufc") break;
    const title = table.title.toLowerCase();
    // In baseball the same player name can sit in both tables; pitching rows
    // get their own key so an at-bat play never shows the pitcher's line.
    const isPitching = sport === "mlb" && /pitch/i.test(title);
    const priority = isPitching ? 2 : Math.max(NFL_PRIORITY.findIndex((p) => title.includes(p)), 0) + (sport === "mlb" ? 1 : 0);
    for (const row of table.rows) {
      const line = formatLine(sport, table.title, table.columns, row.values);
      if (!line) continue;
      if (skipStatus && looksLikeSeasonLine(sport, table.title, table.columns, row.values)) continue;
      const name = lastName(row.name);
      if (!name) continue;
      const entry: StatEntry = { line, priority };
      put(`${table.team}|${name}`, entry);
      put(`${table.team}|${name}|${isPitching ? "pitch" : "bat"}`, entry);
      put(name, entry);
    }
  }
  return index;
}

export function playStatLine(
  index: Map<string, StatEntry>,
  play: { team?: string; athleteName?: string; athleteRole?: string },
): string {
  if (!play.athleteName) return "";
  const name = lastName(play.athleteName);
  if (!name) return "";
  const teamKey = play.team ? `${play.team}|` : "";
  const isPitcher = /pitch/i.test(play.athleteRole ?? "");
  if (teamKey) {
    if (isPitcher && index.has(`${teamKey}${name}|pitch`)) return index.get(`${teamKey}${name}|pitch`)!.line;
    if (index.has(`${teamKey}${name}`)) return index.get(`${teamKey}${name}`)!.line;
    if (!isPitcher && index.has(`${teamKey}${name}|bat`)) return index.get(`${teamKey}${name}|bat`)!.line;
  }
  return index.get(name)?.line ?? "";
}
