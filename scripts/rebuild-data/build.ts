/**
 * Builds the Rebuild starting-league pack (public/rebuild-data/nfl.v<N>.json)
 * from nflverse open data (CC BY 4.0). Run outside the app:
 *
 *   scripts/rebuild-data/fetch.sh /tmp/rbraw
 *   bun scripts/rebuild-data/build.ts /tmp/rbraw public/rebuild-data/nfl.v7.json
 *
 * Ratings are the app's own: each position is ranked by a quality score made of
 * production (per snap / per play, shrunk toward average on small samples),
 * playing time (snap share over the last two seasons, this season counting
 * 1.5×) and draft capital (fading with experience). The rank becomes an overall
 * on a fixed league scale (ratings.ts rankToOvr) and the overall is spread over
 * the position's attributes using the player's own stats and combine numbers.
 * No PFF data and nothing from any video game's ratings.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseCsv } from "../games-data/csv";
import { rate2 } from "./rate2";
import type { Player, Pos, ScheduledGame, StatLine, Team, AttrKey } from "../../src/lib/rebuild/types";
import { DEFAULT_SPEED, buildAttrs, hashId, potentialFor, rankToOvr, speedFromForty } from "../../src/lib/rebuild/ratings";
import { archetypeFor, clampRating, ovrFrom } from "../../src/lib/rebuild/positions";
import { REBUILD_PACK_VERSION, type RebuildPack } from "../../src/lib/rebuild/pack";
import { CAP_2026, PS_PAY, buildDeal, capHit, marketApy, minSalary, rookieApy } from "../../src/lib/rebuild/contracts";

const RAW = process.argv[2] ?? "/tmp/rbraw";
const OUT = process.argv[3] ?? "public/rebuild-data/nfl.v7.json";
const SEASON = Number(process.env.REBUILD_SEASON ?? 2026);
const PREV = SEASON - 1;
const read = (f: string) => parseCsv(readFileSync(join(RAW, f), "utf8"));
const num = (s: string | undefined) => {
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
};
/**
 * This season counts 1.5× last season in quality scores — as a whole season.
 * Built mid-season, each game is weighted up so ten games this year still
 * outweigh seventeen last year (capped so a hot month can't decide a rating).
 */
const WEEKS_SO_FAR = Math.max(1, ...read(`stats_player_week_${SEASON}.csv`).filter((r) => r.season_type === "REG").map((r) => num(r.week)));
const CUR_W = Math.min(2.6, (1.5 * 17) / Math.max(6, WEEKS_SO_FAR - 1));
/** Seasons read for quality scores, with their weights (two seasons ago steadies small samples). */
/** How much a defender's rating leans on his unit's results (in standard deviations of his position's production). */
const DEF_UNIT_W = Number(process.env.DEF_UNIT_W ?? 0.7);
const SEASONS: [number, number][] = [[SEASON - 2, 0.6], [PREV, 1], [SEASON, CUR_W]];

// ---------- teams ----------
const rosterRows = read(`roster_${SEASON}.csv`);
const lastWeek = Math.max(...rosterRows.map((r) => num(r.week)));
const current = rosterRows.filter((r) => num(r.week) === lastWeek);
const teamAbbrs = [...new Set(current.map((r) => r.team))].sort();
const teamCsv = new Map(read("teams_colors_logos.csv").map((r) => [r.team_abbr, r]));
const teams: Team[] = teamAbbrs.map((ab) => {
  const t = teamCsv.get(ab);
  const div = (t?.team_division ?? "").split(" ")[1] ?? "";
  return {
    ab,
    n: t?.team_name ?? ab,
    nick: t?.team_nick ?? ab,
    conf: (t?.team_conf === "NFC" ? "NFC" : "AFC") as Team["conf"],
    div,
    c: (t?.team_color ?? "#333333").toLowerCase(),
    c2: (t?.team_color2 ?? "#999999").toLowerCase(),
  };
});
const teamIdx = new Map(teams.map((t, i) => [t.ab, i]));

// ---------- players (bio) ----------
const playersCsv = new Map(read("players.csv").map((r) => [r.gsis_id, r]));
/** Roster rows often leave pfr_id empty; the players file has it. */
const pfrOf = (r: Record<string, string>) => r.pfr_id || playersCsv.get(r.gsis_id)?.pfr_id || "";
const combine = new Map(read("combine.csv").filter((r) => r.pfr_id).map((r) => [r.pfr_id, r]));

// ---------- stats ----------
interface Agg {
  g: number;
  cmp: number; att: number; pyd: number; ptd: number; int: number; sk: number; air: number; p20: number; pepa: number; /** Completion % over expected × attempts. */ cpw: number;
  car: number; ryd: number; rtd: number; repa: number; r20: number; fum: number; rfd: number;
  rec: number; tgt: number; wyd: number; wtd: number; wepa: number; yac: number; w20: number; wfd: number;
  tk: number; tfl: number; sacks: number; qbh: number; dint: number; pd: number; ff: number;
  fgm: number; fga: number; fg50: number; fgLong: number; xpm: number; xpa: number;
  pn: number; pny: number; pi20: number;
}
const blank = (): Agg => ({ g: 0, cmp: 0, att: 0, pyd: 0, ptd: 0, int: 0, sk: 0, air: 0, p20: 0, pepa: 0, cpw: 0, car: 0, ryd: 0, rtd: 0, repa: 0, r20: 0, fum: 0, rfd: 0, rec: 0, tgt: 0, wyd: 0, wtd: 0, wepa: 0, yac: 0, w20: 0, wfd: 0, tk: 0, tfl: 0, sacks: 0, qbh: 0, dint: 0, pd: 0, ff: 0, fgm: 0, fga: 0, fg50: 0, fgLong: 0, xpm: 0, xpa: 0, pn: 0, pny: 0, pi20: 0 });
const weighted = new Map<string, Agg>(); // three seasons, weighted (SEASONS)
const thisSeason = new Map<string, Agg>(); // raw, this season only
function addRow(map: Map<string, Agg>, id: string, r: Record<string, string>, w: number) {
  const a = map.get(id) ?? blank();
  a.g += w;
  a.cmp += w * num(r.completions); a.att += w * num(r.attempts); a.pyd += w * num(r.passing_yards); a.ptd += w * num(r.passing_tds);
  a.int += w * num(r.passing_interceptions); a.sk += w * num(r.sacks_suffered); a.air += w * num(r.passing_air_yards); a.p20 += w * num(r.passing_20);
  a.pepa += w * num(r.passing_epa); a.cpw += w * num(r.passing_cpoe) * num(r.attempts);
  a.car += w * num(r.carries); a.ryd += w * num(r.rushing_yards); a.rtd += w * num(r.rushing_tds); a.repa += w * num(r.rushing_epa); a.r20 += w * num(r.rushing_20);
  a.fum += w * (num(r.rushing_fumbles_lost) + num(r.receiving_fumbles_lost) + num(r.sack_fumbles_lost)); a.rfd += w * num(r.rushing_first_downs);
  a.rec += w * num(r.receptions); a.tgt += w * num(r.targets); a.wyd += w * num(r.receiving_yards); a.wtd += w * num(r.receiving_tds);
  a.wepa += w * num(r.receiving_epa); a.yac += w * num(r.receiving_yards_after_catch); a.w20 += w * num(r.receiving_20); a.wfd += w * num(r.receiving_first_downs);
  a.tk += w * (num(r.def_tackles_solo) + num(r.def_tackle_assists)); a.tfl += w * num(r.def_tackles_for_loss); a.sacks += w * num(r.def_sacks);
  a.qbh += w * num(r.def_qb_hits); a.dint += w * num(r.def_interceptions); a.pd += w * num(r.def_pass_defended); a.ff += w * num(r.def_fumbles_forced);
  a.fgm += w * num(r.fg_made); a.fga += w * num(r.fg_att); a.fg50 += w * (num(r.fg_made_50_59) + num(r["fg_made_60_"]));
  a.fgLong = Math.max(a.fgLong, num(r.fg_long)); a.xpm += w * num(r.pat_made); a.xpa += w * num(r.pat_att);
  a.pn += w * num(r.pt_att); a.pny += w * num(r.pt_yards); a.pi20 += w * num(r.pt_inside_20);
  map.set(id, a);
}
// Team offense per season-weight: dropbacks, sacks, rushing EPA (the offensive line's signal).
const teamOff = new Map<string, { db: number; sk: number; car: number; repa: number }>();
for (const [season, w] of SEASONS) {
  for (const r of read(`stats_player_week_${season}.csv`)) {
    if (r.season_type !== "REG") continue;
    addRow(weighted, r.player_id, r, w);
    if (season === SEASON) addRow(thisSeason, r.player_id, r, 1);
    if (season >= PREV) {
      const t = teamOff.get(r.team) ?? { db: 0, sk: 0, car: 0, repa: 0 };
      const sw = season === SEASON ? CUR_W : 1;
      t.db += sw * (num(r.attempts) + num(r.sacks_suffered));
      t.sk += sw * num(r.sacks_suffered);
      if (r.position === "RB") {
        t.car += sw * num(r.carries);
        t.repa += sw * num(r.rushing_epa);
      }
      teamOff.set(r.team, t);
    }
  }
}
/** Offensive-line unit score per team: fewer sacks per dropback and better RB rushing EPA (z, averaged). */
const olUnit = (() => {
  const rows = [...teamOff.entries()].map(([t, v]) => ({ t, sack: v.db ? -v.sk / v.db : 0, run: v.car ? v.repa / v.car : 0 }));
  const z = (xs: number[]) => {
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
    return xs.map((x) => (x - m) / sd);
  };
  const zs = z(rows.map((r) => r.sack));
  const zr = z(rows.map((r) => r.run));
  return new Map(rows.map((r, i) => [r.t, { pass: zs[i] ?? 0, run: zr[i] ?? 0 }]));
})();

/**
 * Defensive unit score per team: points allowed per game, this season counting most (z, higher = stingier).
 * Individual defensive stats (sacks, tackles, passes defended) miss most of what makes a defense good, so
 * defenders are also credited with how their unit actually played, by how much they were on the field for it.
 * Cory, Nov 25 2026: Minnesota and Seattle were rated mid-pack while allowing the fewest points in the league.
 */
const defUnit = (() => {
  const pa = new Map<string, { cur: number; curG: number; prev: number; prevG: number }>();
  for (const g of read("games.csv")) {
    const season = num(g.season);
    if (g.game_type !== "REG" || (season !== SEASON && season !== PREV) || g.home_score === "" || g.home_score === "NA") continue;
    for (const [team, allowed] of [[g.home_team, num(g.away_score)], [g.away_team, num(g.home_score)]] as [string, number][]) {
      const t = pa.get(team) ?? { cur: 0, curG: 0, prev: 0, prevG: 0 };
      if (season === SEASON) (t.cur += allowed), t.curG++;
      else (t.prev += allowed), t.prevG++;
      pa.set(team, t);
    }
  }
  const teams = [...pa.keys()];
  const z = (xs: number[]) => {
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
    return xs.map((x) => (x - m) / sd);
  };
  const zc = z(teams.map((t) => { const v = pa.get(t)!; return v.curG ? -v.cur / v.curG : 0; }));
  const zp = z(teams.map((t) => { const v = pa.get(t)!; return v.prevG ? -v.prev / v.prevG : 0; }));
  // This season carries it once there are enough games; before that last season fills in.
  return new Map(teams.map((t, i) => { const w = Math.min(0.8, (pa.get(t)!.curG / 8) * 0.8); return [t, w * (zc[i] ?? 0) + (1 - w) * (zp[i] ?? 0)]; }));
})();

// ---------- snaps ----------
interface Snap { off: number; def: number; st: number; games: number; teamGames: number; /** This season only (unweighted): snap-share sums and team games. */ cOff: number; cDef: number; cSt: number; cTeam: number }
const snaps = new Map<string, Snap>();
for (const [season, w] of SEASONS) {
  const rows = read(`snap_counts_${season}.csv`).filter((r) => r.game_type === "REG");
  const teamGames = new Map<string, Set<string>>();
  for (const r of rows) {
    if (!teamGames.has(r.team)) teamGames.set(r.team, new Set());
    teamGames.get(r.team)?.add(r.game_id);
  }
  const perTeam = Math.max(...[...teamGames.values()].map((s) => s.size));
  const seen = new Set<string>();
  for (const r of rows) {
    const s = snaps.get(r.pfr_player_id) ?? { off: 0, def: 0, st: 0, games: 0, teamGames: 0, cOff: 0, cDef: 0, cSt: 0, cTeam: 0 };
    s.off += w * num(r.offense_pct);
    s.def += w * num(r.defense_pct);
    s.st += w * num(r.st_pct);
    s.games += w;
    if (season === SEASON) {
      s.cOff += num(r.offense_pct);
      s.cDef += num(r.defense_pct);
      s.cSt += num(r.st_pct);
      s.cTeam = perTeam;
    }
    if (!seen.has(r.pfr_player_id)) {
      s.teamGames += w * perTeam;
      seen.add(r.pfr_player_id);
    }
    snaps.set(r.pfr_player_id, s);
  }
  // Players with no snaps this season still need this season's games in the denominator.
  for (const r of current) {
    const pfr = pfrOf(r);
    if (!pfr || seen.has(pfr)) continue;
    const s = snaps.get(pfr) ?? { off: 0, def: 0, st: 0, games: 0, teamGames: 0, cOff: 0, cDef: 0, cSt: 0, cTeam: 0 };
    s.teamGames += w * perTeam;
    snaps.set(pfr, s);
  }
}

// ---------- positions ----------
function mapPos(r: Record<string, string>, agg: Agg | undefined, snap: Snap | undefined): Pos | null {
  const p = r.position;
  const d = r.depth_chart_position;
  if (p === "QB") return "QB";
  if (p === "RB") return "RB";
  if (p === "WR") return "WR";
  if (p === "TE") return "TE";
  if (p === "K") return "K";
  if (p === "P") return "P";
  if (p === "OL") return d === "T" || d === "OT" || d === "LT" || d === "RT" ? "OT" : d === "G" || d === "C" ? "IOL" : num(r.height) >= 77 ? "OT" : "IOL";
  if (p === "DL") return d === "DE" ? "EDGE" : "IDL";
  if (p === "LB") {
    if (d !== "OLB") return "LB";
    // 3-4 outside linebackers who rush the passer are edge players.
    const defSnaps = snap ? snap.def * 60 : 0;
    const rush = agg ? (agg.sacks + 0.5 * agg.qbh + 0.3 * agg.tfl) / Math.max(1, defSnaps) : 0;
    return rush > 0.012 || num(r.weight) >= 245 ? "EDGE" : "LB";
  }
  if (p === "DB") return d === "FS" || d === "SS" || d === "S" ? "S" : d === "CB" ? "CB" : num(r.weight) >= 205 ? "S" : "CB";
  return null; // long snappers
}

// ---------- quality ----------
interface Cand {
  r: Record<string, string>;
  bio: Record<string, string> | undefined;
  pos: Pos;
  agg: Agg;
  snap: Snap;
  share: number; // snap share 0–1 (missed games count as 0)
  prod: number; // production z (shrunk)
  draftQ: number;
  q: number;
  age: number;
  exp: number;
  pick: number;
  round: number;
}
const ageAt = (birth: string) => {
  const b = new Date(`${birth}T00:00:00Z`);
  if (Number.isNaN(b.getTime())) return 26;
  const ref = new Date(Date.UTC(SEASON, 8, 1));
  let a = ref.getUTCFullYear() - b.getUTCFullYear();
  if (ref < new Date(Date.UTC(ref.getUTCFullYear(), b.getUTCMonth(), b.getUTCDate()))) a--;
  return a;
};

/** Per-opportunity production by position; shrunk toward 0 by sample size (k = "plays worth of average"). */
function production(pos: Pos, a: Agg, s: Snap): { value: number; n: number } {
  const offSnaps = s.off * 62;
  const defSnaps = s.def * 62;
  switch (pos) {
    case "QB": {
      const plays = a.att + a.sk + a.car;
      return { value: plays ? (a.pepa + a.repa) / plays : 0, n: plays / 150 };
    }
    case "RB": {
      // Workload first (yards from scrimmage per game played), efficiency second: EPA per touch swings with scheme and small samples.
      const t = a.car + a.tgt;
      const games = Math.max(1, s.games || a.g);
      return { value: t ? (a.ryd + a.wyd) / games / 60 + 1.5 * ((a.repa + a.wepa) / t) : 0, n: t / 120 };
    }
    case "WR":
    case "TE": {
      return { value: offSnaps ? a.wyd / offSnaps + 0.15 * (a.tgt ? a.wepa / a.tgt : 0) : 0, n: a.tgt / 55 };
    }
    case "EDGE":
    case "IDL":
      return { value: defSnaps ? (a.sacks + 0.45 * a.qbh + 0.35 * a.tfl + 0.6 * a.ff) / defSnaps : 0, n: defSnaps / 400 };
    case "LB":
      return { value: defSnaps ? (0.2 * a.tk + 0.6 * a.tfl + a.sacks + 0.8 * a.pd + 2 * a.dint + 0.6 * a.ff) / defSnaps : 0, n: defSnaps / 400 };
    case "CB":
      return { value: defSnaps ? (a.pd + 2 * a.dint + 0.05 * a.tk) / defSnaps : 0, n: defSnaps / 450 };
    case "S":
      return { value: defSnaps ? (0.12 * a.tk + a.pd + 2 * a.dint + 0.4 * a.tfl + 0.5 * a.ff) / defSnaps : 0, n: defSnaps / 450 };
    case "K": {
      if (!a.fga) return { value: 0, n: 0 };
      const pct = a.fgm / a.fga;
      return { value: pct + 0.02 * (a.fg50 / Math.max(1, a.g / CUR_W)), n: a.fga / 25 };
    }
    case "P":
      return { value: a.pn ? a.pny / a.pn + 6 * (a.pi20 / a.pn) : 0, n: a.pn / 50 };
    default:
      return { value: 0, n: 0 }; // linemen: see olProduction
  }
}

const cands: Cand[] = [];
for (const r of current) {
  if (!["ACT", "DEV", "RES"].includes(r.status)) continue;
  const agg = weighted.get(r.gsis_id) ?? blank();
  const snap = snaps.get(pfrOf(r)) ?? { off: 0, def: 0, st: 0, games: 0, teamGames: 1, cOff: 0, cDef: 0, cSt: 0, cTeam: 0 };
  const pos = mapPos(r, agg, snap);
  if (!pos) continue;
  const bio = playersCsv.get(r.gsis_id);
  const side = pos === "K" || pos === "P" ? "st" : ["QB", "RB", "WR", "TE", "OT", "IOL"].includes(pos) ? "off" : "def";
  const pctSum = side === "st" ? snap.st : side === "off" ? snap.off : snap.def;
  // A full-time starter this season is a starter, whatever an injury cost him in earlier years.
  const curShare = snap.cTeam >= 6 ? Math.min(1, (side === "st" ? snap.cSt : side === "off" ? snap.cOff : snap.cDef) / snap.cTeam) : 0;
  const share = Math.max(snap.teamGames ? Math.min(1, pctSum / snap.teamGames) : 0, curShare);
  const pick = num(bio?.draft_pick) || num(r.draft_number);
  const round = num(bio?.draft_round) || (pick ? Math.min(7, Math.ceil(pick / 32)) : 0);
  const draftQ = pick ? Math.max(0, 1 - Math.log(pick) / Math.log(262)) : -0.05;
  cands.push({ r, bio, pos, agg, snap, share, prod: 0, draftQ, q: 0, age: ageAt(r.birth_date || bio?.birth_date || ""), exp: num(r.years_exp), pick, round });
}

// Recent NFL players on no roster become the free-agent pool (real names, rated on the same scale).
const rostered = new Set(current.map((r) => r.gsis_id));
const DEPTH_FROM: Record<string, string> = { OT: "T", T: "T", G: "G", OG: "G", C: "C", DE: "DE", DT: "DT", NT: "DT", OLB: "OLB", ILB: "ILB", MLB: "ILB", LB: "ILB", CB: "CB", SAF: "FS", S: "FS", FS: "FS", SS: "SS" };
const GROUP_FROM: Record<string, string> = { QB: "QB", RB: "RB", WR: "WR", TE: "TE", OL: "OL", DL: "DL", LB: "LB", DB: "DB", K: "K", P: "P" };
let faCount = 0;
for (const b of playersCsv.values()) {
  if (rostered.has(b.gsis_id) || b.status === "RET" || !["2025", String(SEASON)].includes(b.last_season ?? "")) continue;
  const grp = b.position === "K" ? "K" : b.position === "P" ? "P" : GROUP_FROM[b.position_group ?? ""];
  if (!grp) continue;
  const r: Record<string, string> = {
    gsis_id: b.gsis_id, pfr_id: b.pfr_id ?? "", full_name: b.display_name ?? "", position: grp, depth_chart_position: DEPTH_FROM[b.position ?? ""] ?? b.position ?? "",
    height: b.height ?? "", weight: b.weight ?? "", birth_date: b.birth_date ?? "", years_exp: b.years_of_experience ?? "0", jersey_number: "", team: "",
    status: "FA", headshot_url: b.headshot ?? "", espn_id: b.espn_id ?? "", college: b.college_name ?? "", entry_year: b.rookie_season ?? "", draft_number: b.draft_pick ?? "",
  };
  const age = ageAt(r.birth_date ?? "");
  if (age > 34 || age < 21) continue;
  const agg = weighted.get(r.gsis_id) ?? blank();
  const snap = snaps.get(pfrOf(r));
  if (!snap || snap.games < 2) continue;
  const pos = mapPos(r, agg, snap);
  if (!pos) continue;
  const side = pos === "K" || pos === "P" ? "st" : ["QB", "RB", "WR", "TE", "OT", "IOL"].includes(pos) ? "off" : "def";
  const pctSum = side === "st" ? snap.st : side === "off" ? snap.off : snap.def;
  // A full-time starter this season is a starter, whatever an injury cost him in earlier years.
  const curShare = snap.cTeam >= 6 ? Math.min(1, (side === "st" ? snap.cSt : side === "off" ? snap.cOff : snap.cDef) / snap.cTeam) : 0;
  const share = Math.max(snap.teamGames ? Math.min(1, pctSum / snap.teamGames) : 0, curShare);
  const pick = num(b.draft_pick);
  const round = num(b.draft_round) || (pick ? Math.min(7, Math.ceil(pick / 32)) : 0);
  const draftQ = pick ? Math.max(0, 1 - Math.log(pick) / Math.log(262)) : -0.05;
  cands.push({ r, bio: b, pos, agg, snap, share, prod: 0, draftQ, q: 0, age, exp: num(r.years_exp), pick, round });
  faCount++;
}

// Production z within position (players with a real sample define the spread).
const byPos = new Map<Pos, Cand[]>();
for (const c of cands) {
  if (!byPos.has(c.pos)) byPos.set(c.pos, []);
  byPos.get(c.pos)?.push(c);
}
const pct = (vals: number[], v: number) => {
  let below = 0;
  for (const x of vals) if (x < v) below++;
  return vals.length ? below / vals.length : 0.5;
};
for (const [pos, list] of byPos) {
  const raw = list.map((c) => ({ c, ...production(pos, c.agg, c.snap) }));
  const sample = raw.filter((x) => x.n >= 0.5).map((x) => x.value);
  const mean = sample.reduce((t, v) => t + v, 0) / Math.max(1, sample.length);
  const sd = Math.sqrt(sample.reduce((t, v) => t + (v - mean) ** 2, 0) / Math.max(1, sample.length)) || 1;
  for (const x of raw) {
    const z = (x.value - mean) / sd;
    const shrink = x.n / (x.n + 1);
    x.c.prod = Math.max(-2.5, Math.min(2.5, z * shrink));
    if (pos === "EDGE" || pos === "IDL" || pos === "LB" || pos === "CB" || pos === "S") {
      // His own numbers, plus how the defense he played on did (see defUnit). A part-timer gets a part share.
      x.c.prod = Math.max(-2.8, Math.min(2.8, x.c.prod + DEF_UNIT_W * (defUnit.get(x.c.r.team) ?? 0) * Math.min(1, x.c.share * 1.2)));
    }
    if (pos === "OT" || pos === "IOL") {
      // Linemen have no individual stats: credit the unit they played in, by how much they played.
      const u = olUnit.get(x.c.r.team) ?? { pass: 0, run: 0 };
      x.c.prod = (pos === "OT" ? 0.65 * u.pass + 0.35 * u.run : 0.45 * u.pass + 0.55 * u.run) * Math.min(1, x.c.share * 1.2);
    }
  }
  const prods = list.map((c) => c.prod);
  const shares = list.map((c) => c.share);
  const drafts = list.map((c) => c.draftQ);
  const lineman = pos === "OT" || pos === "IOL";
  const kicker = pos === "K" || pos === "P";
  for (const c of list) {
    const dW = 0.04 + 0.22 * Math.exp(-c.exp / 1.5);
    let pW = lineman ? 0.22 : kicker ? 0.75 : pos === "QB" ? 0.5 : pos === "RB" || pos === "WR" || pos === "TE" ? 0.42 : 0.36;
    let sW = lineman ? 0.6 : kicker ? 0.25 : 1 - pW;
    // Small production samples lean on playing time and pedigree.
    const tot = pW + sW + dW;
    pW /= tot;
    sW /= tot;
    const prodPct = pct(prods, c.prod);
    const sharePct = pct(shares, c.share) + (c.share >= 0.85 ? 0.05 : 0);
    // Playing time matters most: a team starting a player says a lot. QBs need both.
    let q = pW * prodPct + sW * sharePct + (dW / tot) * pct(drafts, c.draftQ);
    if (pos === "QB") q = 0.62 * q + 0.38 * Math.min(1, c.share * 1.15) * prodPct;
    // Starters on injured reserve keep their standing (it's an injury, not a demotion).
    if (c.r.status === "RES") q += 0.04;
    // Free agents: nobody signed them, which says something.
    if (c.r.status === "FA") q -= 0.05;
    // Old players: production holds them up, but age trims a little.
    if (c.age >= 33) q -= 0.012 * (c.age - 32);
    // Linemen: proven starters (several seasons in) over rookies with the same snap count.
    if (lineman) q += 0.06 * Math.min(1, c.exp / 4) * Math.min(1, c.share * 1.2) - (c.exp === 0 ? 0.05 : 0);
    // Rookies rarely start out as stars; production and snaps still let the real ones through.
    if (c.exp === 0 && !kicker) q -= 0.03;
    c.q = q;
  }
}

// ---------- track record ----------
// Recent production alone misses who a player has proven to be: one quiet year
// shouldn't drop an MVP-level player behind someone having a good run. Each
// player's best three seasons of the last eight (older ones fade) set a floor:
// it can lift a rating, never lower it.
{
  interface SeasonLine { cpoe: number; g: number; att: number; sk: number; car: number; pepa: number; repa: number; ryd: number; wyd: number; tgt: number; wepa: number; sacks: number; qbh: number; tfl: number; ff: number; tk: number; pd: number; dint: number }
  const seasonValue = (pos: Pos, x: SeasonLine): number | null => {
    const g = Math.max(1, x.g);
    switch (pos) {
      case "QB": {
        const plays = x.att + x.sk + x.car;
        return x.att >= 200 ? (x.pepa + x.repa) / plays : null;
      }
      case "RB": {
        const t = x.car + x.tgt;
        return t >= 130 ? (x.ryd + x.wyd) / g / 60 + 1.5 * ((x.repa + x.wepa) / t) : null;
      }
      case "WR":
      case "TE":
        return x.tgt >= (pos === "TE" ? 40 : 60) ? x.wyd / g + 12 * (x.wepa / x.tgt) : null;
      case "EDGE":
      case "IDL":
        return x.g >= 8 ? (x.sacks + 0.45 * x.qbh + 0.35 * x.tfl + 0.6 * x.ff) / g : null;
      case "LB":
        return x.g >= 8 ? (0.2 * x.tk + 0.6 * x.tfl + x.sacks + 0.8 * x.pd + 2 * x.dint + 0.6 * x.ff) / g : null;
      case "CB":
        return x.g >= 8 ? (x.pd + 2 * x.dint + 0.05 * x.tk) / g : null;
      case "S":
        return x.g >= 8 ? (0.12 * x.tk + x.pd + 2 * x.dint + 0.4 * x.tfl + 0.5 * x.ff) / g : null;
      default:
        return null;
    }
  };
  const posOf = new Map(cands.map((c) => [c.r.gsis_id as string, c]));
  const best = new Map<string, number[]>();
  const qbYears = new Map<number, Map<string, number>>(); // seasons ago → quarterback → that season's score
  const score = (lines: Map<string, SeasonLine>, yearsAgo: number) => {
    const byP = new Map<Pos, { id: string; v: number }[]>();
    for (const [id, x] of lines) {
      const c = posOf.get(id);
      if (!c) continue;
      const v = seasonValue(c.pos, x);
      if (v == null) continue;
      if (!byP.has(c.pos)) byP.set(c.pos, []);
      byP.get(c.pos)?.push({ id, v });
    }
    // Quarterbacks: more than efficiency. Value per play, total value per game, accuracy over expected, and what he adds with his legs.
    const qbs = [...lines].filter(([id, x]) => posOf.get(id)?.pos === "QB" && x.att >= 200);
    if (qbs.length >= 8) {
      const zBy = (f: (x: SeasonLine) => number) => {
        const v = qbs.map(([, x]) => f(x));
        const mean = v.reduce((t, n) => t + n, 0) / v.length;
        const sd = Math.sqrt(v.reduce((t, n) => t + (n - mean) ** 2, 0) / v.length) || 1;
        return (x: SeasonLine) => (f(x) - mean) / sd;
      };
      const perPlay = zBy((x) => (x.pepa + x.repa) / (x.att + x.sk + x.car));
      const perGame = zBy((x) => (x.pepa + x.repa) / Math.max(1, x.g));
      const acc = zBy((x) => x.cpoe);
      const legs = zBy((x) => Math.min(45, x.ryd / Math.max(1, x.g)));
      const year = new Map<string, number>();
      for (const [id, x] of qbs) year.set(id, 0.4 * perPlay(x) + 0.25 * perGame(x) + 0.15 * acc(x) + 0.2 * legs(x));
      qbYears.set(yearsAgo, year);
    }
    for (const [pos, list] of byP) {
      if (pos === "QB" || list.length < 8) continue;
      const mean = list.reduce((t, x) => t + x.v, 0) / list.length;
      const sd = Math.sqrt(list.reduce((t, x) => t + (x.v - mean) ** 2, 0) / list.length) || 1;
      for (const x of list) {
        if (!best.has(x.id)) best.set(x.id, []);
        best.get(x.id)?.push(((x.v - mean) / sd) * 0.94 ** yearsAgo);
      }
    }
  };
  for (let y = SEASON - 8; y < SEASON; y++) {
    let rows: Record<string, string>[] = [];
    try {
      rows = read(`stats_player_reg_${y}.csv`);
    } catch {
      continue;
    }
    const lines = new Map<string, SeasonLine>();
    for (const r of rows)
      lines.set(r.player_id as string, {
        cpoe: num(r.passing_cpoe), g: num(r.games), att: num(r.attempts), sk: num(r.sacks_suffered), car: num(r.carries), pepa: num(r.passing_epa), repa: num(r.rushing_epa), ryd: num(r.rushing_yards), wyd: num(r.receiving_yards),
        tgt: num(r.targets), wepa: num(r.receiving_epa), sacks: num(r.def_sacks), qbh: num(r.def_qb_hits), tfl: num(r.def_tackles_for_loss), ff: num(r.def_fumbles_forced),
        tk: num(r.def_tackles_solo) + num(r.def_tackle_assists), pd: num(r.def_pass_defended), dint: num(r.def_interceptions),
      });
    score(lines, SEASON - y);
  }
  // This season counts as one of the seasons once it's far enough along (scaled to a full year's thresholds).
  if (WEEKS_SO_FAR >= 8) {
    const k = 17 / (WEEKS_SO_FAR - 1);
    const lines = new Map<string, SeasonLine>();
    for (const [id, a] of thisSeason) lines.set(id, { cpoe: a.att ? a.cpw / a.att : 0, g: a.g * k, att: a.att * k, sk: a.sk * k, car: a.car * k, pepa: a.pepa * k, repa: a.repa * k, ryd: a.ryd * k, wyd: a.wyd * k, tgt: a.tgt * k, wepa: a.wepa * k, sacks: a.sacks * k, qbh: a.qbh * k, tfl: a.tfl * k, ff: a.ff * k, tk: a.tk * k, pd: a.pd * k, dint: a.dint * k });
    score(lines, 0);
  }
  const peakOf = (id: string) => {
    const z = (best.get(id) ?? []).sort((a, b) => b - a).slice(0, 3);
    return (z.reduce((t, v) => t + v, 0) + 0) / 3; // fewer than three good seasons: the missing ones count as average
  };
  // Quarterbacks are ordered by 45% the last three seasons (this one counts most) and 55% track record
  // (best five seasons of the last nine, older ones fading). Everyone who's a starter keeps the same
  // set of ratings; only who gets which changes.
  {
    const list = (byPos.get("QB") ?? []).filter((c) => c.share >= 0.45);
    const scored = list
      .map((c) => {
        const id = c.r.gsis_id as string;
        let sum = 0;
        let w = 0;
        for (const [ago, k] of [[2, 0.6], [1, 1], [0, 2.5]] as const) {
          const v = qbYears.get(ago)?.get(id);
          if (v != null) [sum, w] = [sum + v * k, w + k];
        }
        const zs: number[] = [];
        for (const [ago, year] of qbYears) {
          const v = year.get(id);
          if (v != null) zs.push(v * 0.94 ** ago);
        }
        if (!w && !zs.length) return null;
        const recent = w ? (sum / w) * (w / (w + 0.8)) : 0;
        const peak = zs.sort((a, b) => b - a).slice(0, 5).reduce((t, v) => t + v, 0) / 5;
        return { c, f: 0.45 * recent + 0.55 * peak - (c.age >= 36 ? 0.08 * (c.age - 35) : 0) };
      })
      .filter((x): x is { c: Cand; f: number } => !!x)
      .sort((a, b) => b.f - a.f);
    const qs = scored.map((x) => x.c.q).sort((a, b) => b - a);
    scored.forEach((x, i) => (x.c.q = qs[i] as number));
    console.log(`track record: QB order ${scored.slice(0, 12).map((x) => `${x.c.r.full_name} ${x.f.toFixed(2)}`).join(", ")}`);
  }
  for (const [pos, list] of byPos) {
    if (pos === "QB") continue;
    const peaks = list.map((c) => peakOf(c.r.gsis_id as string));
    const qs = list.map((c) => c.q);
    let lifted = 0;
    list.forEach((c, i) => {
      if (!best.has(c.r.gsis_id as string)) return;
      // Compare like with like: his track-record rank becomes the rating a player of that rank has today.
      const sortedQ = [...qs].sort((a, b) => a - b);
      const asQ = sortedQ[Math.min(sortedQ.length - 1, Math.floor(pct(peaks, peaks[i] as number) * sortedQ.length))] as number;
      let w = pos === "QB" ? 0.55 : 0.32;
      if (c.age >= 34) w *= 0.5;
      else if (c.age >= 32) w *= 0.75;
      if (c.share < 0.5) w *= 0.5;
      const q = (1 - w) * c.q + w * asQ;
      if (q > c.q) {
        c.q = q;
        lifted++;
      }
    });
    if (lifted) console.log(`track record: ${pos} lifted ${lifted}`);
  }
}

// ---------- attribute leanings ----------
function zOf(list: Cand[], f: (c: Cand) => number | null) {
  const vals = list.map(f).filter((v): v is number => v != null && Number.isFinite(v));
  const mean = vals.reduce((t, v) => t + v, 0) / Math.max(1, vals.length);
  const sd = Math.sqrt(vals.reduce((t, v) => t + (v - mean) ** 2, 0) / Math.max(1, vals.length)) || 1;
  return (c: Cand) => {
    const v = f(c);
    return v == null || !Number.isFinite(v) ? 0 : Math.max(-2, Math.min(2, (v - mean) / sd));
  };
}
const ratio = (a: number, b: number, min: number) => (b >= min ? a / b : null);

function leansFor(pos: Pos, list: Cand[]) {
  const L: Partial<Record<AttrKey, (c: Cand) => number>> = {};
  const g = (c: Cand) => Math.max(1, c.agg.g / CUR_W);
  switch (pos) {
    case "QB":
      L.ths = zOf(list, (c) => ratio(c.agg.cmp, c.agg.att, 80));
      L.thm = zOf(list, (c) => ratio(c.agg.pepa, c.agg.att, 80));
      L.thd = zOf(list, (c) => ratio(c.agg.p20, c.agg.att, 80));
      L.thp = zOf(list, (c) => ratio(c.agg.air, c.agg.att, 80));
      L.tup = zOf(list, (c) => { const v = ratio(c.agg.sk, c.agg.att + c.agg.sk, 80); return v == null ? null : -v; });
      L.awr = zOf(list, (c) => { const v = ratio(c.agg.int, c.agg.att, 80); return v == null ? null : -v; });
      L.elu = zOf(list, (c) => c.agg.ryd / g(c));
      L.tor = zOf(list, (c) => c.agg.ryd / g(c));
      break;
    case "RB":
      L.elu = zOf(list, (c) => ratio(c.agg.ryd, c.agg.car, 40));
      L.vis = zOf(list, (c) => ratio(c.agg.repa, c.agg.car, 40));
      L.pow = zOf(list, (c) => num(c.r.weight));
      L.str = zOf(list, (c) => num(c.r.weight));
      L.cth = zOf(list, (c) => ratio(c.agg.rec, c.agg.tgt, 12));
      L.bsc = zOf(list, (c) => { const v = ratio(c.agg.fum, c.agg.car + c.agg.rec, 50); return v == null ? null : -v; });
      L.yac = zOf(list, (c) => ratio(c.agg.yac, c.agg.rec, 10));
      break;
    case "WR":
    case "TE":
      L.cth = zOf(list, (c) => ratio(c.agg.rec, c.agg.tgt, 15));
      L.rte = zOf(list, (c) => ratio(c.agg.wfd, c.agg.tgt, 15));
      L.yac = zOf(list, (c) => ratio(c.agg.yac, c.agg.rec, 10));
      L.cit = zOf(list, (c) => num(c.r.height) + num(c.r.weight) / 40);
      L.rel = zOf(list, (c) => ratio(c.agg.tgt, c.snap.off * 62, 100));
      if (pos === "TE") {
        L.rbk = zOf(list, (c) => c.share - (ratio(c.agg.tgt, c.snap.off * 62, 50) ?? 0) * 3);
        L.pbk = L.rbk;
        L.str = zOf(list, (c) => num(c.r.weight));
      }
      break;
    case "OT":
    case "IOL":
      L.str = zOf(list, (c) => num(combine.get(pfrOf(c.r))?.bench) || null);
      L.rbk = zOf(list, (c) => num(c.r.weight));
      break;
    case "EDGE":
    case "IDL":
      L.prp = zOf(list, (c) => num(c.r.weight));
      L.prf = zOf(list, (c) => ratio(c.agg.sacks + 0.5 * c.agg.qbh, c.snap.def * 62, 150));
      L.rsh = zOf(list, (c) => ratio(c.agg.tfl, c.snap.def * 62, 150));
      L.tak = zOf(list, (c) => ratio(c.agg.tk, c.snap.def * 62, 150));
      L.str = zOf(list, (c) => num(combine.get(pfrOf(c.r))?.bench) || num(c.r.weight) / 10);
      break;
    case "LB":
      L.tak = zOf(list, (c) => ratio(c.agg.tk, c.snap.def * 62, 150));
      L.zon = zOf(list, (c) => ratio(c.agg.pd + 2 * c.agg.dint, c.snap.def * 62, 150));
      L.bli = zOf(list, (c) => ratio(c.agg.sacks + 0.5 * c.agg.qbh, c.snap.def * 62, 150));
      L.rsh = zOf(list, (c) => ratio(c.agg.tfl, c.snap.def * 62, 150));
      L.pur = L.tak;
      break;
    case "CB":
    case "S":
      L.bsk = zOf(list, (c) => ratio(c.agg.dint * 2 + c.agg.pd, c.snap.def * 62, 150));
      L.man = zOf(list, (c) => ratio(c.agg.pd, c.snap.def * 62, 150));
      L.tak = zOf(list, (c) => ratio(c.agg.tk, c.snap.def * 62, 150));
      if (pos === "S") L.zon = L.bsk;
      break;
    case "K":
      L.kac = zOf(list, (c) => ratio(c.agg.fgm, c.agg.fga, 8));
      L.kpw = zOf(list, (c) => (c.agg.fga >= 8 ? c.agg.fgLong + 4 * c.agg.fg50 / Math.max(1, c.agg.g / CUR_W) : null));
      break;
    case "P":
      L.kpw = zOf(list, (c) => ratio(c.agg.pny, c.agg.pn, 15));
      L.kac = zOf(list, (c) => ratio(c.agg.pi20, c.agg.pn, 15));
      break;
  }
  return L;
}

// ---------- the new overalls (OVERALLS.md): RATE2=1 ----------
const RATE2 = !!process.env.RATE2;
const nickOf = new Map(teamAbbrs.map((t) => [t, teamCsv.get(t)?.team_nick ?? ""]));
const rated = RATE2 ? rate2(cands.map((c) => ({ id: c.r.gsis_id as string, name: c.r.full_name as string, pos: c.pos, team: c.r.team as string, nick: nickOf.get(c.r.team as string) ?? "", pfr: pfrOf(c.r), age: c.age, exp: c.exp, pick: c.pick, status: c.r.status as string })), RAW, import.meta.dirname) : null;

if (rated && process.env.RATE2_WHY) writeFileSync(process.env.RATE2_WHY, JSON.stringify(Object.fromEntries(rated)));

// ---------- build players ----------
const players: Player[] = [];
for (const [pos, list] of byPos) {
  const leans = leansFor(pos, list);
  const ordered = [...list].sort((a, b) => b.q - a.q);
  ordered.forEach((c, rank) => {
    const id = c.r.gsis_id;
    const seed = hashId(id);
    const target = rated?.get(id)?.ovr ?? Math.round(rankToOvr(pos, rank));
    const comb = combine.get(pfrOf(c.r));
    const fixed: Partial<Record<AttrKey, number>> = {};
    const forty = num(comb?.forty);
    const agePenalty = Math.max(0, c.age - 27) * 1.3;
    if (pos !== "K" && pos !== "P") {
      fixed.spd = clampRating((forty ? speedFromForty(forty) : DEFAULT_SPEED[pos] + (target - 74) * 0.15) - agePenalty);
      const cone = num(comb?.cone);
      if (cone) fixed.agi = clampRating(95 - (cone - 6.6) * 26 - agePenalty * 0.8);
    }
    const lean: Partial<Record<AttrKey, number>> = {};
    for (const [k, f] of Object.entries(leans) as [AttrKey, (c: Cand) => number][]) lean[k] = f(c);
    if (fixed.spd != null) lean.acc = (fixed.spd - DEFAULT_SPEED[pos]) / 8;
    let a = buildAttrs(pos, target, { fixed, lean }, seed);
    // Measured speed can hold the sum off the new number; aim past it until it lands.
    for (let i = 0, goal = target; rated && i < 6 && ovrFrom(pos, a) !== target; i++) a = buildAttrs(pos, (goal += target - ovrFrom(pos, a)), { fixed, lean }, seed);
    const ovr = ovrFrom(pos, a);
    const { pot, dev } = potentialFor(ovr, c.age, c.pick, seed);
    const st = c.r.status === "FA" ? "fa" : c.r.status === "DEV" ? "ps" : c.r.status === "RES" ? "ir" : "act";
    players.push({
      id,
      n: c.r.full_name,
      p: pos,
      t: teamIdx.get(c.r.team) ?? -1,
      j: c.r.jersey_number ?? "",
      age: c.age,
      ht: num(c.r.height),
      wt: num(c.r.weight),
      col: (c.r.college || c.bio?.college_name || "").split(";")[0]?.trim() ?? "",
      exp: c.exp,
      dy: num(c.bio?.draft_year) || (c.pick ? num(c.r.entry_year) : 0),
      dr: c.round,
      dp: c.pick,
      h: c.r.headshot_url || "",
      e: c.r.espn_id || "",
      ovr,
      pot,
      dev,
      arch: archetypeFor(pos, a),
      a,
      st,
      ...(st === "ir" ? { inj: { t: "Injured reserve", w: 99, at: 0 } } : {}),
    });
  });
}

// Potential 99 only for a handful.
if (RATE2) players.filter((p) => p.pot >= 98).sort((a, b) => b.ovr - a.ovr || a.age - b.age).slice(5).forEach((p) => (p.pot = Math.max(p.ovr, 97)));

// ---------- contracts ----------
const otc = readFileSync(join(import.meta.dirname, "contracts-otc.txt"), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => {
    const [pos, name, nick, apy, total, guar, fa] = l.split("|");
    return { pos: pos ?? "", name: name ?? "", nick: nick ?? "", apy: num(apy) / 1000, total: num(total) / 1000, guar: num(guar) / 1000, fa: num(fa) };
  });
const FIRST_ALIAS: Record<string, string> = { patrick: "pat", tariq: "riq", justin: "nnamdi", kenneth: "kenny", joshua: "josh" };
const nameKey = (n: string) => n.toLowerCase().replace(/^(\w+)/, (f) => FIRST_ALIAS[f] ?? f).replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "").replace(/[^a-z]/g, "");
const nickToTeam = new Map(teams.map((t, i) => [t.nick, i]));
const byNameTeam = new Map(players.filter((p) => p.t >= 0).map((p) => [`${nameKey(p.n)}|${p.t}`, p]));
const byName = new Map<string, Player[]>();
for (const p of players) byName.set(nameKey(p.n), [...(byName.get(nameKey(p.n)) ?? []), p]);
const unmatched: string[] = [];
const realIds = new Set<string>();
for (const o of otc) {
  const t = nickToTeam.get(o.nick);
  let p = t != null ? byNameTeam.get(`${nameKey(o.name)}|${t}`) : undefined;
  if (!p) {
    // Traded or signed elsewhere since the page updated: only take a unique name match.
    const list = byName.get(nameKey(o.name)) ?? [];
    if (list.length === 1) p = list[0];
  }
  if (!p || p.st === "fa") {
    unmatched.push(`${o.pos} ${o.name} (${o.nick})`);
    continue;
  }
  const years = Math.max(1, Math.round(o.total / Math.max(1, o.apy)));
  const left = Math.max(1, Math.min(years, o.fa - SEASON));
  const signed = SEASON - (years - left);
  p.k = buildDeal({ apy: o.apy, years, guaranteed: o.guar, signedSeason: signed, fromSeason: SEASON, minBase: minSalary(p.exp), rookie: p.exp <= 3 && p.dp > 0 && o.apy < 16_000, real: true });
  realIds.add(p.id);
}
// Everyone else on a 53, IR or practice squad gets an app-made deal.
const rand = (id: string, salt: string) => (hashId(`${id}:${salt}`) % 10000) / 10000;
for (const p of players) {
  if (p.st === "fa" || realIds.has(p.id)) continue;
  if (p.st === "ps") {
    p.k = { s: SEASON, base: [PS_PAY], pro: [0], gtd: [0] };
    continue;
  }
  const drafted = p.dp > 0 && p.dy >= SEASON - 3;
  if (drafted && p.exp <= 3) {
    const apy = rookieApy(p.dp);
    const left = Math.max(1, 4 - p.exp);
    const guar = p.dr === 1 ? apy * 4 : p.dr === 2 ? apy * 4 * 0.5 : apy * 4 * 0.15;
    p.k = buildDeal({ apy, years: 4, guaranteed: guar, signedSeason: SEASON - (4 - left), fromSeason: SEASON, minBase: minSalary(0), bonusShare: 0.9, rookie: true });
    continue;
  }
  if (p.exp <= 2) {
    p.k = { s: SEASON, base: Array.from({ length: 1 + Math.floor(rand(p.id, "y") * 2) }, (_, i) => minSalary(p.exp + i)), pro: [0, 0], gtd: [0, 0] };
    p.k.pro = p.k.base.map(() => 0);
    p.k.gtd = p.k.base.map(() => 0);
    continue;
  }
  // Veterans: signed earlier at roughly today's market for their level, give or take.
  const apy = Math.round(marketApy(p.p, p.ovr, p.age, p.exp) * (0.75 + 0.45 * rand(p.id, "m")));
  const maxLeft = p.age >= 32 ? 1 : p.age >= 30 ? 2 : 4;
  const left = 1 + Math.floor(rand(p.id, "l") * maxLeft);
  const years = Math.min(5, left + Math.floor(rand(p.id, "s") * 3));
  const gShare = apy > 8_000 ? 0.45 : apy > 3_000 ? 0.25 : 0.05;
  p.k = buildDeal({ apy, years, guaranteed: apy * years * gShare, signedSeason: SEASON - (years - left), fromSeason: SEASON, minBase: minSalary(p.exp) });
}
// Teams' budgets: app-made veteran deals are scaled per team (35%–125%) so payroll lands near the cap
// with real-looking room; anything still over is carried-over space (real teams roll unused room forward).
const isModelVet = (p: Player) => !!p.k && !p.k.real && !p.k.rk && p.st !== "ps" && p.st !== "fa" && p.exp > 2;
const capCarry = teams.map((_, t) => {
  const roster = players.filter((p) => p.t === t);
  const room = 3_000 + Math.round(rand(String(t), "room") * 22_000);
  const fixed = roster.filter((p) => !isModelVet(p)).reduce((sum, p) => sum + (p.st === "ps" ? PS_PAY : capHit(p.k, SEASON)), 0);
  const model = roster.filter(isModelVet).reduce((sum, p) => sum + capHit(p.k, SEASON), 0);
  const f = model > 0 ? Math.max(0.35, Math.min(1.25, (CAP_2026 - room - fixed) / model)) : 1;
  for (const p of roster.filter(isModelVet)) {
    const c = p.k as NonNullable<Player["k"]>;
    const min = minSalary(p.exp);
    c.base = c.base.map((b) => Math.max(min, Math.round(b * f)));
    c.pro = c.pro.map((x) => Math.round(x * f));
    c.gtd = c.gtd.map((g, i) => Math.min(c.base[i] as number, Math.round(g * f)));
  }
  const payroll = roster.reduce((sum, p) => sum + (p.st === "ps" ? PS_PAY : capHit(p.k, SEASON)), 0);
  return Math.max(0, payroll + room - CAP_2026);
});
// ---------- team playbooks from real team stats (last season + this one) ----------
// Offense from each team's own plays; defense from what opponents did against it.
type TeamAgg = { g: number; cmp: number; att: number; py: number; air: number; car: number; ry: number; repa: number; pepa: number; td: number; qbry: number; rbrec: number; sacks: number; lbsacks: number; ints: number; pd: number; tfl: number };
const tz = (): TeamAgg => ({ g: 0, cmp: 0, att: 0, py: 0, air: 0, car: 0, ry: 0, repa: 0, pepa: 0, td: 0, qbry: 0, rbrec: 0, sacks: 0, lbsacks: 0, ints: 0, pd: 0, tfl: 0 });
const offAgg = new Map<string, TeamAgg>();
const defAgg = new Map<string, TeamAgg>();
const games = new Map<string, Set<string>>();
for (const season of [PREV, SEASON]) {
  const w = season === SEASON ? 1 : 0.6;
  for (const r of read(`stats_player_week_${season}.csv`)) {
    if (r["season_type"] !== "REG") continue;
    const team = r["team"] ?? "";
    const opp = r["opponent_team"] ?? "";
    if (!team || !opp) continue;
    const key = `${season}:${r["week"]}`;
    for (const t of [team, opp]) (games.get(t) ?? games.set(t, new Set()).get(t))?.add(key);
    const o = offAgg.get(team) ?? (offAgg.set(team, tz()).get(team) as TeamAgg);
    const d = defAgg.get(opp) ?? (defAgg.set(opp, tz()).get(opp) as TeamAgg);
    const pg = r["position_group"] ?? "";
    for (const a of [o, d]) {
      a.cmp += num(r["completions"]) * w;
      a.att += num(r["attempts"]) * w;
      a.py += num(r["passing_yards"]) * w;
      a.air += num(r["passing_air_yards"]) * w;
      a.pepa += num(r["passing_epa"]) * w;
      a.td += (num(r["passing_tds"]) + num(r["rushing_tds"])) * w;
      if (pg !== "QB") {
        a.car += num(r["carries"]) * w;
        a.ry += num(r["rushing_yards"]) * w;
        a.repa += num(r["rushing_epa"]) * w;
      } else a.qbry += num(r["rushing_yards"]) * w;
      if (pg === "RB") a.rbrec += num(r["receiving_yards"]) * w;
    }
    // The team's own defenders.
    const own = defAgg.get(team) ?? (defAgg.set(team, tz()).get(team) as TeamAgg);
    own.sacks += num(r["def_sacks"]) * w;
    if (pg === "LB" || pg === "DB") own.lbsacks += num(r["def_sacks"]) * w;
    own.ints += num(r["def_interceptions"]) * w;
    own.pd += num(r["def_pass_defended"]) * w;
    own.tfl += num(r["def_tackles_for_loss"]) * w;
  }
}
const teamAbbr = teams.map((t) => t.ab);
const metric = (f: (ab: string) => number) => {
  const xs = teamAbbr.map(f);
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) || 1;
  return xs.map((x) => (x - m) / sd);
};
const grade = (zs: number[]) => zs.map((z) => Math.round(Math.max(55, Math.min(95, 75 + z * 7))));
const O = (ab: string) => offAgg.get(ab) ?? tz();
const Dd = (ab: string) => defAgg.get(ab) ?? tz();
const G = (ab: string) => Math.max(1, games.get(ab)?.size ?? 1);
const blend = (...zs: number[][]) => zs[0]!.map((_, i) => zs.reduce((a, z) => a + (z[i] ?? 0), 0) / zs.length);
const offCols = [
  grade(metric((t) => O(t).repa / Math.max(1, O(t).car))), // inside run
  grade(metric((t) => O(t).ry / Math.max(1, O(t).car))), // outside run
  grade(metric((t) => O(t).cmp / Math.max(1, O(t).att))), // quick game
  grade(metric((t) => O(t).py / Math.max(1, O(t).cmp))), // intermediate
  grade(metric((t) => O(t).air / Math.max(1, O(t).att))), // deep
  grade(blend(metric((t) => O(t).py / Math.max(1, O(t).att)), metric((t) => O(t).ry / G(t)))), // play action
  grade(metric((t) => O(t).rbrec / Math.max(1, O(t).py))), // screens
  grade(metric((t) => O(t).qbry / G(t))), // QB run
  grade(metric((t) => O(t).td / G(t))), // red zone
  grade(metric((t) => O(t).pepa / Math.max(1, O(t).att))), // two-minute
];
const defCols = [
  grade(metric((t) => -(Dd(t).ry / Math.max(1, Dd(t).car)))), // run defense
  grade(metric((t) => Dd(t).sacks / G(t))), // pass rush
  grade(metric((t) => Dd(t).lbsacks / G(t))), // blitz packages
  grade(metric((t) => -(Dd(t).cmp / Math.max(1, Dd(t).att)))), // man coverage
  grade(metric((t) => -(Dd(t).py / Math.max(1, Dd(t).att)))), // zone coverage
  grade(metric((t) => -(Dd(t).td / G(t)))), // red zone
  grade(metric((t) => (Dd(t).ints + Dd(t).pd * 0.25) / G(t))), // disguise
];
const playbooks = teams.map((_, i) => ({ off: offCols.map((c) => c[i] as number), def: defCols.map((c) => c[i] as number) }));

// ---------- real coaching staffs ----------
const coachRows = readFileSync(join(import.meta.dirname, "coaches.txt"), "utf8")
  .split("\n")
  .filter((l) => l && !l.startsWith("#"))
  .map((l) => l.split("|"));
const coaches = teams.map((t) => {
  const r = coachRows.find((x) => x[0] === t.nick);
  if (!r) throw new Error(`no coaches for ${t.nick}`);
  return { hc: { n: r[1] ?? "", y: num(r[2]) }, oc: { n: r[3] ?? "", y: num(r[4]) }, dc: { n: r[5] ?? "", y: num(r[6]) } };
});

// ---------- real draft prospects (public big boards; names, schools and sizes only) ----------
const PROSPECT_POS: Record<string, Pos> = { QB: "QB", RB: "RB", WR: "WR", WRS: "WR", TE: "TE", OT: "OT", IOL: "IOL", OG: "IOL", OC: "IOL", C: "IOL", OL: "IOL", EDGE: "EDGE", DE: "EDGE", DL: "IDL", DL1T: "IDL", DL3T: "IDL", DT: "IDL", IDL: "IDL", DL5T: "IDL", LB: "LB", ILB: "LB", OLB: "LB", CB: "CB", CBN: "CB", DB: "CB", S: "S" };
const inches = (h: string) => {
  const m = /(\d+)'(\d+)/.exec(h);
  return m ? Number(m[1]) * 12 + Number(m[2]) : 0;
};
const prospects: Record<string, RebuildPack["prospects"][string]> = {};
for (const year of [2027, 2028]) {
  const file = join(import.meta.dirname, `prospects-${year}.txt`);
  prospects[String(year)] = readFileSync(file, "utf8")
    .split("\n")
    .filter((l) => l && !l.startsWith("#"))
    .flatMap((l) => {
      const [rk, n, pos, col, ht, wt] = l.split("|");
      let p = PROSPECT_POS[(pos ?? "").toUpperCase()];
      if (!p || !n) return [];
      const h = inches(ht ?? "");
      const w = num(wt);
      // Five-technique ends and light linemen play on the edge; tall interior linemen at tackle.
      if (pos === "DL5T" && w && w < 285) p = "EDGE";
      if (pos === "OL" && h >= 78) p = "OT";
      return [{ rk: num(rk), n: n.trim(), p, col: (col ?? "").trim(), ht: h, wt: w }];
    });
}
console.log(`prospects: ${Object.entries(prospects).map(([y, l]) => `${y} ${l.length}`).join(", ")}`);
console.log(`contracts: ${realIds.size} real, ${unmatched.length} not matched; ${faCount} free agents`);
if (unmatched.length) console.log("not matched:", unmatched.join("; "));

// ---------- this season's real stats ----------
const stats: Record<string, StatLine> = {};
const ids = new Set(players.map((p) => p.id));
for (const [id, a] of thisSeason) {
  if (!ids.has(id)) continue;
  const line: StatLine = {};
  const put = (k: keyof StatLine, v: number) => {
    const r = Math.round(v);
    if (r) line[k] = r;
  };
  put("gp", a.g);
  put("pc", a.cmp); put("pa", a.att); put("py", a.pyd); put("ptd", a.ptd); put("int", a.int); put("sk", a.sk);
  put("ra", a.car); put("ry", a.ryd); put("rtd", a.rtd); put("fum", a.fum);
  put("tg", a.tgt); put("rc", a.rec); put("wy", a.wyd); put("wtd", a.wtd);
  put("tk", a.tk); put("tfl", a.tfl); put("dint", a.dint); put("pd", a.pd); put("ff", a.ff);
  if (a.sacks) line.sks = Math.round(a.sacks * 2) / 2;
  put("fgm", a.fgm); put("fga", a.fga); put("fgl", a.fgLong); put("xpm", a.xpm); put("xpa", a.xpa);
  put("pn", a.pn); put("pny", a.pny); put("pi20", a.pi20);
  stats[id] = line;
}

// ---------- real career totals before this season (regular season, 2004 on: every current player's whole career) ----------
const career: Record<string, StatLine> = {};
for (let y = 2004; y < SEASON; y++) {
  let rows: Record<string, string>[];
  try {
    rows = read(`stats_player_reg_${y}.csv`);
  } catch {
    console.log(`career: no file for ${y}`);
    continue;
  }
  for (const r of rows) {
    if (!ids.has(r.player_id ?? "") || r.season_type !== "REG") continue;
    const c = (career[r.player_id as string] ??= {});
    const add = (k: keyof StatLine, v: number) => {
      if (v) (c[k] as number) = ((c[k] as number | undefined) ?? 0) + v;
    };
    add("gp", num(r.games));
    add("pc", num(r.completions)); add("pa", num(r.attempts)); add("py", num(r.passing_yards)); add("ptd", num(r.passing_tds)); add("int", num(r.passing_interceptions ?? r.interceptions));
    add("ra", num(r.carries)); add("ry", num(r.rushing_yards)); add("rtd", num(r.rushing_tds));
    add("rc", num(r.receptions)); add("wy", num(r.receiving_yards)); add("wtd", num(r.receiving_tds));
    add("tk", num(r.def_tackles_solo) + num(r.def_tackle_assists)); add("sks", num(r.def_sacks)); add("dint", num(r.def_interceptions)); add("ff", num(r.def_fumbles_forced));
    add("fgm", num(r.fg_made)); add("fga", num(r.fg_att)); add("xpm", num(r.pat_made));
    if (num(r.fg_long) > (c.fgl ?? 0)) c.fgl = num(r.fg_long);
  }
}
for (const c of Object.values(career)) if (c.sks) c.sks = Math.round(c.sks * 2) / 2;
console.log(`career: ${Object.keys(career).length} players with real stats before ${SEASON}`);

// ---------- schedule ----------
const schedule: ScheduledGame[] = read("games.csv")
  .filter((g) => num(g.season) === SEASON && g.game_type === "REG")
  .map((g) => {
    const h = teamIdx.get(g.home_team);
    const a = teamIdx.get(g.away_team);
    if (h == null || a == null) throw new Error(`Unknown team in ${g.game_id}`);
    const played = g.home_score !== "" && g.home_score !== "NA";
    const game: ScheduledGame = { id: g.game_id, week: num(g.week), h, a };
    if (played) {
      game.hs = num(g.home_score);
      game.as = num(g.away_score);
      game.real = true;
      if (g.overtime === "1") game.ot = true;
    }
    return game;
  })
  .sort((x, y) => x.week - y.week || x.id.localeCompare(y.id));
// The first week with any unplayed game is where a save starts; games of that
// week that were already played (Thursday night) keep their real score.
const firstOpen = Math.min(...schedule.filter((g) => !g.real).map((g) => g.week));

const pack: RebuildPack = {
  v: RATE2 ? 8 : REBUILD_PACK_VERSION,
  built: new Date().toISOString().slice(0, 10),
  season: SEASON,
  week: Number.isFinite(firstOpen) ? firstOpen : 19,
  credit: "Rosters, stats and schedules: nflverse (CC BY 4.0 data releases). Ratings are BB Sports' own.",
  teams,
  players: players.sort((a, b) => a.t - b.t || a.p.localeCompare(b.p) || b.ovr - a.ovr),
  schedule,
  stats,
  cap: CAP_2026,
  capCarry,
  prospects,
  playbooks,
  coaches,
  career,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(pack));
console.log(`wrote ${OUT}: ${teams.length} teams, ${players.length} players, ${schedule.length} games, starts week ${pack.week}`);
for (const pos of ["QB", "RB", "WR", "TE", "OT", "IOL", "EDGE", "IDL", "LB", "CB", "S", "K", "P"] as Pos[]) {
  const top = players.filter((p) => p.p === pos).sort((a, b) => b.ovr - a.ovr).slice(0, 12);
  console.log(pos.padEnd(4), top.map((p) => `${p.n} ${p.ovr}`).join(", "));
}
