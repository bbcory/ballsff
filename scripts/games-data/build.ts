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
import { indexPack, rowStat, PACK_VERSION, type GamesPack, type PackPlayer, type PackTeam, type PackTeamSeason, type StrengthModel } from "../../src/lib/games/pack";
import { HOOPS_FEATURES, NFL_FEATURES, actualMargin, hoopsNorms, nflCore, nflGroup, nflNorms, phi, rawMargin, teamFeatures } from "../../src/lib/games/strength";
import { hoopsMaskFromCode } from "../../src/lib/games/ratings";
import { botRun, finishRun, runPool } from "../../src/lib/games/perfect";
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

/** Solve (XᵀX + λI) w = Xᵀy by Gaussian elimination (first column is the intercept, not penalised). */
function ridge(X: number[][], y: number[], lambda: number): number[] {
  const d = (X[0] ?? []).length;
  const A = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const b = new Array<number>(d).fill(0);
  X.forEach((row, i) => {
    for (let a = 0; a < d; a++) {
      b[a]! += row[a]! * y[i]!;
      for (let c = 0; c < d; c++) A[a]![c]! += row[a]! * row[c]!;
    }
  });
  for (let a = 1; a < d; a++) A[a]![a]! += lambda;
  // Gaussian elimination with partial pivoting.
  for (let c = 0; c < d; c++) {
    let p = c;
    for (let r = c + 1; r < d; r++) if (Math.abs(A[r]![c]!) > Math.abs(A[p]![c]!)) p = r;
    [A[c], A[p]] = [A[p]!, A[c]!];
    [b[c], b[p]] = [b[p]!, b[c]!];
    for (let r = c + 1; r < d; r++) {
      const f = A[r]![c]! / A[c]![c]!;
      for (let k = c; k < d; k++) A[r]![k]! -= f * A[c]![k]!;
      b[r]! -= f * b[c]!;
    }
  }
  const w = new Array<number>(d).fill(0);
  for (let r = d - 1; r >= 0; r--) {
    let s = b[r]!;
    for (let k = r + 1; k < d; k++) s -= A[r]![k]! * w[k]!;
    w[r] = s / A[r]![r]!;
  }
  return w;
}

function quantile(values: number[], q: number) {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return 0;
  const pos = (s.length - 1) * q;
  const i = Math.floor(pos);
  return s[i]! + ((s[Math.min(s.length - 1, i + 1)] ?? s[i]!) - s[i]!) * (pos - i);
}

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
  2024: "Nikola Jokic", 2025: "Shai Gilgeous-Alexander",
};

const WNBA_MVP: Record<number, string> = {
  2003: "Lauren Jackson", 2004: "Lisa Leslie", 2005: "Sheryl Swoopes", 2006: "Lisa Leslie", 2007: "Lauren Jackson", 2008: "Candace Parker",
  2009: "Diana Taurasi", 2010: "Lauren Jackson", 2011: "Tamika Catchings", 2012: "Candace Parker", 2013: "Maya Moore", 2014: "Maya Moore",
  2015: "Elena Delle Donne", 2016: "Nneka Ogwumike", 2017: "Sylvia Fowles", 2018: "Breanna Stewart", 2019: "Elena Delle Donne",
  2020: "A'ja Wilson", 2021: "Jonquel Jones", 2022: "A'ja Wilson", 2023: "Breanna Stewart", 2024: "A'ja Wilson", 2025: "A'ja Wilson",
};

const minutesOf = (v: string | undefined) => {
  if (!v) return 0;
  if (v.includes(":")) {
    const [m, s] = v.split(":");
    return num(m) + num(s) / 60;
  }
  return num(v);
};

const HOOPS_COLS = ["gp", "gs", "min", "pts", "orb", "drb", "ast", "stl", "blk", "tov", "pf", "fgm", "fga", "tpm", "tpa", "ftm", "fta", "pos", "pm", "pmMin"];

function buildHoops(sport: "nba" | "wnba"): GamesPack {
  const dir = join(rawDir!, sport);
  const seasons: number[] = [];
  for (let y = 1990; y <= 2030; y++) if (existsSync(join(dir, `box_${y}.csv`))) seasons.push(y);
  const teams: PackTeam[] = [];
  const teamIdx = new Map<string, number>();
  const ts: PackTeamSeason[] = [];
  const players: PackPlayer[] = [];
  const playerIdx = new Map<string, number>();
  const outRows: number[][] = [];
  const latestTeam = new Map<string, { s: number; a: string; n: string; c: string; c2: string }>();
  const nameSeasonRows = new Map<string, number[]>();

  for (const season of seasons) {
    const data = parseCsv(readFileSync(join(dir, `box_${season}.csv`), "utf8"));
    // Team games (regular season and playoffs).
    const games = new Map<string, { team: string; opp: string; type: number; date: string; us: number; them: number; win: boolean }>();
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
    const lastGame = allPost[allPost.length - 1];
    const champ = lastGame ? (lastGame.win ? lastGame.team : lastGame.opp) : "";
    const finalist = lastGame ? (lastGame.win ? lastGame.opp : lastGame.team) : "";
    const tsIndexHere = new Map<string, number>();
    const realGames = Math.max(...[...byTeam.values()].map((t) => t.g));
    for (const [team, t] of byTeam) {
      // All-Star and exhibition sides play a game or two; real teams play a season.
      if (t.g < realGames * 0.4) continue;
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
      ts.push({ t: teamIdx.get(team)!, s: season, n: sample?.["team_display_name"] ?? "", a: sample?.["team_abbreviation"] ?? "", w: t.w, l: t.l, d: 0, g: t.g, pf: t.pf, pa: t.pa, po, coach: "" });
    }
    // Rows.
    for (const a of acc.values()) {
      const tsi = tsIndexHere.get(a.team);
      if (tsi === undefined) continue;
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
    } else t.conf = WNBA_CONF[t.a] ?? "";
  }
  const mvp: Record<string, number> = {};
  for (const [season, name] of Object.entries(sport === "nba" ? NBA_MVP : WNBA_MVP)) {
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
    credit: "Box scores: ESPN via the SportsDataverse (hoopR / wehoop) data releases.",
    cols: HOOPS_COLS,
    teams,
    ts,
    players,
    rows: outRows,
    mvp,
    model: emptyModel(HOOPS_FEATURES.length, [...HOOPS_FEATURES]),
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

// ---------------------------------------------------------------- model

function emptyModel(dims: number, features: string[]): StrengthModel {
  return {
    features,
    b0: 0,
    w: new Array(dims).fill(0),
    tau: new Array(dims).fill(0),
    soft: 0.3,
    boost: 1,
    heldOutMaeWins: 0,
    heldOutMaeMargin: 0,
    replacement: {},
    coaches: {},
    calibration: { botPerfect: 0, target: 0, runs: 0 },
  };
}

/** Expected wins of a margin against a pool of opponent margins (same mapping the game uses). */
function expectedWins(margin: number, opp: number[], sigma: number, games: number) {
  let p = 0;
  for (const o of opp) p += phi((margin - o) / sigma);
  return (p / opp.length) * games;
}

/**
 * Basketball player impact: box-score profile → on/off plus-minus per 48
 * (seasons where the feed has plus-minus). Credit then follows what a player
 * does to the scoreboard, not just to the box score (rebounds alone don't win).
 * Returns null when there isn't enough plus-minus data.
 */
function hoopsImpactFit(index: ReturnType<typeof indexPack>, keep: (season: number) => boolean): number[] | null {
  const n = hoopsNorms(index);
  const rowsX: number[][] = [];
  const rowsY: number[] = [];
  const weights: number[] = [];
  const period = index.pack.sport === "wnba" ? 40 : 48;
  for (const r of index.rows) {
    const t = index.pack.ts[r.ts]!;
    if (!keep(t.s)) continue;
    const min = rowStat(r, "min");
    const pmMin = rowStat(r, "pmMin");
    if (min < 250 || pmMin < 0.9 * min) continue;
    const teamMin = t.g * period;
    const offMin = teamMin - pmMin;
    if (offMin < 200) continue;
    const pm = rowStat(r, "pm");
    const on = (pm / pmMin) * period;
    const off = ((t.pf - t.pa - pm) / offMin) * period;
    const wgt = (pmMin * offMin) / teamMin;
    rowsX.push(n.z[r.i]!);
    rowsY.push(on - off);
    weights.push(wgt);
  }
  if (rowsX.length < 800) return null;
  // Weighted ridge: scale rows by sqrt(weight).
  const sw = weights.map((w) => Math.sqrt(w / 1000));
  const c = ridge(rowsX.map((x, i) => [sw[i]!, ...x.map((v) => v * sw[i]!)]), rowsY.map((y, i) => y * sw[i]!), 30);
  log(`  impact fit on ${rowsX.length} player-seasons: ${HOOPS_FEATURES.map((f, k) => `${f}=${c[k + 1]!.toFixed(2)}`).join(" ")}`);
  return c.slice(1);
}

function fitModel(pack: GamesPack) {
  const sport = pack.sport;
  const cfg = SPORT_GAMES[sport];
  let index = indexPack(pack);
  // 1. Replacement levels (don't depend on weights).
  if (sport === "nfl") {
    const n = nflNorms(index);
    const slotVals: Record<string, number[][]> = {};
    for (let t = 0; t < pack.ts.length; t++) {
      const core = nflCore(index, t);
      for (const [slot, ri] of Object.entries(core)) {
        if (ri < 0) continue;
        const r = n.rate[ri]!;
        const f = new Array(NFL_FEATURES.length).fill(0);
        if (slot === "QB") {
          f[0] = r[0];
          f[1] = r[1];
        } else if (slot === "RB") f[2] = r[1]! + r[2]!;
        else if (slot === "WR1" || slot === "WR2") f[3] = r[1]! + r[2]!;
        else if (slot === "TE" || slot === "FLEX") f[4] = r[1]! + r[2]!;
        else if (slot === "EDGE") f[5] = r[3];
        else if (slot === "DB") f[5] = r[4];
        (slotVals[slot] ??= []).push(f);
      }
    }
    const repl: Record<string, number[]> = {};
    for (const [slot, list] of Object.entries(slotVals)) repl[slot] = new Array(NFL_FEATURES.length).fill(0).map((_, k) => round(quantile(list.map((f) => f[k]!), 0.12), 4));
    pack.model.replacement = repl;
  } else {
    const n = hoopsNorms(index);
    const bench: number[][] = [];
    for (let t = 0; t < pack.ts.length; t++) {
      const list = [...(index.byTeamSeason[t] ?? [])].sort((a, b) => rowStat(index.rows[b]!, "min") - rowStat(index.rows[a]!, "min"));
      for (const ri of list.slice(7, 12)) bench.push(n.z[ri]!);
    }
    pack.model.replacement = { bench: new Array(HOOPS_FEATURES.length).fill(0).map((_, k) => round(bench.reduce((s, z) => s + z[k]!, 0) / Math.max(1, bench.length), 4)) };
  }
  index = indexPack(pack);
  // 2. Features and targets for every real team-season.
  const teamsUsed = pack.ts.map((t, i) => ({ i, t })).filter(({ t }) => t.g >= cfg.seasonGames * 0.5);
  const X = teamsUsed.map(({ i }) => teamFeatures(index, i));
  const y = teamsUsed.map(({ i }) => actualMargin(index, i));
  const oppMargins = teamsUsed.map(({ i }) => actualMargin(index, i));
  const dims = X[0]!.length;
  const even = teamsUsed.map((x, k) => (x.t.s % 2 === 0 ? k : -1)).filter((k) => k >= 0);
  const odd = teamsUsed.map((x, k) => (x.t.s % 2 === 1 ? k : -1)).filter((k) => k >= 0);
  /** Fit on a set of seasons; returns intercept + weights in margin units. */
  const fitOn = (keep: (season: number) => boolean): number[] => {
    if (sport !== "nfl") {
      const fromImpact = hoopsImpactFit(index, keep);
      if (fromImpact) {
        // Team level: margin = b0 + s × Σ c_k X_k (two numbers fitted on real teams).
        const ks = teamsUsed.map((_, k) => k).filter((k) => keep(teamsUsed[k]!.t.s));
        const lin = ks.map((k) => rawMargin(0, fromImpact, X[k]!));
        const ab = ridge(lin.map((v) => [1, v]), ks.map((k) => y[k]!), 0);
        return [ab[0]!, ...fromImpact.map((c) => c * ab[1]!)];
      }
    }
    const ks = teamsUsed.map((_, k) => k).filter((k) => keep(teamsUsed[k]!.t.s));
    return ridge(ks.map((k) => [1, ...X[k]!]), ks.map((k) => y[k]!), sport === "nfl" ? 8 : 4);
  };
  const wEven = fitOn((s) => s % 2 === 0);
  let maeM = 0;
  let maeW = 0;
  for (const k of odd) {
    const pred = rawMargin(wEven[0]!, wEven.slice(1), X[k]!);
    const t = teamsUsed[k]!.t;
    maeM += Math.abs(pred - y[k]!);
    maeW += Math.abs(expectedWins(pred, oppMargins, cfg.sigma, t.g) - (t.w + 0.5 * t.d));
  }
  maeM /= Math.max(1, odd.length);
  maeW /= Math.max(1, odd.length);
  void even;
  const w = fitOn(() => true);
  pack.model.b0 = round(w[0]!);
  pack.model.w = w.slice(1).map((v) => round(v));
  pack.model.tau = new Array(dims).fill(0).map((_, k) => round(quantile(X.map((f) => Math.abs(f[k]!)), 0.98)));
  pack.model.heldOutMaeMargin = round(maeM, 2);
  pack.model.heldOutMaeWins = round(maeW, 2);
  let maeAll = 0;
  X.forEach((f, k) => (maeAll += Math.abs(rawMargin(w[0]!, w.slice(1), f) - y[k]!)));
  log(`${sport} model: ${teamsUsed.length} team-seasons, in-sample MAE ${(maeAll / X.length).toFixed(2)} pts, held-out MAE ${maeM.toFixed(2)} pts / ${maeW.toFixed(2)} wins`);
  log(`  weights ${pack.model.features.map((f, k) => `${f}=${pack.model.w[k]}`).join(" ")} b0=${pack.model.b0}`);
  // 3. NFL coach effects from what the roster model can't explain.
  if (sport === "nfl") {
    const res = new Map<string, number[]>();
    teamsUsed.forEach(({ t }, k) => {
      if (!t.coach) return;
      const pred = rawMargin(w[0]!, w.slice(1), X[k]!);
      res.set(t.coach, [...(res.get(t.coach) ?? []), y[k]! - pred]);
    });
    const coaches: Record<string, number> = {};
    for (const [c, list] of res) if (list.length >= 2) coaches[c] = round(list.reduce((a, b) => a + b, 0) / (list.length + 4), 2);
    pack.model.coaches = coaches;
    const top = Object.entries(coaches).sort((a, b) => b[1] - a[1]).slice(0, 5);
    log(`  coaches: ${Object.keys(coaches).length}, best ${top.map(([c, v]) => `${c} +${v}`).join(", ")}`);
  }
}

/** Tune `boost` so the sharp-drafter bot's perfect rate lands on the target. */
function calibrate(pack: GamesPack, target: number, runs: number) {
  const cfg = SPORT_GAMES[pack.sport];
  let index = indexPack(pack);
  // The bot's rosters don't depend on boost; draft once.
  const finished = [] as Array<{ seed: number; state: ReturnType<typeof botRun> }>;
  for (let i = 1; i <= runs; i++) {
    const state = botRun(index, { sport: pack.sport, seed: i * 7919, mode: "classic", era: "all", playoffs: false });
    if (state.phase === "done") finished.push({ seed: i * 7919, state });
  }
  const rateAt = (boost: number) => {
    pack.model.boost = boost;
    index = indexPack(pack);
    let perfect = 0;
    let wins = 0;
    for (const f of finished) {
      const r = finishRun(index, { ...f.state, config: { ...f.state.config } });
      if (r.perfect) perfect++;
      wins += r.season.wins;
    }
    return { rate: perfect / finished.length, avgWins: wins / finished.length };
  };
  let lo = 0.6;
  let hi = 4;
  let best = 1;
  for (let step = 0; step < 9; step++) {
    const mid = (lo + hi) / 2;
    const { rate } = rateAt(mid);
    best = mid;
    if (rate < target) lo = mid;
    else hi = mid;
  }
  const final = rateAt(round(best, 3));
  pack.model.boost = round(best, 3);
  pack.model.calibration = { botPerfect: round(final.rate, 5), target, runs: finished.length };
  log(`${pack.sport} calibration: boost ${pack.model.boost}, bot perfect ${(final.rate * 100).toFixed(2)}% (target ${(target * 100).toFixed(2)}%), bot avg wins ${final.avgWins.toFixed(1)} of ${cfg.seasonGames}`);
}

// ---------------------------------------------------------------- main

const TARGETS: Record<GameSport, number> = { nba: 1 / 150, wnba: 1 / 120, nfl: 1 / 25 };
const sports = (only.length ? only : ["nba", "nfl", "wnba"]) as GameSport[];
for (const sport of sports) {
  if (!existsSync(join(rawDir, sport))) {
    log(`skip ${sport}: no raw data`);
    continue;
  }
  const t0 = Date.now();
  const pack = sport === "nfl" ? buildNfl() : buildHoops(sport);
  fitModel(pack);
  calibrate(pack, TARGETS[sport], Number(process.env["CAL_RUNS"] ?? 3000));
  const file = join(outDir, `${sport}.v${PACK_VERSION}.json`);
  writeFileSync(file, JSON.stringify(pack));
  log(`${sport}: wrote ${file} (${pack.players.length} players, ${pack.rows.length} rows, ${pack.ts.length} team-seasons) in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
