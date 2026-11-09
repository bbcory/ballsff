/**
 * Builds the Games player packs from the raw open data fetched by fetch.sh.
 *
 *   bun scripts/games-data/build.ts <raw-dir> <out-dir> [nba|nfl|wnba ...]
 *
 * For each sport it (1) gathers every player-team-season on record, (2) fits
 * the team-strength model on every real team-season (held-out check on odd
 * seasons), and (3) calibrates the rarity boost with the draft bot so perfect
 * seasons land near the agreed targets. The output JSON is what the app loads.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parseCsv, num } from "./csv";
import { PACK_VERSION, type GamesPack, type PackPlayer, type PackTeam, type PackTeamSeason, type StrengthModel } from "../../src/lib/games/pack";
import { BASEBALL_FEATURES, HOCKEY_FEATURES, HOOPS_FEATURES, NFL_FEATURES, nflGroup } from "../../src/lib/games/strength";
import { calibrate, emptyModel, fitModel, markLive, TARGETS } from "./model";
import { compactPack } from "./compact";
import { espnMlbSeason, espnMlbYears, nameKey } from "./mlb-espn";
import { hoopsMaskFromCode } from "../../src/lib/games/ratings";
import { SPORT_GAMES, type GameSport } from "../../src/lib/games/sports";

const [rawDir, outDir, ...only] = process.argv.slice(2);
if (!rawDir || !outDir) throw new Error("usage: build.ts <raw-dir> <out-dir> [sports]");
if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });

const log = (...a: unknown[]) => console.log(...a);

// ---------------------------------------------------------------- helpers

function mode<T>(counts: Map<T, number>, fallback: T): T {
  let best = fallback;
  let n = -1;
  for (const [k, v] of counts) if (v > n) {
    best = k;
    n = v;
  }
  return best;
}

function bump<T>(m: Map<T, number>, k: T, by = 1) {
  m.set(k, (m.get(k) ?? 0) + by);
}

const hex = (c: string) => {
  const h = c.replace(/^#/, "").trim();
  return /^[0-9a-fA-F]{6}$/.test(h) ? `#${h.toLowerCase()}` : "#555555";
};

const clean = (name: string | undefined) => (name ?? "").replace(/\s+/g, " ").trim();

const round = (x: number, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

// ---------------------------------------------------------------- basketball

const NBA_DIV: Record<string, [string, string]> = {};
for (const [conf, div, teams] of [
  ["East", "Atlantic", "BOS BKN NY PHI TOR"],
  ["East", "Central", "CHI CLE DET IND MIL"],
  ["East", "Southeast", "ATL CHA MIA ORL WSH"],
  ["West", "Northwest", "DEN MIN OKC POR UTAH"],
  ["West", "Pacific", "GS LAC LAL PHX SAC"],
  ["West", "Southwest", "DAL HOU MEM NO SA"],
] as const) for (const t of teams.split(" ")) NBA_DIV[t] = [conf, div];

const WNBA_CONF: Record<string, string> = {};
for (const t of "ATL CHI CONN CON IND NY WSH WAS TOR".split(" ")) WNBA_CONF[t] = "East";
for (const t of "DAL GS LV LA MIN PHX PHO SEA SA POR".split(" ")) WNBA_CONF[t] = "West";

const NBA_MVP: Record<number, string> = {
  2002: "Tim Duncan", 2003: "Tim Duncan", 2004: "Kevin Garnett", 2005: "Steve Nash", 2006: "Steve Nash", 2007: "Dirk Nowitzki",
  2008: "Kobe Bryant", 2009: "LeBron James", 2010: "LeBron James", 2011: "Derrick Rose", 2012: "LeBron James", 2013: "LeBron James",
  2014: "Kevin Durant", 2015: "Stephen Curry", 2016: "Stephen Curry", 2017: "Russell Westbrook", 2018: "James Harden",
  2019: "Giannis Antetokounmpo", 2020: "Giannis Antetokounmpo", 2021: "Nikola Jokic", 2022: "Nikola Jokic", 2023: "Joel Embiid",
  2024: "Nikola Jokic", 2025: "Shai Gilgeous-Alexander", 2026: "Shai Gilgeous-Alexander",
};

const WNBA_MVP: Record<number, string> = {
  2003: "Lauren Jackson", 2004: "Lisa Leslie", 2005: "Sheryl Swoopes", 2006: "Lisa Leslie", 2007: "Lauren Jackson", 2008: "Candace Parker",
  2009: "Diana Taurasi", 2010: "Lauren Jackson", 2011: "Tamika Catchings", 2012: "Candace Parker", 2013: "Maya Moore", 2014: "Maya Moore",
  2015: "Elena Delle Donne", 2016: "Nneka Ogwumike", 2017: "Sylvia Fowles", 2018: "Breanna Stewart", 2019: "Elena Delle Donne",
  2020: "A'ja Wilson", 2021: "Jonquel Jones", 2022: "A'ja Wilson", 2023: "Breanna Stewart", 2024: "A'ja Wilson", 2025: "A'ja Wilson",
};

/** Wooden Award winners (men's). Seasons are the year the season ended. */
const NCAAM_POY: Record<number, string> = {
  2003: "David West", 2004: "Jameer Nelson", 2005: "Andrew Bogut", 2006: "JJ Redick", 2007: "Kevin Durant", 2008: "Tyler Hansbrough",
  2009: "Blake Griffin", 2010: "Evan Turner", 2011: "Jimmer Fredette", 2012: "Anthony Davis", 2013: "Trey Burke", 2014: "Doug McDermott",
  2015: "Frank Kaminsky", 2016: "Buddy Hield", 2017: "Frank Mason III", 2018: "Jalen Brunson", 2019: "Zion Williamson", 2020: "Obi Toppin",
  2021: "Luka Garza", 2022: "Oscar Tshiebwe", 2023: "Zach Edey", 2024: "Zach Edey", 2025: "Cooper Flagg",
};

/** Wooden Award winners (women's). */
const NCAAW_POY: Record<number, string> = {
  2004: "Alana Beard", 2005: "Seimone Augustus", 2006: "Seimone Augustus", 2007: "Candace Parker", 2008: "Candace Parker", 2009: "Maya Moore",
  2010: "Tina Charles", 2011: "Maya Moore", 2012: "Brittney Griner", 2013: "Brittney Griner", 2015: "Breanna Stewart", 2016: "Breanna Stewart",
  2017: "Kelsey Plum", 2018: "A'ja Wilson", 2019: "Megan Gustafson", 2020: "Sabrina Ionescu", 2021: "Paige Bueckers", 2022: "Aliyah Boston",
  2023: "Caitlin Clark", 2024: "Caitlin Clark",
};

/**
 * Schedule-adjusted ratings (simple rating system): each team's margin per
 * game against an average team, solved from every game it played. College
 * schedules differ so much that raw margins would rank a mid-major above a
 * power-conference champion.
 */
function srs(games: Array<{ team: string; opp: string; margin: number; home: number }>, iters = 60): Map<string, number> {
  const r = new Map<string, number>();
  const by = new Map<string, Array<{ opp: string; margin: number; home: number }>>();
  for (const g of games) {
    if (!by.has(g.team)) by.set(g.team, []);
    by.get(g.team)!.push(g);
    r.set(g.team, 0);
  }
  let home = 0;
  for (let it = 0; it < iters; it++) {
    const next = new Map<string, number>();
    for (const [t, list] of by) {
      let s = 0;
      // Cap blowouts so one 60-point win over a non-D1 side doesn't move a rating.
      for (const g of list) s += Math.max(-30, Math.min(30, g.margin)) - home * g.home + (r.get(g.opp) ?? 0);
      next.set(t, s / list.length);
    }
    let hs = 0;
    let hn = 0;
    for (const g of games) {
      if (g.home !== 1) continue;
      hs += Math.max(-30, Math.min(30, g.margin)) - ((next.get(g.team) ?? 0) - (next.get(g.opp) ?? 0));
      hn++;
    }
    home = hn ? hs / hn / 2 + home / 2 : 0;
    for (const [t, v] of next) r.set(t, v);
  }
  return r;
}

/**
 * Division I schools in a season. ESPN's college feeds also carry lower
 * divisions in some years; D-I teams play most of their games against other
 * D-I teams, lower-division teams only a handful. Start from the best-rated
 * teams and keep adding teams that play enough of their schedule against the
 * set, until nothing changes.
 */
function divisionOne(games: Array<{ team: string; opp: string }>, rating: Map<string, number>, minGames: number): Set<string> {
  const opps = new Map<string, string[]>();
  for (const g of games) {
    if (!opps.has(g.team)) opps.set(g.team, []);
    opps.get(g.team)!.push(g.opp);
  }
  const eligible = [...opps].filter(([, l]) => l.length >= minGames).map(([t]) => t);
  const set = new Set(eligible.sort((a, b) => (rating.get(b) ?? 0) - (rating.get(a) ?? 0)).slice(0, 150));
  for (let it = 0; it < 30; it++) {
    let changed = false;
    for (const t of eligible) {
      const list = opps.get(t) ?? [];
      const share = list.filter((o) => set.has(o)).length / Math.max(1, list.length);
      const inSet = set.has(t);
      if (!inSet && share >= 0.25) {
        set.add(t);
        changed = true;
      } else if (inSet && share < 0.15) {
        set.delete(t);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return set;
}

const minutesOf = (v: string | undefined) => {
  if (!v) return 0;
  if (v.includes(":")) {
    const [m, s] = v.split(":");
    return num(m) + num(s) / 60;
  }
  return num(v);
};

const HOOPS_COLS = ["gp", "gs", "min", "pts", "orb", "drb", "ast", "stl", "blk", "tov", "pf", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "pos", "pm", "pmMin"];

function buildHoops(sport: "nba" | "wnba" | "ncaam" | "ncaaw"): GamesPack {
  const dir = join(rawDir!, sport);
  const college = sport === "ncaam" || sport === "ncaaw";
  const fileOf = (y: number) => join(dir, college ? `box_${y}.slim.csv` : `box_${y}.csv`);
  const seasons: number[] = [];
  for (let y = 1990; y <= 2030; y++) if (existsSync(fileOf(y))) seasons.push(y);
  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const ts: PackTeamSeason[] = [];
  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  const latestTeam = new Map<string, { s: number; a: string; n: string; c: string; c2: string }>();
  const nameSeasonRows = new Map<string, number[]>();

  for (const season of seasons) {
    const data = parseCsv(readFileSync(fileOf(season), "utf8"));
    // Team games (regular season and playoffs).
    const games = new Map<string, { team: string; opp: string; type: number; date: string; us: number; them: number; win: boolean; home: number }>();
    type Acc = { pid: string; team: string; gp: number; gs: number; s: number[]; fta: number; pm: number; pmMin: number; pos: Map<string, number>; jersey: Map<string, number>; name: string; head: string };
    const acc = new Map<string, Acc>();
    for (const r of data) {
      const type = num(r["season_type"]);
      const team = r["team_id"] ?? "";
      const gid = r["game_id"] ?? "";
      if (!team || !gid) continue;
      const gk = `${gid}-${team}`;
      if (!games.has(gk)) {
        games.set(gk, {
          team,
          opp: r["opponent_team_id"] ?? "",
          type,
          date: r["game_date"] ?? "",
          us: num(r["team_score"]),
          them: num(r["opponent_team_score"]),
          win: (r["team_winner"] ?? "").toUpperCase() === "TRUE",
          home: r["home_away"] === "home" ? 1 : r["home_away"] === "away" ? -1 : 0,
        });
        const cur = latestTeam.get(team);
        if (!cur || cur.s <= season) {
          latestTeam.set(team, { s: season, a: r["team_abbreviation"] ?? "", n: r["team_display_name"] ?? "", c: r["team_color"] ?? "", c2: r["team_alternate_color"] ?? "" });
        }
      }
      if (type !== 2) continue;
      const pid = r["athlete_id"] ?? "";
      if (!pid) continue;
      const min = minutesOf(r["minutes"]);
      const dnp = (r["did_not_play"] ?? "").toUpperCase() === "TRUE";
      if (dnp || min <= 0) continue;
      const key = `${pid}|${team}`;
      let a = acc.get(key);
      if (!a) {
        a = { pid, team, gp: 0, gs: 0, s: new Array(14).fill(0), fta: 0, pm: 0, pmMin: 0, pos: new Map(), jersey: new Map(), name: clean(r["athlete_display_name"]), head: "" };
        acc.set(key, a);
      }
      a.gp++;
      if ((r["starter"] ?? "").toUpperCase() === "TRUE") a.gs++;
      const vals = [min, num(r["points"]), num(r["offensive_rebounds"]), num(r["defensive_rebounds"]), num(r["assists"]), num(r["steals"]), num(r["blocks"]), num(r["turnovers"]), num(r["fouls"]), num(r["field_goals_made"]), num(r["field_goals_attempted"]), num(r["three_point_field_goals_made"]), num(r["three_point_field_goals_attempted"]), num(r["free_throws_made"])];
      vals.forEach((v, k) => (a!.s[k] += v));
      a.fta += num(r["free_throws_attempted"]);
      const pmRaw = r["plus_minus"] ?? "";
      if (pmRaw !== "" && pmRaw !== "--" && pmRaw !== "NA") {
        a.pm += num(pmRaw);
        a.pmMin += min;
      }
      bump(a.pos, (r["athlete_position_abbreviation"] ?? "").toUpperCase());
      if (r["athlete_jersey"]) bump(a.jersey, r["athlete_jersey"]);
      if (r["athlete_headshot_href"]) a.head = r["athlete_headshot_href"];
    }
    // Early college seasons in the feed have scores but almost no player box scores.
    if (college && acc.size < 1500) {
      log(`${sport} ${season}: skipped (${acc.size} player rows)`);
      continue;
    }
    // Team-seasons.
    const byTeam = new Map<string, { w: number; l: number; g: number; pf: number; pa: number; post: Array<{ opp: string; win: boolean; date: string }> }>();
    for (const g of games.values()) {
      const t = byTeam.get(g.team) ?? { w: 0, l: 0, g: 0, pf: 0, pa: 0, post: [] };
      if (g.type === 2) {
        t.g++;
        t.pf += g.us;
        t.pa += g.them;
        if (g.win) t.w++;
        else t.l++;
      } else if (g.type === 3) t.post.push({ opp: g.opp, win: g.win, date: g.date });
      byTeam.set(g.team, t);
    }
    // Playoff results: series won per team, champion = winner of the last playoff game.
    const allPost = [...games.values()].filter((g) => g.type === 3).sort((a, b) => a.date.localeCompare(b.date));
    // 2020: the college tournaments were cancelled, so nobody won a title.
    const lastGame = college && season === 2020 ? undefined : allPost[allPost.length - 1];
    const champ = lastGame ? (lastGame.win ? lastGame.team : lastGame.opp) : "";
    const finalist = lastGame ? (lastGame.win ? lastGame.opp : lastGame.team) : "";
    let ratings = college ? srs([...games.values()].filter((g) => g.us + g.them > 0).map((g) => ({ team: g.team, opp: g.opp, margin: g.us - g.them, home: g.home }))) : null;
    const tsIndexHere = new Map<string, number>();
    const realGames = Math.max(...[...byTeam.values()].map((t) => t.g));
    const d1 = college && ratings ? divisionOne([...games.values()].map((g) => ({ team: g.team, opp: g.opp })), ratings, realGames * 0.4) : null;
    // Schedule strength: the average rating of the D-I opponents a team played.
    const sosOf = (team: string) => {
      const opp = [...games.values()].filter((g) => g.team === team && (!d1 || d1.has(g.opp)));
      return opp.reduce((a, g) => a + (ratings?.get(g.opp) ?? 0), 0) / Math.max(1, opp.length);
    };
    // Ratings from D-I games only.
    if (d1) ratings = srs([...games.values()].filter((g) => g.us + g.them > 0 && d1.has(g.team) && d1.has(g.opp)).map((g) => ({ team: g.team, opp: g.opp, margin: g.us - g.them, home: g.home })));
    for (const [team, t] of byTeam) {
      // All-Star and exhibition sides play a game or two; real teams play a season.
      if (t.g < realGames * 0.4) continue;
      if (d1 && !d1.has(team)) continue;
      if (!teamIdx.has(team)) {
        teamIdx.set(team, teams.length);
        teams.push({ k: team, a: "", n: "", c: "", c2: "", conf: "", div: "" });
      }
      const series = new Map<string, number>();
      for (const p of t.post) bump(series, p.opp, p.win ? 1 : -1);
      const seriesWon = [...series.values()].filter((v) => v > 0).length;
      const po = team === champ ? 4 : team === finalist ? 3 : seriesWon > 0 ? 2 : t.post.length > 0 ? 1 : 0;
      const sample = data.find((r) => r["team_id"] === team && num(r["season_type"]) === 2);
      tsIndexHere.set(team, ts.length);
      ts.push({ t: teamIdx.get(team)!, s: season, n: sample?.["team_display_name"] ?? "", a: sample?.["team_abbreviation"] ?? "", w: t.w, l: t.l, d: 0, g: t.g, pf: t.pf, pa: t.pa, po, coach: "", ...(ratings ? { r: round(ratings.get(team) ?? 0, 2), sos: round(sosOf(team), 2) } : {}) });
    }
    // Rows.
    for (const a of acc.values()) {
      const tsi = tsIndexHere.get(a.team);
      if (tsi === undefined) continue;
      // College rosters carry walk-ons who play a few garbage-time minutes; they'd only bloat the pack.
      if (college && (a.gp < 5 || a.s[0]! < 100)) continue;
      if (!playerIdx.has(a.pid)) {
        playerIdx.set(a.pid, players.length);
        players.push({ id: a.pid, n: a.name, p: "", j: "", h: "", ht: 0, wt: 0, col: "", dy: 0, dr: 0, dp: 0, by: 0, e: a.pid });
      }
      const pi = playerIdx.get(a.pid)!;
      const pl = players[pi]!;
      pl.n = a.name || pl.n;
      if (a.head) pl.h = a.head;
      const jersey = mode(a.jersey, "");
      if (jersey) pl.j = jersey;
      const posCode = mode(a.pos, "");
      let mask = hoopsMaskFromCode(posCode);
      for (const [code, n] of a.pos) if (n >= a.gp * 0.25) mask |= hoopsMaskFromCode(code);
      const [min, pts, orb, drb, ast, stl, blk, tov, pf, fgm, fga, tpm, tpa, ftm] = a.s;
      const fta = a.fta;
      outRows.push([pi, tsi, a.gp, a.gs, round(min!, 1), pts!, orb!, drb!, ast!, stl!, blk!, tov!, pf!, fgm!, fga!, tpm!, tpa!, ftm!, fta, mask, a.pm, round(a.pmMin, 1)]);
      const k = `${season}|${a.name}`;
      nameSeasonRows.set(k, [...(nameSeasonRows.get(k) ?? []), pi]);
    }
    log(`${sport} ${season}: ${acc.size} rows, ${byTeam.size} teams, champion ${champ}`);
  }
  // Player main position = mode over career rows.
  const posCount = new Map<number, Map<string, number>>();
  const maskAt = 2 + HOOPS_COLS.indexOf("pos");
  for (const r of outRows) {
    const mask = r[maskAt]!;
    const code = mask & 1 ? "PG" : mask & 2 ? "SG" : mask & 4 ? "SF" : mask & 8 ? "PF" : mask & 16 ? "C" : "";
    const m = posCount.get(r[0]!) ?? new Map();
    bump(m, code, r[2]!);
    posCount.set(r[0]!, m);
  }
  posCount.forEach((m, pi) => (players[pi]!.p = mode(m, "")));
  // Teams: current identity.
  for (const t of teams) {
    const cur = latestTeam.get(t.k);
    t.a = cur?.a ?? t.k;
    t.n = cur?.n ?? t.k;
    t.c = hex(cur?.c ?? "");
    t.c2 = hex(cur?.c2 ?? "");
    if (sport === "nba") {
      const [conf, div] = NBA_DIV[t.a] ?? ["", ""];
      t.conf = conf;
      t.div = div;
    } else if (sport === "wnba") t.conf = WNBA_CONF[t.a] ?? "";
  }
  const mvp: Record<string, number> = {};
  const awards = sport === "nba" ? NBA_MVP : sport === "wnba" ? WNBA_MVP : sport === "ncaam" ? NCAAM_POY : NCAAW_POY;
  for (const [season, name] of Object.entries(awards)) {
    const hits = [...new Set(nameSeasonRows.get(`${season}|${name}`) ?? [])];
    if (hits.length === 1) mvp[season] = hits[0]!;
    else log(`  MVP ${season} ${name}: ${hits.length} matches`);
  }
  return {
    v: PACK_VERSION,
    sport,
    built: new Date().toISOString().slice(0, 10),
    first: seasons[0] ?? 0,
    last: seasons[seasons.length - 1] ?? 0,
    credit: college ? "College box scores: ESPN via the SportsDataverse data releases." : "Box scores: ESPN via the SportsDataverse (hoopR / wehoop) data releases.",
    ...(college ? { face: `https://a.espncdn.com/i/headshots/${sport === "ncaam" ? "mens" : "womens"}-college-basketball/players/full/{e}.png` } : {}),
    cols: HOOPS_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    model: college ? emptyModel(HOOPS_FEATURES.length + 1, [...HOOPS_FEATURES, "sos"]) : emptyModel(HOOPS_FEATURES.length, [...HOOPS_FEATURES]),
  };
}

// ---------------------------------------------------------------- football

const NFL_FRANCHISE: Record<string, string> = { STL: "LA", LAR: "LA", SD: "LAC", OAK: "LV" };
const NFL_MVP: Record<number, string[]> = {
  1999: ["Kurt Warner"], 2000: ["Marshall Faulk"], 2001: ["Kurt Warner"], 2002: ["Rich Gannon"], 2003: ["Peyton Manning", "Steve McNair"],
  2004: ["Peyton Manning"], 2005: ["Shaun Alexander"], 2006: ["LaDainian Tomlinson"], 2007: ["Tom Brady"], 2008: ["Peyton Manning"],
  2009: ["Peyton Manning"], 2010: ["Tom Brady"], 2011: ["Aaron Rodgers"], 2012: ["Adrian Peterson"], 2013: ["Peyton Manning"],
  2014: ["Aaron Rodgers"], 2015: ["Cam Newton"], 2016: ["Matt Ryan"], 2017: ["Tom Brady"], 2018: ["Patrick Mahomes"], 2019: ["Lamar Jackson"],
  2020: ["Aaron Rodgers"], 2021: ["Aaron Rodgers"], 2022: ["Patrick Mahomes"], 2023: ["Lamar Jackson"], 2024: ["Josh Allen"],
};

function washingtonName(season: number) {
  return season <= 2019 ? "Washington Redskins" : season <= 2021 ? "Washington Football Team" : "Washington Commanders";
}

const NFL_COLS = ["gp", "cmp", "att", "pyd", "ptd", "int", "sk", "pepa", "p20", "car", "ryd", "rtd", "repa", "r10", "rec", "tgt", "wyd", "wtd", "wepa", "yac", "w20", "fl", "tk", "tka", "tfl", "sacks", "qbh", "dint", "pd", "ff", "dtd", "ppr"];

function buildNfl(): GamesPack {
  const dir = join(rawDir!, "nfl");
  const teamsCsv = parseCsv(readFileSync(join(dir, "teams.csv"), "utf8"));
  const teamInfo = new Map(teamsCsv.map((t) => [t["team_abbr"] ?? "", t]));
  const playersCsv = parseCsv(readFileSync(join(dir, "players.csv"), "utf8"));
  const pinfo = new Map(playersCsv.map((p) => [p["gsis_id"] ?? "", p]));
  const gamesCsv = parseCsv(readFileSync(join(dir, "games.csv"), "utf8"));
  const seasons: number[] = [];
  for (let y = 1999; y <= 2030; y++) if (existsSync(join(dir, `week_${y}.csv`))) seasons.push(y);

  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const franchiseOf = (abbr: string) => NFL_FRANCHISE[abbr] ?? abbr;
  for (const abbr of new Set(gamesCsv.map((g) => franchiseOf(g["home_team"] ?? "")))) {
    const info = teamInfo.get(abbr);
    teamIdx.set(abbr, teams.length);
    const conf = info?.["team_conf"] ?? "";
    teams.push({ k: abbr, a: abbr, n: info?.["team_name"] ?? abbr, c: hex(info?.["team_color"] ?? ""), c2: hex(info?.["team_color2"] ?? ""), conf, div: (info?.["team_division"] ?? "").replace(`${conf} `, "") });
  }

  const ts: PackTeamSeason[] = [];
  const tsKey = new Map<string, number>();
  for (const season of seasons) {
    const g = gamesCsv.filter((x) => num(x["season"]) === season && x["home_score"] !== "" && x["away_score"] !== "");
    const rec = new Map<string, { abbr: string; w: number; l: number; d: number; g: number; pf: number; pa: number; coach: Map<string, number>; post: number; sb: number; sbLoss: number; postPlayed: number }>();
    const get = (abbr: string) => {
      const f = franchiseOf(abbr);
      let r = rec.get(f);
      if (!r) {
        r = { abbr, w: 0, l: 0, d: 0, g: 0, pf: 0, pa: 0, coach: new Map(), post: 0, sb: 0, sbLoss: 0, postPlayed: 0 };
        rec.set(f, r);
      }
      return r;
    };
    for (const x of g) {
      const hs = num(x["home_score"]);
      const as = num(x["away_score"]);
      const H = get(x["home_team"] ?? "");
      const A = get(x["away_team"] ?? "");
      bump(H.coach, x["home_coach"] ?? "");
      bump(A.coach, x["away_coach"] ?? "");
      if (x["game_type"] === "REG") {
        for (const [T, us, them] of [[H, hs, as], [A, as, hs]] as const) {
          T.g++;
          T.pf += us;
          T.pa += them;
          if (us > them) T.w++;
          else if (us < them) T.l++;
          else T.d++;
        }
      } else {
        H.postPlayed++;
        A.postPlayed++;
        const homeWon = hs > as;
        (homeWon ? H : A).post++;
        if (x["game_type"] === "SB") {
          (homeWon ? H : A).sb++;
          (homeWon ? A : H).sbLoss++;
        }
      }
    }
    for (const [f, r] of rec) {
      if (r.g === 0) continue;
      const name = f === "WAS" ? washingtonName(season) : teamInfo.get(r.abbr)?.["team_name"] ?? r.abbr;
      const po = r.sb ? 4 : r.sbLoss ? 3 : r.post > 0 ? 2 : r.postPlayed > 0 ? 1 : 0;
      tsKey.set(`${f}-${season}`, ts.length);
      ts.push({ t: teamIdx.get(f)!, s: season, n: name, a: r.abbr, w: r.w, l: r.l, d: r.d, g: r.g, pf: r.pf, pa: r.pa, po, coach: mode(r.coach, "") });
    }
  }

  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  const nameSeasonRows = new Map<string, number[]>();
  const KEEP = new Set(["QB", "RB", "WR", "TE", "EDGE", "DB"]);
  for (const season of seasons) {
    const data = parseCsv(readFileSync(join(dir, `week_${season}.csv`), "utf8"));
    type Acc = { pid: string; team: string; games: Set<string>; s: number[]; pos: Map<string, number>; name: string; head: string };
    const acc = new Map<string, Acc>();
    for (const r of data) {
      if (r["season_type"] !== "REG") continue;
      const pid = r["player_id"] ?? "";
      if (!pid || pid === "0") continue;
      const team = franchiseOf(r["team"] ?? "");
      const key = `${pid}|${team}`;
      let a = acc.get(key);
      if (!a) {
        a = { pid, team, games: new Set(), s: new Array(NFL_COLS.length - 1).fill(0), pos: new Map(), name: clean(r["player_display_name"]), head: r["headshot_url"] ?? "" };
        acc.set(key, a);
      }
      a.games.add(r["game_id"] ?? r["week"] ?? "");
      bump(a.pos, (r["position"] ?? "").toUpperCase());
      const v = [
        num(r["completions"]), num(r["attempts"]), num(r["passing_yards"]), num(r["passing_tds"]), num(r["passing_interceptions"]), num(r["sacks_suffered"]), num(r["passing_epa"]), num(r["passing_20"]),
        num(r["carries"]), num(r["rushing_yards"]), num(r["rushing_tds"]), num(r["rushing_epa"]), num(r["rushing_10"]),
        num(r["receptions"]), num(r["targets"]), num(r["receiving_yards"]), num(r["receiving_tds"]), num(r["receiving_epa"]), num(r["receiving_yards_after_catch"]), num(r["receiving_20"]),
        num(r["rushing_fumbles_lost"]) + num(r["receiving_fumbles_lost"]) + num(r["sack_fumbles_lost"]),
        num(r["def_tackles_solo"]), num(r["def_tackle_assists"]), num(r["def_tackles_for_loss"]), num(r["def_sacks"]), num(r["def_qb_hits"]), num(r["def_interceptions"]), num(r["def_pass_defended"]), num(r["def_fumbles_forced"]), num(r["def_tds"]),
        num(r["fantasy_points_ppr"]),
      ];
      v.forEach((x, k) => (a!.s[k] += x));
    }
    let kept = 0;
    for (const a of acc.values()) {
      const tsi = tsKey.get(`${a.team}-${season}`);
      if (tsi === undefined) continue;
      const info = pinfo.get(a.pid);
      const posRaw = (info?.["position"] || mode(a.pos, "")).toUpperCase();
      const group = nflGroup(posRaw) || nflGroup(mode(a.pos, ""));
      if (!KEEP.has(group)) continue;
      if (!playerIdx.has(a.pid)) {
        playerIdx.set(a.pid, players.length);
        const ht = info?.["height"] ?? "";
        const inches = ht.includes("-") ? num(ht.split("-")[0]) * 12 + num(ht.split("-")[1]) : num(ht);
        players.push({
          id: a.pid,
          n: clean(info?.["display_name"]) || a.name,
          p: posRaw === "EDGE" ? "DE" : posRaw || group,
          j: info?.["jersey_number"] && info["jersey_number"] !== "0" ? String(num(info["jersey_number"])) : "",
          h: info?.["headshot"] || a.head || "",
          ht: inches,
          wt: num(info?.["weight"]),
          col: info?.["college_name"] ?? "",
          dy: num(info?.["draft_year"]),
          dr: num(info?.["draft_round"]),
          dp: num(info?.["draft_pick"]),
          by: num((info?.["birth_date"] ?? "").slice(0, 4)),
          e: info?.["espn_id"] ?? "",
        });
      }
      const pi = playerIdx.get(a.pid)!;
      outRows.push([pi, tsi, a.games.size, ...a.s.map((x) => round(x, 2))]);
      const k = `${season}|${players[pi]!.n}`;
      nameSeasonRows.set(k, [...(nameSeasonRows.get(k) ?? []), pi]);
      kept++;
    }
    log(`nfl ${season}: ${kept} rows`);
  }
  const mvp: Record<string, number> = {};
  for (const [season, names] of Object.entries(NFL_MVP)) {
    const hits = [...new Set(nameSeasonRows.get(`${season}|${names[0]}`) ?? [])];
    if (hits.length === 1) mvp[season] = hits[0]!;
    else log(`  MVP ${season} ${names[0]}: ${hits.length} matches`);
  }
  return {
    v: PACK_VERSION,
    sport: "nfl",
    built: new Date().toISOString().slice(0, 10),
    first: seasons[0] ?? 0,
    last: seasons[seasons.length - 1] ?? 0,
    credit: "Stats, schedules and players: nflverse (CC BY 4.0 data releases).",
    cols: NFL_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    model: emptyModel(NFL_FEATURES.length, [...NFL_FEATURES]),
  };
}

// ---------------------------------------------------------------- hockey

const NHL_COLORS: Record<string, [string, string]> = {
  ANA: ["#F47A38", "#B9975B"], ARI: ["#8C2633", "#E2D6B5"], PHX: ["#8C2633", "#E2D6B5"], BOS: ["#FFB81C", "#000000"], BUF: ["#003087", "#FFB81C"],
  CGY: ["#C8102E", "#F1BE48"], CAR: ["#CE1126", "#000000"], CHI: ["#CF0A2C", "#000000"], COL: ["#6F263D", "#236192"], CBJ: ["#002654", "#CE1126"],
  DAL: ["#006847", "#8F8F8C"], DET: ["#CE1126", "#FFFFFF"], EDM: ["#041E42", "#FF4C00"], FLA: ["#041E42", "#C8102E"], LAK: ["#111111", "#A2AAAD"],
  MIN: ["#154734", "#A6192E"], MTL: ["#AF1E2D", "#192168"], NSH: ["#FFB81C", "#041E42"], NJD: ["#CE1126", "#000000"], NYI: ["#00539B", "#F47D30"],
  NYR: ["#0038A8", "#CE1126"], OTT: ["#C52032", "#C2912C"], PHI: ["#F74902", "#000000"], PIT: ["#FCB514", "#000000"], SJS: ["#006D75", "#EA7200"],
  SEA: ["#001628", "#99D9D9"], STL: ["#002F87", "#FCB514"], TBL: ["#002868", "#FFFFFF"], TOR: ["#00205B", "#FFFFFF"], UTA: ["#71AFE5", "#090909"],
  VAN: ["#00205B", "#00843D"], VGK: ["#B4975A", "#333F42"], WSH: ["#041E42", "#C8102E"], WPG: ["#041E42", "#004C97"], ATL: ["#5C88DA", "#041E42"],
};
const NHL_DIV: Record<string, [string, string]> = {};
for (const [conf, div, teams] of [
  ["East", "Atlantic", "BOS BUF DET FLA MTL OTT TBL TOR"],
  ["East", "Metropolitan", "CAR CBJ NJD NYI NYR PHI PIT WSH"],
  ["West", "Central", "UTA ARI PHX CHI COL DAL MIN NSH STL WPG ATL"],
  ["West", "Pacific", "ANA CGY EDM LAK SJS SEA VAN VGK"],
] as const) for (const t of teams.split(" ")) NHL_DIV[t] = [conf, div];

/** Hart Trophy winners (season = the year it ended). */
const NHL_HART: Record<number, string> = {
  2010: "Henrik Sedin", 2011: "Corey Perry", 2012: "Evgeni Malkin", 2013: "Alex Ovechkin", 2014: "Sidney Crosby", 2015: "Carey Price",
  2016: "Patrick Kane", 2017: "Connor McDavid", 2018: "Taylor Hall", 2019: "Nikita Kucherov", 2020: "Leon Draisaitl", 2021: "Connor McDavid",
  2022: "Auston Matthews", 2023: "Connor McDavid", 2024: "Nathan MacKinnon", 2025: "Connor Hellebuyck",
};

/** The Thrashers moved to Winnipeg; same franchise. */
const NHL_FRANCHISE: Record<string, string> = { "11": "52" };

const HOCKEY_COLS = ["gp", "toi", "g", "a", "pts", "pm", "pim", "hit", "ppg", "sog", "blk", "gv", "tk", "gs", "gtoi", "sa", "sv", "ga", "gw"];

const clock = (v: string | undefined) => {
  if (!v) return 0;
  const [m, sec] = v.split(":");
  return num(m) + num(sec) / 60;
};

function buildNhl(): GamesPack {
  const dir = join(rawDir!, "nhl");
  const seasons: number[] = [];
  for (let y = 2000; y <= 2030; y++) if (existsSync(join(dir, `skater_${y}.csv`)) && existsSync(join(dir, `sched_${y}.csv`))) seasons.push(y);
  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const latest = new Map<string, { s: number; a: string; n: string }>();
  const ts: PackTeamSeason[] = [];
  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  const nameSeasonRows = new Map<string, number[]>();
  const info = new Map<string, { name: string; pos: Map<string, number>; jersey: Map<string, number>; head: string; headS: number }>();
  const outSeasons: number[] = [];
  for (const file of seasons) {
    const sched = parseCsv(readFileSync(join(dir, `sched_${file}.csv`), "utf8"));
    const full = sched[0]?.["season_full"] ?? "";
    const season = full.length === 8 ? num(full.slice(4)) : file;
    outSeasons.push(season);
    const nameByAbbr = new Map<string, string>();
    for (const g of sched) {
      nameByAbbr.set(g["home_team_abbr"] ?? "", g["home_team_name"] ?? "");
      nameByAbbr.set(g["away_team_abbr"] ?? "", g["away_team_name"] ?? "");
    }
    const skaters = parseCsv(readFileSync(join(dir, `skater_${file}.csv`), "utf8"));
    const goalies = existsSync(join(dir, `goalie_${file}.csv`)) ? parseCsv(readFileSync(join(dir, `goalie_${file}.csv`), "utf8")) : [];
    const rosterFile = join(dir, `game_rosters_${file}.csv`);
    if (existsSync(rosterFile)) {
      for (const r of parseCsv(readFileSync(rosterFile, "utf8"))) {
        const id = r["player_id"] ?? "";
        if (!id) continue;
        let x = info.get(id);
        if (!x) {
          x = { name: "", pos: new Map(), jersey: new Map(), head: "", headS: 0 };
          info.set(id, x);
        }
        x.name = clean(r["full_name"]) || x.name;
        bump(x.pos, (r["position_code"] ?? "").toUpperCase());
        if (r["sweater_number"]) bump(x.jersey, r["sweater_number"]);
        if (season >= x.headS) {
          x.headS = season;
          x.head = `https://assets.nhle.com/mugs/nhl/${full}/${r["team_abbr"] ?? ""}/${id}.png`;
        }
      }
    }
    // Team ids by abbreviation (schedules only carry abbreviations).
    const idByAbbr = new Map<string, string>();
    for (const r of skaters) idByAbbr.set(r["team_abbrev"] ?? "", r["team_id"] ?? "");
    const franchise = (id: string) => NHL_FRANCHISE[id] ?? id;
    type Rec = { w: number; l: number; otl: number; g: number; pf: number; pa: number; series: Map<string, { opp: string; w: number; l: number; round: number }> };
    const rec = new Map<string, Rec>();
    const get = (abbr: string) => {
      const id = franchise(idByAbbr.get(abbr) ?? abbr);
      let r = rec.get(id);
      if (!r) {
        r = { w: 0, l: 0, otl: 0, g: 0, pf: 0, pa: 0, series: new Map() };
        rec.set(id, r);
      }
      const cur = latest.get(id);
      if (!cur || cur.s <= season) latest.set(id, { s: season, a: abbr, n: nameByAbbr.get(abbr) ?? abbr });
      return r;
    };
    // Results from the box scores: the schedule files carry placeholder scores in some seasons.
    // Goals = skater goals; the winner = the team whose goalie got the W (shootouts included).
    // Game ids: YYYY02NNNN regular season, YYYY03RSG playoffs (round, series, game).
    type BoxGame = { teams: Map<string, { goals: number; home: boolean }>; winner: string; goalieMin: Map<string, number> };
    const boxGames = new Map<string, BoxGame>();
    const bg = (gid: string) => {
      let g = boxGames.get(gid);
      if (!g) {
        g = { teams: new Map(), winner: "", goalieMin: new Map() };
        boxGames.set(gid, g);
      }
      return g;
    };
    for (const r of skaters) {
      const g = bg(r["game_id"] ?? "");
      const abbr = r["team_abbrev"] ?? "";
      const t = g.teams.get(abbr) ?? { goals: 0, home: r["home_away"] === "home" };
      t.goals += num(r["goals"]);
      g.teams.set(abbr, t);
    }
    for (const r of goalies) {
      const g = bg(r["game_id"] ?? "");
      const abbr = r["team_abbrev"] ?? "";
      if (!g.teams.has(abbr)) g.teams.set(abbr, { goals: 0, home: r["home_away"] === "home" });
      if (r["decision"] === "W") g.winner = abbr;
      g.goalieMin.set(abbr, (g.goalieMin.get(abbr) ?? 0) + clock(r["toi"]));
    }
    const regGames = new Set<string>();
    for (const [gid, g] of boxGames) {
      if (g.teams.size !== 2) continue;
      const kind = gid.slice(4, 6);
      if (kind !== "02" && kind !== "03") continue;
      const [[ha, hx], [aa, ax]] = [...g.teams].sort((x, y) => Number(y[1].home) - Number(x[1].home));
      const winner = g.winner || (hx.goals > ax.goals ? ha : ax.goals > hx.goals ? aa : "");
      if (!winner) continue;
      const H = get(ha);
      const A = get(aa);
      if (kind === "02") {
        regGames.add(gid);
        const ot = Math.max(...g.goalieMin.values()) > 60.5;
        for (const [T, abbr, us, them] of [[H, ha, hx.goals, ax.goals], [A, aa, ax.goals, hx.goals]] as const) {
          T.g++;
          // A shootout winner is credited one goal, as in the standings.
          const won = winner === abbr;
          T.pf += us + (won && us <= them ? 1 : 0);
          T.pa += them + (!won && us >= them ? 1 : 0);
          if (won) T.w++;
          else if (ot) T.otl++;
          else T.l++;
        }
      } else {
        const round = num(gid.slice(-3, -2));
        const key = `${round}-${gid.slice(-2, -1)}`;
        for (const [T, abbr, opp] of [[H, ha, aa], [A, aa, ha]] as const) {
          const sr = T.series.get(key) ?? { opp, w: 0, l: 0, round };
          if (winner === abbr) sr.w++;
          else sr.l++;
          T.series.set(key, sr);
        }
      }
    }
    const maxRound = Math.max(0, ...[...rec.values()].flatMap((r) => [...r.series.values()].map((x) => x.round)));
    const tsHere = new Map<string, number>();
    // Real clubs only (a season in progress counts once teams have half the most games played).
    const minG = Math.min(20, Math.max(1, ...[...rec.values()].map((r) => r.g)) * 0.5);
    for (const [id, r] of rec) {
      if (r.g < minG) continue;
      if (!teamIdx.has(id)) {
        teamIdx.set(id, teams.length);
        teams.push({ k: id, a: "", n: "", c: "", c2: "", conf: "", div: "" });
      }
      const series = [...r.series.values()];
      const wonFinal = series.some((x) => x.round === maxRound && x.w > x.l);
      const lostFinal = series.some((x) => x.round === maxRound && x.l > x.w);
      const po = wonFinal ? 4 : lostFinal ? 3 : series.some((x) => x.w > x.l && x.round >= 1) ? 2 : series.length ? 1 : 0;
      const abbr = [...idByAbbr].find(([, v]) => franchise(v) === id)?.[0] ?? id;
      tsHere.set(id, ts.length);
      ts.push({ t: teamIdx.get(id)!, s: season, n: nameByAbbr.get(abbr) ?? abbr, a: abbr, w: r.w, l: r.l, d: r.otl, g: r.g, pf: r.pf, pa: r.pa, po, coach: "" });
    }
    // Player rows (regular season only).
    type Acc = { pid: string; team: string; v: number[]; games: Set<string>; name: string; jersey: string; goalie: boolean };
    const acc = new Map<string, Acc>();
    const at = (pid: string, team: string, name: string, jersey: string, goalie: boolean) => {
      const k = `${pid}|${team}`;
      let a = acc.get(k);
      if (!a) {
        a = { pid, team, v: new Array(HOCKEY_COLS.length).fill(0), games: new Set(), name, jersey, goalie };
        acc.set(k, a);
      }
      return a;
    };
    const col = (c: string) => HOCKEY_COLS.indexOf(c);
    for (const r of skaters) {
      if (!regGames.has(r["game_id"] ?? "")) continue;
      const pid = r["player_id"] ?? "";
      if (!pid) continue;
      const a = at(pid, franchise(r["team_id"] ?? ""), clean(r["player_name"]), r["sweater_number"] ?? "", false);
      a.games.add(r["game_id"] ?? "");
      const add = (c: string, x: number) => (a.v[col(c)] += x);
      add("toi", clock(r["toi"]));
      add("g", num(r["goals"]));
      add("a", num(r["assists"]));
      add("pts", num(r["points"]));
      add("pm", num(r["plus_minus"]));
      add("pim", num(r["pim"]));
      add("hit", num(r["hits"]));
      add("ppg", num(r["power_play_goals"]));
      add("sog", num(r["shots_on_goal"]));
      add("blk", num(r["blocked_shots"]));
      add("gv", num(r["giveaways"]));
      add("tk", num(r["takeaways"]));
    }
    for (const r of goalies) {
      if (!regGames.has(r["game_id"] ?? "")) continue;
      const pid = r["player_id"] ?? "";
      const min = clock(r["toi"]);
      if (!pid || min <= 0) continue;
      const a = at(pid, franchise(r["team_id"] ?? ""), clean(r["player_name"]), r["sweater_number"] ?? "", true);
      a.goalie = true;
      a.games.add(r["game_id"] ?? "");
      const add = (c: string, x: number) => (a.v[col(c)] += x);
      add("gtoi", min);
      if ((r["starter"] ?? "").toLowerCase() === "true") add("gs", 1);
      add("sa", num(r["shots_against"]));
      add("sv", num(r["saves"]));
      add("ga", num(r["goals_against"]));
      if (r["decision"] === "W") add("gw", 1);
    }
    let kept = 0;
    for (const a of acc.values()) {
      const tsi = tsHere.get(a.team);
      if (tsi === undefined) continue;
      a.v[col("gp")] = a.games.size;
      if (!playerIdx.has(a.pid)) {
        playerIdx.set(a.pid, players.length);
        players.push({ id: a.pid, n: a.name, p: a.goalie ? "G" : "", j: a.jersey, h: "", ht: 0, wt: 0, col: "", dy: 0, dr: 0, dp: 0, by: 0, e: "" });
      }
      const pi = playerIdx.get(a.pid)!;
      outRows.push([pi, tsi, ...a.v.map((x) => round(x, 1))]);
      kept++;
    }
    log(`nhl ${season}: ${kept} rows, ${tsHere.size} teams`);
  }
  // Player identity from game rosters (full names, positions, numbers, headshots).
  for (const pl of players) {
    const x = info.get(pl.id);
    if (!x) continue;
    if (x.name) pl.n = x.name;
    const pos = mode(x.pos, "");
    pl.p = pl.p === "G" ? "G" : pos === "G" ? "G" : pos || "C";
    const j = mode(x.jersey, "");
    if (j) pl.j = j;
    pl.h = x.head;
  }
  for (const pl of players) if (!pl.p) pl.p = "C";
  // Some seasons' schedules carry only the city ("Carolina"): use the fullest name seen for that abbreviation.
  const fullName = new Map<string, string>();
  for (const t of ts) if ((fullName.get(t.a)?.length ?? 0) < t.n.length) fullName.set(t.a, t.n);
  for (const t of ts) if (!t.n.includes(" ") || t.n.length < (fullName.get(t.a)?.length ?? 0) - 6) t.n = fullName.get(t.a) ?? t.n;
  for (const [id, cur] of latest) if (fullName.has(cur.a) && !cur.n.includes(" ")) latest.set(id, { ...cur, n: fullName.get(cur.a)! });
  for (const r of outRows) {
    const pl = players[r[0]!]!;
    const t = ts[r[1]!]!;
    const k = `${t.s}|${pl.n}`;
    nameSeasonRows.set(k, [...(nameSeasonRows.get(k) ?? []), r[0]!]);
  }
  for (const t of teams) {
    const cur = latest.get(t.k);
    t.a = cur?.a ?? t.k;
    t.n = cur?.n ?? t.k;
    const [c, c2] = NHL_COLORS[t.a] ?? ["#555555", "#999999"];
    t.c = hex(c);
    t.c2 = hex(c2);
    const [conf, div] = NHL_DIV[t.a] ?? ["", ""];
    t.conf = conf;
    t.div = div;
  }
  const mvp: Record<string, number> = {};
  for (const [season, name] of Object.entries(NHL_HART)) {
    const hits = [...new Set(nameSeasonRows.get(`${season}|${name}`) ?? [])];
    if (hits.length === 1) mvp[season] = hits[0]!;
    else log(`  Hart ${season} ${name}: ${hits.length} matches`);
  }
  outSeasons.sort((a, b) => a - b);
  return {
    v: PACK_VERSION,
    sport: "nhl",
    built: new Date().toISOString().slice(0, 10),
    first: outSeasons[0] ?? 0,
    last: outSeasons[outSeasons.length - 1] ?? 0,
    credit: "NHL box scores, schedules and rosters: NHL data via the SportsDataverse (fastRhockey) data releases.",
    cols: HOCKEY_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    model: emptyModel(HOCKEY_FEATURES.length, [...HOCKEY_FEATURES]),
  };
}

// ---------------------------------------------------------------- baseball

const MLB_COLORS: Record<string, [string, string]> = {
  ANA: ["#BA0021", "#003263"], ARI: ["#A71930", "#E3D4AD"], ATL: ["#CE1141", "#13274F"], BAL: ["#DF4601", "#000000"], BOS: ["#BD3039", "#0C2340"],
  CHC: ["#0E3386", "#CC3433"], CHW: ["#27251F", "#C4CED4"], CIN: ["#C6011F", "#000000"], CLE: ["#00385D", "#E50022"], COL: ["#33006F", "#C4CED4"],
  DET: ["#0C2340", "#FA4616"], FLA: ["#00A3E0", "#EF3340"], HOU: ["#002D62", "#EB6E1F"], KCR: ["#004687", "#BD9B60"], LAD: ["#005A9C", "#EF3E42"],
  MIL: ["#12284B", "#FFC52F"], MIN: ["#002B5C", "#D31145"], NYM: ["#002D72", "#FF5910"], NYY: ["#003087", "#E4002C"], OAK: ["#003831", "#EFB21E"],
  PHI: ["#E81828", "#002D72"], PIT: ["#FDB827", "#27251F"], SDP: ["#2F241D", "#FFC425"], SEA: ["#0C2C56", "#005C5C"], SFG: ["#FD5A1E", "#27251F"],
  STL: ["#C41E3A", "#0C2340"], TBD: ["#092C5C", "#8FBCE6"], TEX: ["#003278", "#C0111F"], TOR: ["#134A8E", "#1D2D5C"], WSN: ["#AB0003", "#14225A"],
};

const BASEBALL_COLS = ["gp", "pa", "ab", "h", "d", "t", "hr", "r", "rbi", "sb", "cs", "bb", "ibb", "so", "hbp", "sf", "pg", "gs", "w", "l", "sv", "ipo", "ph", "per", "phr", "pbb", "pso", "phbp", "pr", "pos"];
const POS_BIT: Record<string, number> = { C: 1, "1B": 2, "2B": 4, "3B": 8, SS: 16, OF: 32, DH: 64, SP: 128, RP: 256 };

/** MVP / Cy Young / Rookie of the Year after the Lahman database ends (names as ESPN lists them). */
const MLB_AWARDS_RECENT: Record<number, Record<string, string[]>> = {
  2023: { mvp: ["Shohei Ohtani", "Ronald Acuna Jr."], cy: ["Gerrit Cole", "Blake Snell"], roy: ["Gunnar Henderson", "Corbin Carroll"] },
  2024: { mvp: ["Aaron Judge", "Shohei Ohtani"], cy: ["Tarik Skubal", "Chris Sale"], roy: ["Luis Gil", "Jackson Merrill"] },
  2025: { mvp: ["Aaron Judge", "Shohei Ohtani"], cy: ["Tarik Skubal", "Paul Skenes"], roy: ["Nick Kurtz", "Drake Baldwin"] },
};

async function buildMlb(): Promise<GamesPack> {
  const { Database } = await import("bun:sqlite");
  const db = new Database(join(rawDir!, "mlb", "lahman.sqlite"), { readonly: true });
  type AnyRow = Record<string, string | number | null>;
  const all = (sql: string) => db.query(sql).all() as AnyRow[];
  const n = (v: unknown) => (typeof v === "number" ? v : num(String(v ?? "")));
  const FIRST = 1901;
  const teamRows = all(`select * from Teams where yearID >= ${FIRST} and lgID in ('AL','NL') order by yearID`);
  const series = all(`select * from SeriesPost where yearID >= ${FIRST}`);
  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const ts: PackTeamSeason[] = [];
  const tsKey = new Map<string, number>();
  const latest = new Map<string, AnyRow>();
  for (const t of teamRows) {
    const f = String(t["franchID"]);
    if (!teamIdx.has(f)) {
      teamIdx.set(f, teams.length);
      teams.push({ k: f, a: "", n: "", c: "", c2: "", conf: "", div: "" });
    }
    latest.set(f, t);
    const year = n(t["yearID"]);
    const tid = String(t["teamID"]);
    const won = series.filter((x) => n(x["yearID"]) === year && x["teamIDwinner"] === tid).length;
    const played = series.filter((x) => n(x["yearID"]) === year && (x["teamIDwinner"] === tid || x["teamIDloser"] === tid)).length;
    const po = t["WSWin"] === "Y" ? 4 : t["LgWin"] === "Y" ? 3 : won > 0 ? 2 : played > 0 || t["DivWin"] === "Y" || t["WCWin"] === "Y" ? 1 : 0;
    tsKey.set(`${year}-${tid}`, ts.length);
    ts.push({ t: teamIdx.get(f)!, s: year, n: String(t["name"] ?? f), a: String(t["teamIDBR"] ?? tid), w: n(t["W"]), l: n(t["L"]), d: 0, g: n(t["W"]) + n(t["L"]), pf: n(t["R"]), pa: n(t["RA"]), po, coach: "" });
  }
  const DIV: Record<string, string> = { E: "East", C: "Central", W: "West" };
  for (const t of teams) {
    const cur = latest.get(t.k)!;
    t.a = String(cur["teamIDBR"] ?? t.k);
    t.n = String(cur["name"] ?? t.k);
    const [c, c2] = MLB_COLORS[t.k] ?? ["#555555", "#999999"];
    t.c = hex(c);
    t.c2 = hex(c2);
    t.conf = String(cur["lgID"] ?? "");
    t.div = DIV[String(cur["divID"] ?? "")] ?? "";
  }
  // Rows: batting + pitching per player-team-season (stints with the same team combined).
  type Acc = { pid: string; key: string; v: number[] };
  const acc = new Map<string, Acc>();
  const col = (c: string) => BASEBALL_COLS.indexOf(c);
  const get = (pid: string, year: number, team: string) => {
    const tsi = tsKey.get(`${year}-${team}`);
    if (tsi === undefined) return null;
    const k = `${pid}|${tsi}`;
    let a = acc.get(k);
    if (!a) {
      a = { pid, key: String(tsi), v: new Array(BASEBALL_COLS.length).fill(0) };
      acc.set(k, a);
    }
    return a;
  };
  for (const b of all(`select * from Batting where yearID >= ${FIRST}`)) {
    const a = get(String(b["playerID"]), n(b["yearID"]), String(b["teamID"]));
    if (!a) continue;
    const add = (c: string, x: number) => (a.v[col(c)] += x);
    const ab = n(b["AB"]);
    const pa = ab + n(b["BB"]) + n(b["HBP"]) + n(b["SH"]) + n(b["SF"]);
    add("gp", n(b["G"]));
    add("pa", pa);
    add("ab", ab);
    add("h", n(b["H"]));
    add("d", n(b["2B"]));
    add("t", n(b["3B"]));
    add("hr", n(b["HR"]));
    add("r", n(b["R"]));
    add("rbi", n(b["RBI"]));
    add("sb", n(b["SB"]));
    add("cs", n(b["CS"]));
    add("bb", n(b["BB"]));
    add("ibb", n(b["IBB"]));
    add("so", n(b["SO"]));
    add("hbp", n(b["HBP"]));
    add("sf", n(b["SF"]));
  }
  for (const p of all(`select * from Pitching where yearID >= ${FIRST}`)) {
    const a = get(String(p["playerID"]), n(p["yearID"]), String(p["teamID"]));
    if (!a) continue;
    const add = (c: string, x: number) => (a.v[col(c)] += x);
    add("pg", n(p["G"]));
    add("gs", n(p["GS"]));
    add("w", n(p["W"]));
    add("l", n(p["L"]));
    add("sv", n(p["SV"]));
    add("ipo", n(p["IPouts"]));
    add("ph", n(p["H"]));
    add("per", n(p["ER"]));
    add("phr", n(p["HR"]));
    add("pbb", n(p["BB"]));
    add("pso", n(p["SO"]));
    add("phbp", n(p["HBP"]));
    add("pr", n(p["R"]));
  }
  // Positions from appearances.
  const careerPos = new Map<string, Map<string, number>>();
  for (const x of all(`select * from Appearances where yearID >= ${FIRST}`)) {
    const pid = String(x["playerID"]);
    const a = get(pid, n(x["yearID"]), String(x["teamID"]));
    if (!a) continue;
    const gAll = Math.max(1, n(x["G_all"]));
    const games: Record<string, number> = { C: n(x["G_c"]), "1B": n(x["G_1b"]), "2B": n(x["G_2b"]), "3B": n(x["G_3b"]), SS: n(x["G_ss"]), OF: n(x["G_of"]), DH: n(x["G_dh"]) };
    let mask = 0;
    let best = "";
    let bestG = 0;
    for (const [pos, g] of Object.entries(games)) {
      if (g > bestG) {
        best = pos;
        bestG = g;
      }
      if (g >= Math.max(10, 0.2 * gAll)) mask |= POS_BIT[pos]!;
    }
    const gp = n(x["G_p"]);
    const gs = a.v[col("gs")]!;
    if (gs >= 10 || (gp >= 0.5 * gAll && gs >= 0.5 * gp)) mask |= POS_BIT["SP"]!;
    if (gp - gs >= 15 || (gp >= 0.5 * gAll && gs < 0.5 * gp)) mask |= POS_BIT["RP"]!;
    if (!mask && best && bestG > 0) mask |= POS_BIT[best]!;
    if (!mask && gp > 0) mask |= gs >= 0.5 * gp ? POS_BIT["SP"]! : POS_BIT["RP"]!;
    a.v[col("pos")] = a.v[col("pos")]! | mask;
    const cp = careerPos.get(pid) ?? new Map<string, number>();
    for (const [pos, g] of Object.entries(games)) bump(cp, pos, g);
    if (gp > 0) bump(cp, gs >= 0.5 * gp ? "SP" : "RP", gp);
    careerPos.set(pid, cp);
  }
  // People.
  const people = new Map(all("select * from People").map((p) => [String(p["playerID"]), p]));
  // Seasons after Lahman ends: ESPN game logs (see mlb-espn.ts).
  const espnName = new Map<string, string>();
  const espnOf = new Map<string, number>();
  const espnFirst = new Map<string, number>();
  const espnDir = join(rawDir!, "mlb", "espn");
  const lahmanLast = Math.max(...ts.map((t) => t.s));
  const espnYears = existsSync(espnDir) ? espnMlbYears(espnDir) : [];
  const newHonors: Array<[number, string, string]> = [];
  if (espnYears.some((y) => y > lahmanLast)) {
    // Link ESPN teams to franchises and ESPN players to Lahman ids on the overlap season
    // (same team, same season, same name), then by a name that only one recent Lahman player has.
    const overlap = espnYears.includes(lahmanLast) ? espnMlbSeason(espnDir, lahmanLast, BASEBALL_COLS, POS_BIT) : null;
    if (!overlap) throw new Error(`mlb: ESPN ${lahmanLast} files are needed to link players`);
    const franchOfEspn = new Map<number, string>();
    const lastTeams = teamRows.filter((t) => n(t["yearID"]) === lahmanLast);
    for (const et of overlap.teams) {
      const hit = lastTeams.find((t) => nameKey(String(t["name"])) === nameKey(et.name)) ?? lastTeams.find((t) => nameKey(String(t["name"])).startsWith(nameKey(et.name)) || nameKey(String(t["name"])).endsWith(nameKey(et.name)));
      if (!hit) throw new Error(`mlb: no franchise for ESPN team ${et.name}`);
      franchOfEspn.set(et.teamId, String(hit["franchID"]));
    }
    const lahmanAt = new Map<string, string[]>();
    const recentByName = new Map<string, Set<string>>();
    for (const a of acc.values()) {
      const t = ts[Number(a.key)]!;
      const p = people.get(a.pid);
      const k = nameKey(`${p?.["nameFirst"] ?? ""} ${p?.["nameLast"] ?? ""}`);
      if (t.s === lahmanLast) {
        const key = `${teams[t.t]!.k}|${k}`;
        lahmanAt.set(key, [...(lahmanAt.get(key) ?? []), a.pid]);
      }
      if (t.s >= lahmanLast - 6) recentByName.set(k, (recentByName.get(k) ?? new Set()).add(a.pid));
    }
    const linked = new Map<number, string>();
    for (const r of overlap.rows) {
      const ids = lahmanAt.get(`${franchOfEspn.get(r.teamId)}|${nameKey(r.name)}`);
      if (ids?.length === 1) linked.set(r.espnId, ids[0]!);
    }
    const taken = new Set(linked.values());
    const pidOf = (espnId: number, name: string) => {
      let pid = linked.get(espnId);
      if (!pid) {
        const cands = [...(recentByName.get(nameKey(name)) ?? [])].filter((x) => !taken.has(x));
        pid = cands.length === 1 ? cands[0]! : `e${espnId}`;
        linked.set(espnId, pid);
        taken.add(pid);
      }
      espnOf.set(pid, espnId);
      if (!people.has(pid)) espnName.set(pid, clean(name));
      return pid;
    };
    for (const r of overlap.rows) pidOf(r.espnId, r.name);
    for (const year of espnYears.filter((y) => y > lahmanLast)) {
      const season = espnMlbSeason(espnDir, year, BASEBALL_COLS, POS_BIT)!;
      const tsOfTeam = new Map<number, number>();
      for (const et of season.teams) {
        const f = franchOfEspn.get(et.teamId);
        if (!f) throw new Error(`mlb ${year}: unknown ESPN team ${et.name}`);
        const ti = teamIdx.get(f)!;
        tsOfTeam.set(et.teamId, ts.length);
        ts.push({ t: ti, s: year, n: et.name, a: teams[ti]!.a || String(latest.get(f)?.["teamIDBR"] ?? f), w: et.w, l: et.l, d: 0, g: et.w + et.l, pf: et.pf, pa: et.pa, po: et.po, coach: "" });
        teams[ti]!.n = et.name;
      }
      for (const r of season.rows) {
        const tsi = tsOfTeam.get(r.teamId);
        if (tsi === undefined) continue;
        const pid = pidOf(r.espnId, r.name);
        if (!espnFirst.has(pid)) espnFirst.set(pid, year);
        const k = `${pid}|${tsi}`;
        acc.set(k, { pid, key: String(tsi), v: r.v });
        const cp = careerPos.get(pid) ?? new Map<string, number>();
        const gp = r.v[col("gp")]!;
        for (const [pos, bit] of Object.entries(POS_BIT)) if (r.v[col("pos")]! & bit) bump(cp, pos, gp);
        careerPos.set(pid, cp);
      }
      for (const [award, names] of Object.entries(MLB_AWARDS_RECENT[year] ?? {})) for (const nm of names) newHonors.push([year, award, nameKey(nm)]);
    }
    log(`mlb: ESPN seasons ${espnYears.filter((y) => y > lahmanLast).join(", ")}; ${[...linked.values()].filter((x) => !x.startsWith("e")).length} players linked to Lahman`);
  }
  const schools = new Map(all("select * from Schools").map((s) => [String(s["schoolID"]), String(s["name_full"] ?? "")]));
  const college = new Map<string, string>();
  for (const c of all("select * from CollegePlaying order by yearID")) college.set(String(c["playerID"]), schools.get(String(c["schoolID"])) ?? "");
  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  for (const a of acc.values()) {
    const v = a.v;
    if (v[col("pa")]! < 10 && v[col("ipo")]! < 15) continue;
    if (!v[col("gp")]) v[col("gp")] = v[col("pg")]!;
    if (!playerIdx.has(a.pid)) {
      const p = people.get(a.pid);
      playerIdx.set(a.pid, players.length);
      players.push({
        id: a.pid,
        n: p ? clean(`${p["nameFirst"] ?? ""} ${p["nameLast"] ?? ""}`) || a.pid : (espnName.get(a.pid) ?? a.pid),
        p: mode(careerPos.get(a.pid) ?? new Map(), ""),
        j: "",
        h: "",
        ht: n(p?.["height"]),
        wt: n(p?.["weight"]),
        col: college.get(a.pid) ?? "",
        dy: p ? n(String(p["debut"] ?? "").slice(0, 4)) : (espnFirst.get(a.pid) ?? 0),
        dr: 0,
        dp: 0,
        by: n(p?.["birthYear"]),
        e: espnOf.has(a.pid) ? String(espnOf.get(a.pid)) : "",
      });
    }
    outRows.push([playerIdx.get(a.pid)!, Number(a.key), ...v.map((x) => round(x, 1))]);
  }
  // Honors.
  const honors: Record<string, number[]> = {};
  const honor = (key: string, pid: string) => {
    const i = playerIdx.get(pid);
    if (i === undefined) return;
    (honors[key] ??= []).includes(i) || honors[key]!.push(i);
  };
  const mvp: Record<string, number[]> = {};
  for (const x of all(`select * from AwardsPlayers where yearID >= ${FIRST}`)) {
    const pid = String(x["playerID"]);
    const award = String(x["awardID"]);
    if (award === "Most Valuable Player") {
      const i = playerIdx.get(pid);
      if (i !== undefined) (mvp[String(x["yearID"])] ??= []).push(i);
    } else if (award === "Cy Young Award") honor("cy", pid);
    else if (award === "Rookie of the Year") honor("roy", pid);
    else if (award === "Gold Glove") honor("gg", pid);
    else if (award === "Silver Slugger" || award === "SIlver Slugger") honor("ss", pid);
  }
  for (const x of all(`select playerID from AllstarFull where yearID >= ${FIRST}`)) honor("allstar", String(x["playerID"]));
  // Awards after Lahman ends: matched to a player who played that season.
  if (newHonors.length) {
    const playedIn = new Map<string, number[]>();
    for (const r of outRows) {
      const y = ts[r[1]!]!.s;
      const k = `${y}|${nameKey(players[r[0]!]!.n)}`;
      playedIn.set(k, [...new Set([...(playedIn.get(k) ?? []), r[0]!])]);
    }
    for (const [year, award, key] of newHonors) {
      const ids = playedIn.get(`${year}|${key}`);
      if (ids?.length !== 1) {
        log(`mlb: award ${award} ${year} ${key} not matched`);
        continue;
      }
      const i = ids[0]!;
      if (award === "mvp") (mvp[String(year)] ??= []).push(i);
      else (honors[award] ??= []).includes(i) || honors[award]!.push(i);
    }
  }
  for (const x of all(`select playerID from HallOfFame where inducted = 'Y' and category = 'Player'`)) honor("hof", String(x["playerID"]));
  db.close();
  log(`mlb: ${players.length} players, ${outRows.length} rows, ${ts.length} team-seasons, ${Object.keys(mvp).length} MVP seasons`);
  return {
    v: PACK_VERSION,
    sport: "mlb",
    built: new Date().toISOString().slice(0, 10),
    first: FIRST,
    last: Math.max(...ts.map((t) => t.s)),
    credit: `Lahman Baseball Database 1871-${lahmanLast}, © Sean Lahman, CC BY-SA 3.0 (adapted: games pack under the same license)${espnYears.some((y) => y > lahmanLast) ? `; ${lahmanLast + 1}-${Math.max(...ts.map((t) => t.s))} from ESPN box scores via sportsleader-data` : ""}.`,
    face: "https://a.espncdn.com/i/headshots/mlb/players/full/{e}.png",
    cols: BASEBALL_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    honors,
    model: emptyModel(BASEBALL_FEATURES.length, [...BASEBALL_FEATURES]),
  };
}

// ---------------------------------------------------------------- college football

/** Heisman winners. */
const HEISMAN: Record<number, string> = {
  2004: "Matt Leinart", 2005: "Reggie Bush", 2006: "Troy Smith", 2007: "Tim Tebow", 2008: "Sam Bradford", 2009: "Mark Ingram II",
  2010: "Cam Newton", 2011: "Robert Griffin III", 2012: "Johnny Manziel", 2013: "Jameis Winston", 2014: "Marcus Mariota", 2015: "Derrick Henry",
  2016: "Lamar Jackson", 2017: "Baker Mayfield", 2018: "Kyler Murray", 2019: "Joe Burrow", 2020: "DeVonta Smith", 2021: "Bryce Young",
  2022: "Caleb Williams", 2023: "Jayden Daniels", 2024: "Travis Hunter",
};

/** ESPN college football position ids → position. */
const CFB_POS: Record<string, string> = { "8": "QB", "9": "RB", "10": "RB", "1": "WR", "7": "TE" };

const CFB_COLS = [...NFL_COLS, "qbr", "lr", "lw", "dunit"];

function buildCfb(): GamesPack {
  const dir = join(rawDir!, "ncaaf");
  const seasons: number[] = [];
  // The newest season may still be in progress; markLive() flags it.
  for (let y = 2004; y <= 2030; y++) if (existsSync(join(dir, `box_${y}.csv`)) && existsSync(join(dir, `sched_${y}.csv`))) seasons.push(y);
  // School colors: ESPN uses the same team ids in football and basketball.
  const colors = new Map<string, [string, string]>();
  for (const y of [2026, 2025, 2020, 2015, 2010]) {
    const f = join(rawDir!, "ncaam", `box_${y}.slim.csv`);
    if (!existsSync(f)) continue;
    for (const r of parseCsv(readFileSync(f, "utf8"))) {
      const id = r["team_id"] ?? "";
      if (id && !colors.has(id) && r["team_color"]) colors.set(id, [r["team_color"] ?? "", r["team_alternate_color"] ?? ""]);
    }
  }
  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const latest = new Map<string, { s: number; a: string; n: string }>();
  const ts: PackTeamSeason[] = [];
  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  const nameSeasonRows = new Map<string, number[]>();
  const col = (c: string) => CFB_COLS.indexOf(c);
  for (const season of seasons) {
    const sched = parseCsv(readFileSync(join(dir, `sched_${season}.csv`), "utf8")).filter((g) => g["status"] === "STATUS_FINAL" && g["home_score"] !== "" && g["away_score"] !== "");
    const count = new Map<string, number>();
    for (const g of sched) {
      bump(count, g["home_id"] ?? "");
      bump(count, g["away_id"] ?? "");
    }
    const maxG = Math.max(...count.values());
    // FBS teams: everyone with most of a schedule (FCS sides only show up for a game or two; 2020's COVID schedules ran short).
    const real = new Set([...count].filter(([, c]) => c >= Math.max(4, maxG * 0.45)).map(([t]) => t));
    // Ratings: margin (SRS) plus offense/defense split, from every game.
    const games = sched.map((g) => ({ h: g["home_id"] ?? "", a: g["away_id"] ?? "", hs: num(g["home_score"]), as: num(g["away_score"]), neutral: g["neutral_site"] === "true", post: num(g["season_type"]) >= 3, date: g["game_date"] ?? "" }));
    const margins = srs(games.flatMap((g) => [
      { team: g.h, opp: g.a, margin: g.hs - g.as, home: g.neutral ? 0 : 1 },
      { team: g.a, opp: g.h, margin: g.as - g.hs, home: g.neutral ? 0 : -1 },
    ]));
    const off = new Map<string, number>();
    const def = new Map<string, number>();
    const mu = games.reduce((s2, g) => s2 + g.hs + g.as, 0) / Math.max(1, 2 * games.length);
    for (let it = 0; it < 50; it++) {
      const so = new Map<string, number[]>();
      const sd = new Map<string, number[]>();
      for (const g of games) {
        for (const [t, o, pts] of [[g.h, g.a, g.hs], [g.a, g.h, g.as]] as const) {
          // Points t scored = mu + off_t − def_o.
          (so.get(t) ?? so.set(t, []).get(t)!).push(Math.min(pts, 63) - mu + (def.get(o) ?? 0));
          (sd.get(o) ?? sd.set(o, []).get(o)!).push(mu + (off.get(t) ?? 0) - Math.min(pts, 63));
        }
      }
      for (const [t, l] of so) off.set(t, l.reduce((a, b) => a + b, 0) / l.length);
      for (const [t, l] of sd) def.set(t, l.reduce((a, b) => a + b, 0) / l.length);
    }
    // Title game: the last postseason game between two real teams (all-star games come after it).
    const post = games.filter((g) => g.post && real.has(g.h) && real.has(g.a)).sort((a, b) => a.date.localeCompare(b.date));
    const last = post[post.length - 1];
    const champ = last ? (last.hs > last.as ? last.h : last.a) : "";
    const finalist = last ? (last.hs > last.as ? last.a : last.h) : "";
    const tsHere = new Map<string, number>();
    const nameOf = new Map<string, { a: string; n: string }>();
    for (const g of sched) {
      nameOf.set(g["home_id"] ?? "", { a: g["home_abbreviation"] ?? "", n: g["home_team"] ?? "" });
      nameOf.set(g["away_id"] ?? "", { a: g["away_abbreviation"] ?? "", n: g["away_team"] ?? "" });
    }
    for (const team of real) {
      let w = 0;
      let l = 0;
      let gp = 0;
      let pf = 0;
      let pa = 0;
      let postW = 0;
      let postG = 0;
      for (const g of games) {
        if (g.h !== team && g.a !== team) continue;
        const us = g.h === team ? g.hs : g.as;
        const them = g.h === team ? g.as : g.hs;
        if (g.post) {
          postG++;
          if (us > them) postW++;
          continue;
        }
        gp++;
        pf += us;
        pa += them;
        if (us > them) w++;
        else l++;
      }
      if (!teamIdx.has(team)) {
        teamIdx.set(team, teams.length);
        teams.push({ k: team, a: "", n: "", c: "", c2: "", conf: "", div: "" });
      }
      const nm = nameOf.get(team) ?? { a: team, n: team };
      const cur = latest.get(team);
      if (!cur || cur.s <= season) latest.set(team, { s: season, ...nm });
      const po = team === champ ? 4 : team === finalist ? 3 : postW > 0 ? 2 : postG > 0 ? 1 : 0;
      tsHere.set(team, ts.length);
      ts.push({ t: teamIdx.get(team)!, s: season, n: nm.n, a: nm.a, w, l, d: 0, g: gp, pf, pa, po, coach: "", r: round(margins.get(team) ?? 0, 2) });
    }
    // Roster facts for this season.
    const roster = new Map<string, Record<string, string>>();
    const rf = join(dir, `roster_${season}.csv`);
    if (existsSync(rf)) for (const r of parseCsv(readFileSync(rf, "utf8"))) roster.set(r["athlete_id"] ?? "", r);
    // Player-game box rows → player-team-season totals (regular season).
    const regular = new Set(sched.filter((g) => num(g["season_type"]) === 2).map((g) => g["game_id"] ?? ""));
    type Acc = { pid: string; team: string; v: number[]; games: Set<string>; name: string; qbrAtt: number };
    const acc = new Map<string, Acc>();
    const box = parseCsv(readFileSync(join(dir, `box_${season}.csv`), "utf8"));
    for (const r of box) {
      const gid = r["game_id"] ?? "";
      if (!regular.has(gid)) continue;
      const team = r["team_id"] ?? "";
      if (!tsHere.has(team)) continue;
      const pid = r["athlete_id"] ?? "";
      if (!pid) continue;
      const k = `${pid}|${team}`;
      let a = acc.get(k);
      if (!a) {
        a = { pid, team, v: new Array(CFB_COLS.length).fill(0), games: new Set(), name: clean(r["athlete_name"]), qbrAtt: 0 };
        acc.set(k, a);
      }
      a.games.add(gid);
      const add = (c: string, x: number) => (a!.v[col(c)] += x);
      const cat = r["category"];
      if (cat === "passing") {
        const [cmp, att] = (r["completions/passingAttempts"] ?? "0/0").split("/").map((x) => num(x));
        add("cmp", cmp ?? 0);
        add("att", att ?? 0);
        add("pyd", num(r["passingYards"]));
        add("ptd", num(r["passingTouchdowns"]));
        add("int", num(r["interceptions"]));
        if (r["adjQBR"] !== "" && r["adjQBR"] !== undefined) {
          add("qbr", num(r["adjQBR"]) * (att ?? 0));
          a.qbrAtt += att ?? 0;
        }
      } else if (cat === "rushing") {
        add("car", num(r["rushingAttempts"]));
        add("ryd", num(r["rushingYards"]));
        add("rtd", num(r["rushingTouchdowns"]));
        a.v[col("lr")] = Math.max(a.v[col("lr")]!, num(r["longRushing"]));
        if (num(r["longRushing"]) >= 10) add("r10", 1);
      } else if (cat === "receiving") {
        add("rec", num(r["receptions"]));
        add("wyd", num(r["receivingYards"]));
        add("wtd", num(r["receivingTouchdowns"]));
        a.v[col("lw")] = Math.max(a.v[col("lw")]!, num(r["longReception"]));
        if (num(r["longReception"]) >= 20) add("w20", 1);
      } else if (cat === "interceptions") add("dint", num(r["interceptions"]));
    }
    // League baselines for the EPA stand-ins (per attempt / carry / catch).
    let pv = 0;
    let patt = 0;
    let rv = 0;
    let rcar = 0;
    let wv = 0;
    let wrec = 0;
    for (const a of acc.values()) {
      pv += 0.067 * a.v[col("pyd")]! + 3.5 * a.v[col("ptd")]! - 3.5 * a.v[col("int")]!;
      patt += a.v[col("att")]!;
      rv += 0.067 * a.v[col("ryd")]! + 3.5 * a.v[col("rtd")]!;
      rcar += a.v[col("car")]!;
      wv += 0.067 * a.v[col("wyd")]! + 3.5 * a.v[col("wtd")]!;
      wrec += a.v[col("rec")]!;
    }
    const bp = patt ? pv / patt : 0;
    const br = rcar ? rv / rcar : 0;
    const bw = wrec ? wv / wrec : 0;
    let kept = 0;
    for (const a of acc.values()) {
      const tsi = tsHere.get(a.team)!;
      const ro = roster.get(a.pid);
      let pos = CFB_POS[ro?.["position_href"] ?? ""] ?? "";
      const v = a.v;
      if (!pos) {
        if (v[col("att")]! >= 40) pos = "QB";
        else if (v[col("car")]! >= 25 && v[col("car")]! > v[col("rec")]!) pos = "RB";
        else if (v[col("rec")]! >= 8) pos = "WR";
      }
      if (!pos) continue;
      if (v[col("att")]! + v[col("car")]! + v[col("rec")]! < 3) continue;
      v[col("gp")] = a.games.size;
      // EPA stand-ins: value of the plays above an average play of that kind (scaled like NFL EPA).
      v[col("pepa")] = 0.067 * v[col("pyd")]! + 3.5 * v[col("ptd")]! - 3.5 * v[col("int")]! - (bp - 0.05) * v[col("att")]!;
      v[col("repa")] = 0.067 * v[col("ryd")]! + 3.5 * v[col("rtd")]! - (br + 0.05) * v[col("car")]!;
      v[col("wepa")] = 0.067 * v[col("wyd")]! + 3.5 * v[col("wtd")]! - (bw - 0.2) * v[col("rec")]!;
      v[col("qbr")] = a.qbrAtt > 0 ? v[col("qbr")]! / a.qbrAtt : 0;
      v[col("ppr")] = 0.04 * v[col("pyd")]! + 4 * v[col("ptd")]! - 2 * v[col("int")]! + 0.1 * (v[col("ryd")]! + v[col("wyd")]!) + 6 * (v[col("rtd")]! + v[col("wtd")]!) + v[col("rec")]!;
      if (!playerIdx.has(a.pid)) {
        playerIdx.set(a.pid, players.length);
        players.push({ id: a.pid, n: a.name, p: pos, j: "", h: "", ht: 0, wt: 0, col: "", dy: 0, dr: 0, dp: 0, by: 0, e: a.pid });
      }
      const pi = playerIdx.get(a.pid)!;
      const pl = players[pi]!;
      if (ro) {
        pl.n = clean(ro["athlete_display_name"]) || pl.n;
        if (CFB_POS[ro["position_href"] ?? ""]) pl.p = pos;
        if (ro["jersey"]) pl.j = String(num(ro["jersey"]));
        if (ro["height"]) pl.ht = num(ro["height"]);
        if (ro["weight"]) pl.wt = num(ro["weight"]);
        if (ro["headshot_href"]) pl.h = ro["headshot_href"];
        if (ro["birth_place_state"]) pl.col = ro["birth_place_state"];
        if (ro["draft_year"]) {
          pl.dy = num(ro["draft_year"]);
          pl.dr = num(ro["draft_round"]);
          pl.dp = num(ro["draft_selection"]);
        }
      }
      outRows.push([pi, tsi, ...v.map((x) => round(x, 2))]);
      const k = `${season}|${pl.n}`;
      nameSeasonRows.set(k, [...(nameSeasonRows.get(k) ?? []), pi]);
      kept++;
    }
    // Each school's defense as one draftable unit.
    for (const [team, tsi] of tsHere) {
      const id = `def-${team}`;
      if (!playerIdx.has(id)) {
        playerIdx.set(id, players.length);
        players.push({ id, n: "", p: "DEF", j: "", h: "", ht: 0, wt: 0, col: "", dy: 0, dr: 0, dp: 0, by: 0, e: "" });
      }
      const t = ts[tsi]!;
      const v = new Array(CFB_COLS.length).fill(0);
      v[col("gp")] = t.g;
      v[col("dunit")] = round((def.get(team) ?? 0) * t.g, 2);
      outRows.push([playerIdx.get(id)!, tsi, ...v]);
    }
    log(`ncaaf ${season}: ${kept} rows, ${tsHere.size} teams, champion ${nameOf.get(champ)?.n ?? "?"}`);
  }
  for (const t of teams) {
    const cur = latest.get(t.k);
    t.a = cur?.a ?? t.k;
    t.n = cur?.n ?? t.k;
    const [c, c2] = colors.get(t.k) ?? ["555555", "999999"];
    t.c = hex(c);
    t.c2 = hex(c2);
  }
  for (const pl of players) if (pl.p === "DEF") pl.n = `${teams[teamIdx.get(pl.id.slice(4))!]?.n ?? "Team"} Defense`;
  const mvp: Record<string, number> = {};
  for (const [season, name] of Object.entries(HEISMAN)) {
    const hits = [...new Set(nameSeasonRows.get(`${season}|${name}`) ?? [])];
    if (hits.length === 1) mvp[season] = hits[0]!;
    else log(`  Heisman ${season} ${name}: ${hits.length} matches`);
  }
  return {
    v: PACK_VERSION,
    sport: "ncaaf",
    built: new Date().toISOString().slice(0, 10),
    first: seasons[0] ?? 0,
    last: seasons[seasons.length - 1] ?? 0,
    credit: "College football box scores, schedules and rosters: ESPN via the SportsDataverse (cfbfastR) data releases.",
    face: "https://a.espncdn.com/i/headshots/college-football/players/full/{e}.png",
    cols: CFB_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    model: emptyModel(NFL_FEATURES.length, [...NFL_FEATURES]),
  };
}

// ---------------------------------------------------------------- main

const sports = (only.length ? only : ["nba", "nfl", "wnba", "mlb", "nhl", "ncaaf", "ncaam", "ncaaw"]) as GameSport[];
for (const sport of sports) {
  if (!existsSync(join(rawDir, sport))) {
    log(`skip ${sport}: no raw data`);
    continue;
  }
  const t0 = Date.now();
  const pack = sport === "nfl" ? buildNfl() : sport === "ncaaf" ? buildCfb() : sport === "nhl" ? buildNhl() : sport === "mlb" ? await buildMlb() : buildHoops(sport);
  markLive(pack);
  fitModel(pack);
  calibrate(pack, TARGETS[sport], Number(process.env["CAL_RUNS"] ?? 3000));
  const file = join(outDir, `${sport}.v${PACK_VERSION}.json`);
  writeFileSync(file, JSON.stringify(compactPack(pack)));
  log(`${sport}: wrote ${file} (${pack.players.length} players, ${pack.rows.length} rows, ${pack.ts.length} team-seasons) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
