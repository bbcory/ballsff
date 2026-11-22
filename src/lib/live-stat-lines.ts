import { isHoops, isBaseball } from "@/lib/sports-config";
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
  rows: Array<{ athleteId?: string; name: string; values: string[] }>;
};

type StatEntry = { line: string; priority: number; columns?: string[]; values?: string[]; sport?: SportKey; real?: string };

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

  if (isBaseball(sport)) {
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

  if (isHoops(sport)) {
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
 * The compact line shown under a player's name on a play card, the way fans read it:
 * the number that matters first, lower-case units, commas, zeros left out —
 * "61 yd, 5 rec", "209 yd, 16/30, 2 td", "2 tkl", "2-4, hr, 3 rbi", "23 pts, 8 reb, 6 ast".
 * Which numbers depends on the table (passing, rushing, receiving, defense, kicking,
 * punting, returns, batting, pitching, skaters, goalies…).
 */
export function realLine(sport: SportKey, tableTitle: string, columns: string[], values: string[]): string {
  const v = (...labels: string[]) => {
    const i = findIndex(columns, labels);
    return i >= 0 ? (values[i] ?? "").trim() : "";
  };
  const n = (...labels: string[]) => num(v(...labels));
  const list = (items: Array<string | false | null | undefined>, max = 4) => items.filter(Boolean).slice(0, max).join(", ");
  const cnt = (x: number, unit: string, plural = unit) => (x ? `${Number.isInteger(x) ? x : x.toFixed(1)} ${x === 1 ? unit : plural}` : "");
  const title = tableTitle.toLowerCase();

  if (isBaseball(sport)) {
    if (/pitch/.test(title)) return list([v("IP") ? `${v("IP")} ip` : "", cnt(n("K", "SO"), "k"), `${n("ER")} er`, n("BB") ? `${n("BB")} bb` : ""], 3);
    const hab = v("H-AB") || (v("H") && v("AB") ? `${v("H")}-${v("AB")}` : "");
    const hr = n("HR");
    return list([hab, hr ? (hr === 1 ? "hr" : `${hr} hr`) : "", cnt(n("RBI"), "rbi"), cnt(n("R"), "r"), n("SB") ? `${n("SB")} sb` : ""], 4);
  }
  if (sport === "nfl" || sport === "ncaaf") {
    if (v("C/ATT")) return list([`${n("YDS")} yd`, v("C/ATT"), cnt(n("TD"), "td"), cnt(n("INT"), "int")]);
    if (/rush/.test(title) || (v("CAR") && !v("REC"))) return list([`${n("YDS")} yd`, cnt(n("CAR"), "car"), cnt(n("TD"), "td")]);
    // Targets show beside catches ("5 rec, 7 tgt") so a quiet day with looks still reads right.
    if (/receiv/.test(title) || v("REC")) return list([`${n("YDS")} yd`, cnt(n("REC"), "rec"), cnt(n("TGT", "TGTS", "TAR"), "tgt"), cnt(n("TD"), "td")]);
    if (/defens|tackl/.test(title) || v("TOT")) return list([cnt(n("TOT", "SOLO"), "tkl"), cnt(n("SACKS", "SACK"), "sack", "sacks"), cnt(n("INT"), "int"), cnt(n("PD"), "pd"), cnt(n("TFL"), "tfl")], 3) || "0 tkl";
    if (/kick/.test(title) && !/return/.test(title)) return list([v("FG") ? `${v("FG")} fg` : "", v("XP") ? `${v("XP")} xp` : "", cnt(n("PTS"), "pt", "pts")]);
    if (/punt/.test(title) && !/return/.test(title)) return list([cnt(n("NO"), "punt", "punts"), v("AVG") ? `${v("AVG")} avg` : ""]);
    if (/return/.test(title)) return list([cnt(n("NO"), "ret"), `${n("YDS")} yd`, cnt(n("TD"), "td")]);
    if (/fumbl/.test(title)) return list([cnt(n("FUM"), "fum"), cnt(n("LOST"), "lost")]);
    return "";
  }
  if (isHoops(sport)) {
    const fg = v("FG");
    return list([`${n("PTS")} pts`, cnt(n("REB"), "reb"), cnt(n("AST"), "ast"), fg && !n("REB") && !n("AST") ? `${fg} fg` : ""]);
  }
  if (sport === "nhl") {
    if (/goalie|goaltend/.test(title) || v("SV") || v("SA")) {
      const sv = n("SV"), sa = n("SA");
      const ga = v("GA") ? n("GA") : Math.max(0, sa - sv);
      return list([`${sv} sv`, `${ga} ga`]);
    }
    return list([cnt(n("G"), "g"), cnt(n("A"), "a"), cnt(n("SOG", "S"), "sog"), !n("G") && !n("A") && n("HT") ? `${n("HT")} hits` : ""]) || "0 pts";
  }
  if (sport === "soccer") {
    if (/goalkeep|goalie/.test(title) || v("SV")) return list([cnt(n("SV"), "save", "saves"), `${n("GA")} ga`]);
    return list([cnt(n("G"), "goal", "goals"), cnt(n("A"), "ast"), cnt(n("SH"), "shot", "shots"), cnt(n("ST", "SOT"), "on target")]);
  }
  return values.slice(0, 3).filter(Boolean).join(", ");
}

/** Old-style "23 PTS · 8/15 FG" → "23 pts, 8/15 fg" (per-play basketball lines). */
export function realify(line: string): string {
  return line.split(/\s*·\s*/).filter(Boolean).map((s) => s.replace(/\b([A-Z][A-Z0-9%]*)\b/g, (m) => m.toLowerCase())).join(", ");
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
  if (isBaseball(sport)) {
    if (/pitch/i.test(tableTitle)) {
      if (!/\d/.test(v("PC-ST"))) return true;
      return num(v("IP")) >= 15;
    }
    return num(v("AB")) >= 20;
  }
  if (isHoops(sport)) return num(v("MIN")) >= 100;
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
    const isPitching = isBaseball(sport) && /pitch/i.test(title);
    const priority = isPitching ? 2 : Math.max(NFL_PRIORITY.findIndex((p) => title.includes(p)), 0) + (isBaseball(sport) ? 1 : 0);
    for (const row of table.rows) {
      const line = formatLine(sport, table.title, table.columns, row.values);
      if (!line) continue;
      if (skipStatus && looksLikeSeasonLine(sport, table.title, table.columns, row.values)) continue;
      const name = lastName(row.name);
      if (!name) continue;
      const entry: StatEntry = { line, priority, columns: table.columns, values: row.values, sport, real: realLine(sport, table.title, table.columns, row.values) };
      const cat = tableCategory(title);
      if (row.athleteId) {
        put(`id:${row.athleteId}`, entry);
        if (cat) put(`id:${row.athleteId}|cat:${cat}`, entry);
      }
      put(`${table.team}|${name}`, entry);
      put(`${table.team}|${name}|${isPitching ? "pitch" : "bat"}`, entry);
      if (cat) {
        put(`${table.team}|${name}|cat:${cat}`, entry);
        put(`${name}|cat:${cat}`, entry);
      }
      put(name, entry);
    }
  }
  return index;
}

/** Normalized stat category of a box-score table, shared across sports. */
function tableCategory(title: string): string {
  const t = title.toLowerCase();
  if (/pitch/.test(t)) return "pitch";
  if (/bat|hitt/.test(t)) return "bat";
  if (/pass/.test(t)) return "pass";
  if (/rush/.test(t)) return "rush";
  if (/receiv/.test(t)) return "rec";
  if (/defens|tackl/.test(t)) return "def";
  if (/kick(?!.*return)/.test(t)) return "kick";
  if (/punt(?!.*return)/.test(t)) return "punt";
  if (/return/.test(t)) return "ret";
  if (/goalie|goalkeep|goaltend/.test(t)) return "goalie";
  if (/skater|forward|defense/.test(t)) return "skater";
  return "";
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Which stat category this play is about for the lead athlete, so a running
 * back's catch shows his receiving line, not his rushing line.
 */
function playCategory(play: { athleteName?: string; athleteRole?: string; text?: string; playType?: string }, name: string): string {
  const role = (play.athleteRole ?? "").toLowerCase();
  if (/pitch/.test(role)) return "pitch";
  if (/bat|hitter/.test(role)) return "bat";
  if (/goalie|goalkeep|goaltend/.test(role)) return "goalie";
  if (/receiv|catch|target/.test(role)) return "rec";
  if (/rush|carr|runner/.test(role)) return "rush";
  if (/pass|quarterback/.test(role)) return "pass";
  if (/kick/.test(role)) return "kick";
  if (/punt/.test(role)) return "punt";
  if (/return/.test(role)) return "ret";

  const text = (play.text ?? "").toLowerCase();
  const type = (play.playType ?? "").toLowerCase();
  const n = escapeRe(name);
  if (/field goal|extra point|kickoff/.test(type + " " + text) && new RegExp(`${n}[^.]*(field goal|extra point|kicks)`).test(text)) return "kick";
  if (/punt/.test(type) && new RegExp(`${n}[^.]*punts`).test(text)) return "punt";
  if (/sack/.test(type + " " + text) && new RegExp(`${n}[^.]*sacked`).test(text)) return "pass";
  if (/pass|reception|interception/.test(type + " " + text)) {
    // "X pass ... to Y" — the receiver comes after "to".
    if (new RegExp(`\\bto\\s+(?:[a-z'-]+\\s+){0,2}[a-z.'-]*${n}`).test(text)) return "rec";
    if (new RegExp(`${n}[^.]*\\bpass`).test(text)) return "pass";
  }
  if (/rush|run/.test(type) || /\b(left|right) (end|tackle|guard)\b|up the middle|scrambles|\brush/.test(text)) return "rush";
  return "";
}


/**
 * Basketball: only the numbers this play touches — a shot shows points and
 * that shot type's made/attempted, a rebound the rebounds, a turnover the
 * turnovers, and so on. "" when the play has no player stat of its own.
 */
export function hoopsPlayStat(columns: string[], values: string[], play: { text?: string; playType?: string }): string {
  const v = (label: string) => {
    const i = findIndex(columns, [label]);
    return i >= 0 ? (values[i] ?? "").trim() : "";
  };
  const split = (label: string, short: string) => {
    const raw = v(label);
    const m = raw.match(/^(\d+)\s*[-/]\s*(\d+)$/);
    return m ? `${m[1]}/${m[2]} ${short}` : "";
  };
  const count = (label: string, short = label) => (v(label) ? `${num(v(label))} ${short}` : "");
  const text = `${play.playType ?? ""} ${play.text ?? ""}`.toLowerCase();
  const pts = count("PTS");
  if (/^\s*assist\b/.test(play.playType ?? "") || /^assist$/i.test((play.playType ?? "").trim())) return count("AST");
  if (/free throw/.test(text)) return parts([pts, split("FT", "FT")]);
  if (/\b(makes|misses|made|missed)\b|\bshot\b|jumper|layup|dunk|three point|3-pt|tip/.test(text) && !/rebound/.test(text)) {
    const three = /three point|3-pt|\b3pt\b|three pointer/.test(text);
    return parts([pts, three ? split("3PT", "3PT") || split("3PM-A", "3PT") : split("FG", "FG")]);
  }
  if (/rebound/.test(text)) return count("REB");
  if (/turnover|bad pass|lost ball|travel|double dribble|out of bounds|shot clock|offensive charge|back court|palming|3[- ]second|offensive goaltending/.test(text)) return count("TO");
  if (/steal/.test(text)) return count("STL");
  if (/block/.test(text)) return count("BLK");
  if (/foul/.test(text)) return count("PF", "PF");
  return "";
}

export function playStatLine(
  index: Map<string, StatEntry>,
  play: { team?: string; athleteId?: string; athleteName?: string; athleteRole?: string; text?: string; playType?: string },
  style: "classic" | "real" = "classic",
): string {
  const out = playStatEntryLine(index, play);
  if (style === "classic") return out.line;
  return out.entry?.real ?? (out.line ? realify(out.line) : "");
}

function playStatEntryLine(
  index: Map<string, StatEntry>,
  play: { team?: string; athleteId?: string; athleteName?: string; athleteRole?: string; text?: string; playType?: string },
): { line: string; entry?: StatEntry | undefined } {
  const pick = (e: StatEntry | undefined): { line: string; entry?: StatEntry | undefined } => ({ line: e?.line ?? "", entry: e });
  if (!play.athleteName) return { line: "" };
  const name = lastName(play.athleteName);
  if (!name) return { line: "" };
  const teamKey = play.team ? `${play.team}|` : "";
  const cat = playCategory(play, name);
  const idHit = play.athleteId ? (cat ? index.get(`id:${play.athleteId}|cat:${cat}`) : undefined) ?? index.get(`id:${play.athleteId}`) : undefined;
  if (idHit) return idHit.sport && isHoops(idHit.sport) && idHit.columns && idHit.values ? { line: hoopsPlayStat(idHit.columns, idHit.values, play) } : pick(idHit);
  if (play.athleteId) return { line: "" };
  if (cat) {
    const hit = (teamKey && index.get(`${teamKey}${name}|cat:${cat}`)) || index.get(`${name}|cat:${cat}`);
    if (hit) return pick(hit);
  }
  const hoopsHit = (teamKey && index.get(`${teamKey}${name}`)) || index.get(name);
  if (hoopsHit?.sport && isHoops(hoopsHit.sport)) {
    const hit = hoopsHit;
    return { line: hit?.columns && hit.values ? hoopsPlayStat(hit.columns, hit.values, play) : "" };
  }
  const isPitcher = /pitch/i.test(play.athleteRole ?? "");
  if (teamKey) {
    if (isPitcher && index.has(`${teamKey}${name}|pitch`)) return pick(index.get(`${teamKey}${name}|pitch`));
    if (index.has(`${teamKey}${name}`)) return pick(index.get(`${teamKey}${name}`));
    if (!isPitcher && index.has(`${teamKey}${name}|bat`)) return pick(index.get(`${teamKey}${name}|bat`));
  }
  return pick(index.get(name));
}
