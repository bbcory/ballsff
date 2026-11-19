/**
 * Per-sport feed adapters for the shared daily fantasy engine (basketball, hockey, baseball).
 * Same public ESPN feeds the Scores section uses: rosters, scoreboard, box scores, season stats.
 */
import { espnJson } from "./espn-http.server";
import { FANTASY_SPORTS, type DailySport, type StatLine } from "./fantasy-sports";
import { parseCollegePlayerStats, parseCollegeTeamStats, type CollegeBoxscore } from "./college-boxscore";

/** Team Offense assets share the pool with players, so their IDs are prefixed to never collide with athlete IDs. */
export const collegeTeamAssetId = (schoolId: string) => `T${schoolId}`;

/** College box score → player lines plus one Team Offense line per school (explicit stats only). */
function parseCollegeSummary(sum: any): ParsedLine[] {
  const payload = sum as CollegeBoxscore & { boxscore?: { players?: { team?: { id?: string; abbreviation?: string } }[] } };
  const codes = new Map<string, string>();
  for (const side of payload?.boxscore?.players ?? []) if (side.team?.id) codes.set(side.team.id, (side.team as { abbreviation?: string }).abbreviation ?? "");
  const out: ParsedLine[] = parseCollegePlayerStats(payload).filter((l) => Object.keys(l.stats).length).map((l) => ({ playerId: l.sourceId, code: codes.get(l.schoolId) ?? "", stats: l.stats }));
  for (const t of parseCollegeTeamStats(payload)) if (Object.keys(t.stats).length) out.push({ playerId: collegeTeamAssetId(t.schoolId), code: codes.get(t.schoolId) ?? "", stats: t.stats });
  return out;
}

export const ESPN_PATH: Record<DailySport, string> = {
  nba: "basketball/nba",
  nhl: "hockey/nhl",
  mlb: "baseball/mlb",
  ncaaf: "football/college-football",
};
export const espnBase = (s: DailySport) => `https://site.api.espn.com/apis/site/v2/sports/${ESPN_PATH[s]}`;

/** Season key the stats feed uses: NBA/NHL seasons are named by the year they end; MLB by the calendar year. */
export function currentSeason(s: DailySport, now = new Date()) {
  // College seasons are named by the fall they start (bowls in January belong to the prior year).
  if (s === "ncaaf") return now.getMonth() <= 1 ? now.getFullYear() - 1 : now.getFullYear();
  if (s === "mlb") return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
  return now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
}

/** Earliest Monday a fresh league's week 1 may start (no matchups before real games exist). */
export function seasonStartFloor(s: DailySport, now = new Date()) {
  if (s === "nba") return "2026-10-19";
  if (s === "nhl") return "2026-10-05";
  // Week Zero: the Monday before the first college Saturday.
  if (s === "ncaaf") return "2026-08-24";
  // Baseball: the opening week of next season when drafting in the offseason.
  const y = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  return `${y}-03-29`;
}

/** Opening week of each sport's season, month-day. */
const OPENING: Record<DailySport, string> = { nba: "10-19", nhl: "10-05", ncaaf: "08-24", mlb: "03-29" } as Record<DailySport, string>;

/**
 * Monday of the next real season's opening week on or after `today` (YYYY-MM-DD).
 * Used when a dynasty rookie draft finishes in the offseason, so the new fantasy
 * season starts when games do.
 */
export function nextSeasonStart(s: DailySport, today: string) {
  const md = OPENING[s] ?? "10-19";
  let y = Number(today.slice(0, 4));
  if (`${y}-${md}` < today) y += 1;
  const d = new Date(`${y}-${md}T12:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7; // days since Monday
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

export function mapPositions(s: DailySport, abbr: string | undefined): string[] {
  const a = (abbr ?? "").toUpperCase();
  const out = new Set<string>();
  const def = FANTASY_SPORTS[s];
  if (s === "ncaaf") return def.positions.includes(a) ? [a] : ["WR"];
  for (const part of a.split(/[-/]/)) {
    if (s === "nba") {
      if (part === "G") ["PG", "SG"].forEach((p) => out.add(p));
      else if (part === "F") ["SF", "PF"].forEach((p) => out.add(p));
      else if (def.positions.includes(part)) out.add(part);
    } else if (s === "nhl") {
      if (part === "F") ["C", "LW", "RW"].forEach((p) => out.add(p));
      else if (part === "L") out.add("LW");
      else if (part === "R") out.add("RW");
      else if (def.positions.includes(part)) out.add(part);
    } else {
      if (part === "LF" || part === "CF" || part === "RF" || part === "OF") out.add("OF");
      else if (part === "P") ["SP", "RP"].forEach((p) => out.add(p));
      else if (part === "TWP") ["DH", "SP"].forEach((p) => out.add(p));
      else if (part === "IF") out.add("DH");
      else if (def.positions.includes(part)) out.add(part);
    }
  }
  if (out.size) return [...out];
  return s === "nba" ? ["SF"] : s === "nhl" ? ["C"] : ["DH"];
}

/** Team roster athletes — basketball is a flat list, hockey/baseball are grouped. */
export function rosterAthletes(roster: any): any[] {
  const list: any[] = roster?.athletes ?? [];
  return list.flatMap((x) => (Array.isArray(x?.items) ? x.items : [x]));
}

export function headshotFor(s: DailySport, id: string, a?: any) {
  const path = s === "ncaaf" ? "college-football" : s;
  return a?.headshot?.href ?? `https://a.espncdn.com/i/headshots/${path}/players/full/${id}.png`;
}

/* ------------------------------ Box scores ------------------------------ */

const num = (v: unknown) => Number(v) || 0;

function nbaLine(labels: string[], stats: string[]): StatLine {
  const get = (l: string) => stats[labels.indexOf(l)] ?? "0";
  const pair = (l: string) => {
    const [m, a] = String(get(l)).split("-").map((x) => Number(x) || 0);
    return [m ?? 0, a ?? 0] as const;
  };
  const [fgm, fga] = pair("FG");
  const [tpm] = pair("3PT");
  const [ftm, fta] = pair("FT");
  return { min: num(get("MIN")), pts: num(get("PTS")), reb: num(get("REB")), ast: num(get("AST")), stl: num(get("STL")), blk: num(get("BLK")), to: num(get("TO")), tpm, fgm, fga, ftm, fta };
}

function toiMinutes(v: string) {
  const [m, s] = String(v ?? "0").split(":").map((x) => Number(x) || 0);
  return (m ?? 0) + (s ?? 0) / 60;
}

/** Innings like "5.1" mean 5⅓. */
export function inningsValue(v: string | number) {
  const [w, p] = String(v ?? "0").split(".");
  return (Number(w) || 0) + (Number(p) || 0) / 3;
}

/** "B. Montgomery (1, Sabrowski), Murakami 2 (4)" → [{name, count}] */
export function parseDetailList(text: string): { name: string; count: number }[] {
  const out: { name: string; count: number }[] = [];
  const clean = String(text ?? "").replace(/\([^)]*\)/g, "").replace(/\.$/, "");
  for (const raw of clean.split(/[;,]/)) {
    const part = raw.trim();
    if (!part) continue;
    const m = part.match(/^(.*?)(?:\s+(\d+))?$/);
    const name = (m?.[1] ?? part).trim();
    if (name) out.push({ name, count: m?.[2] ? Number(m[2]) : 1 });
  }
  return out;
}

function nameMatches(detail: string, athlete: any) {
  const d = detail.toLowerCase().replace(/\./g, "").trim();
  const full = String(athlete?.displayName ?? "").toLowerCase().replace(/\./g, "");
  const last = String(athlete?.lastName ?? full.split(" ").slice(-1)[0] ?? "").toLowerCase();
  const first = String(athlete?.firstName ?? full.split(" ")[0] ?? "").toLowerCase();
  if (d === full || d === last) return true;
  const parts = d.split(/\s+/);
  if (parts.length === 2 && parts[0]!.length === 1) return parts[1] === last && first.startsWith(parts[0]!);
  // "Montgomery, B" style
  const comma = d.split(",").map((x) => x.trim());
  if (comma.length === 2) return comma[0] === last && first.startsWith(comma[1]!.slice(0, 1));
  return false;
}

export interface ParsedLine { playerId: string; code: string; stats: StatLine }

/** One finished-or-live game summary → per-player fantasy stat lines. */
export function parseSummary(s: DailySport, sum: any): ParsedLine[] {
  if (s === "ncaaf") return parseCollegeSummary(sum);
  const players: any[] = sum?.boxscore?.players ?? [];
  const byId = new Map<string, ParsedLine>();
  const put = (id: string, code: string, stats: StatLine) => {
    const cur = byId.get(id);
    if (!cur) byId.set(id, { playerId: id, code, stats });
    else for (const [k, v] of Object.entries(stats)) cur.stats[k] = (cur.stats[k] ?? 0) + v;
  };
  const comps: any[] = sum?.header?.competitions?.[0]?.competitors ?? [];
  const winnerCode = comps.find((c) => c.winner)?.team?.abbreviation ?? null;
  const final = sum?.header?.competitions?.[0]?.status?.type?.state === "post";

  for (const side of players) {
    const code = side.team?.abbreviation ?? "";
    if (s === "nba") {
      const block = side.statistics?.[0];
      for (const a of block?.athletes ?? []) if (a.stats?.length) put(String(a.athlete?.id), code, nbaLine(block.labels ?? [], a.stats));
      continue;
    }
    if (s === "nhl") {
      const goalies: { id: string; toi: number; ga: number }[] = [];
      for (const block of side.statistics ?? []) {
        const labels: string[] = block.labels ?? [];
        const get = (a: any, l: string) => a.stats?.[labels.indexOf(l)] ?? "0";
        for (const a of block.athletes ?? []) {
          if (!a.stats?.length) continue;
          const id = String(a.athlete?.id);
          if (block.name === "goalies") {
            const toi = toiMinutes(get(a, "TOI"));
            const ga = num(get(a, "GA"));
            if (toi <= 0) continue;
            goalies.push({ id, toi, ga });
            // gmin: goalie minutes kept apart from skater ice time (GAA = GA × 60 / gmin).
            put(id, code, { ga, sv: num(get(a, "SV")), sa: num(get(a, "SA")), min: toi, gmin: toi });
          } else {
            put(id, code, { g: num(get(a, "G")), a: num(get(a, "A")), pm: num(get(a, "+/-")), sog: num(get(a, "S")), hit: num(get(a, "HT")), blk: num(get(a, "BS")), pim: num(get(a, "PIM")), fow: labels.includes("FW") ? num(get(a, "FW")) : 0, min: toiMinutes(get(a, "TOI")) });
          }
        }
      }
      // Decisions: the goalie with the most ice time takes the win; shutout = full game, no goals.
      if (final && goalies.length) {
        const main = [...goalies].sort((x, y) => y.toi - x.toi)[0]!;
        if (winnerCode === code) {
          byId.get(main.id)!.stats['w'] = 1;
          if (goalies.length === 1 && main.ga === 0) byId.get(main.id)!.stats['so'] = 1;
        }
      }
      continue;
    }
    // Baseball
    const details: any[] = (sum?.boxscore?.teams ?? []).find((t: any) => t.team?.abbreviation === code)?.details ?? [];
    const batDetail = (name: string) => details.find((d) => d.name === "battingDetails")?.stats?.find((x: any) => x.name === name)?.displayValue ?? "";
    const baserun = (name: string) => details.flatMap((d) => d.stats ?? []).find((x: any) => x.name === name)?.displayValue ?? "";
    const hitters: any[] = [];
    for (const block of side.statistics ?? []) {
      const labels: string[] = block.labels ?? [];
      const get = (a: any, l: string) => a.stats?.[labels.indexOf(l)] ?? "0";
      for (const a of block.athletes ?? []) {
        if (!a.stats?.length) continue;
        const id = String(a.athlete?.id);
        if (block.type === "batting") {
          hitters.push(a);
          const h = num(get(a, "H"));
          const hr = num(get(a, "HR"));
          put(id, code, { ab: num(get(a, "AB")), h, r: num(get(a, "R")), rbi: num(get(a, "RBI")), hr, bb: num(get(a, "BB")), k: num(get(a, "K")), b1: h - hr, b2: 0, b3: 0, sb: 0 });
        } else if (block.type === "pitching") {
          const ip = inningsValue(get(a, "IP"));
          const er = num(get(a, "ER"));
          const gs = a.starter ? 1 : 0;
          // Quality start: a starter going 6+ innings with 3 or fewer earned runs.
          const line: StatLine = { ip, ha: num(get(a, "H")), er, pbb: num(get(a, "BB")), pk: num(get(a, "K")), gs, qs: gs && ip >= 6 && er <= 3 ? 1 : 0 };
          for (const n of a.notes ?? []) {
            if (n.type !== "pitchingDecision") continue;
            const t = String(n.text ?? "").split(",")[0]!.trim().toUpperCase();
            if (t === "W") line['w'] = 1;
            else if (t === "L") line['l'] = 1;
            else if (t === "S" || t === "SV") line['sv'] = 1;
            else if (t === "H" || t === "HLD") line['hld'] = 1;
            else if (t === "BS") line['bs'] = 1;
          }
          put(id, code, line);
        }
      }
    }
    // Extra-base hits and steals live in the box-score notes by name.
    const credit = (text: string, key: "b2" | "b3" | "sb", fromSingles: boolean) => {
      for (const { name, count } of parseDetailList(text)) {
        const a = hitters.find((x) => nameMatches(name, x.athlete));
        const line = a ? byId.get(String(a.athlete.id)) : null;
        if (!line) continue;
        line.stats[key] = (line.stats[key] ?? 0) + count;
        if (fromSingles) line.stats['b1'] = Math.max(0, (line.stats['b1'] ?? 0) - count);
      }
    };
    credit(batDetail("doubles"), "b2", true);
    credit(batDetail("triples"), "b3", true);
    credit(baserun("stolenBases"), "sb", false);
  }
  return [...byId.values()];
}

/** Probable starting pitchers listed on the scoreboard (baseball only). */
export function probablesFrom(s: DailySport, comp: any): string[] {
  if (s !== "mlb" && s !== "nhl") return [];
  const out: string[] = [];
  for (const c of comp?.competitors ?? []) for (const p of c.probables ?? []) if (p?.athlete?.id) out.push(String(p.athlete.id));
  return out;
}

/* ------------------------------ Season averages ------------------------------ */

type Avg = { avg: StatLine; gp: number };

async function byAthletePages(s: DailySport, season: number, extra: string, pages: number) {
  const out: any[] = [];
  let names: Record<string, string[]> = {};
  for (let page = 1; page <= pages; page++) {
    const url = `https://site.web.api.espn.com/apis/common/v3/sports/${ESPN_PATH[s]}/statistics/byathlete?region=us&lang=en&isqualified=false&page=${page}&limit=200&season=${season}&seasontype=2${extra}`;
    const d = await espnJson<any>(url, { timeoutMs: 15_000 });
    if (!d?.athletes?.length) break;
    if (!Object.keys(names).length) for (const c of d.categories ?? []) names[c.name] = c.names ?? [];
    for (const a of d.athletes) {
      const v: Record<string, Record<string, number>> = {};
      for (const c of a.categories ?? []) {
        v[c.name] = {};
        (names[c.name] ?? []).forEach((n, i) => (v[c.name]![n] = Number(c.totals?.[i]) || 0));
      }
      out.push({ id: String(a.athlete.id), v });
    }
    if (page >= (d.pagination?.pages ?? 1)) break;
  }
  return out;
}

/** Per-game season averages keyed by athlete id (in fantasy stat keys). */
export async function seasonAverages(s: DailySport, season: number): Promise<Map<string, Avg>> {
  const out = new Map<string, Avg>();
  if (s === "nhl") {
    for (const r of await byAthletePages(s, season, "", 8)) {
      const g = r.v.general ?? {}, o = r.v.offensive ?? {}, d = r.v.defensive ?? {};
      const gp = g.games ?? 0;
      if (!gp) continue;
      const per = (x: number) => (x ?? 0) / gp;
      const goalie = (d.saves ?? 0) > 0 || (d.shotsAgainst ?? 0) > 0;
      out.set(r.id, {
        gp,
        avg: goalie
          ? { ga: per(d.goalsAgainst), sv: per(d.saves), sa: per(d.shotsAgainst), w: per(g.wins), so: per(d.shutouts) }
          : { g: per(o.goals), a: per(o.assists), pm: per(g.plusMinus), sog: per(o.shotsTotal), pim: per(r.v.penalties?.penaltyMinutes ?? 0), hit: 0, blk: 0 },
      });
    }
    return out;
  }
  if (s === "mlb") {
    for (const r of await byAthletePages(s, season, "", 5)) {
      const b = r.v.batting ?? {};
      const gp = b.gamesPlayed ?? 0;
      if (!gp || !(b.atBats > 0)) continue;
      const per = (x: number) => (x ?? 0) / gp;
      out.set(r.id, { gp, avg: { ab: per(b.atBats), h: per(b.hits), r: per(b.runs), hr: per(b.homeRuns), rbi: per(b.RBIs), bb: per(b.walks), k: per(b.strikeouts), sb: per(b.stolenBases), b2: per(b.doubles), b3: per(b.triples), b1: per((b.hits ?? 0) - (b.doubles ?? 0) - (b.triples ?? 0) - (b.homeRuns ?? 0)) } });
    }
    for (const r of await byAthletePages(s, season, "&category=pitching", 6)) {
      const p = r.v.pitching ?? {};
      const gp = p.gamesPlayed ?? 0;
      if (!gp || !(p.innings > 0)) continue;
      const per = (x: number) => (x ?? 0) / gp;
      const line: StatLine = { ip: per(inningsValue(p.innings)), ha: per(p.hits), er: per(p.earnedRuns), pbb: per(p.walks), pk: per(p.strikeouts), w: per(p.wins), l: per(p.losses), sv: per(p.saves), hld: per(p.holds), gs: per(p.gamesStarted) };
      const cur = out.get(r.id);
      if (!cur) { out.set(r.id, { gp, avg: line }); continue; }
      // Position players who mopped up an inning don't get pitching value.
      if (gp < 5) continue;
      // Two-way players: spread pitching over all games played so one day is one line.
      const scale = gp / Math.max(gp, cur.gp);
      const spread: StatLine = {};
      for (const [k, v] of Object.entries(line)) spread[k] = v * scale;
      out.set(r.id, { gp: Math.max(cur.gp, gp), avg: { ...cur.avg, ...spread } });
    }
    return out;
  }
  return out;
}
