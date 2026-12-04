/**
 * PFF Developer API (PFF Pro). Weekly league-wide reports are pulled into
 * pff_weekly (per player) and pff_team_weekly (snap-weighted unit grades), then
 * folded into one compact per-season blob (pff_season_cache) that Player
 * Trends and the projection engine read. NFL players link by PFF id → ESPN id
 * through the nflverse player map, never by name. Budget: 100 reads/min per
 * account, so only the background job calls PFF — never a page view.
 */
import { pagedQuery } from "@/lib/paged-read";
import { canonicalTeamCode } from "./nfl-team-codes";
import type { Json } from "@/integrations/supabase/types";
import type { PffSeason, PffWeek, PffTeamWeek } from "./pff-model";

const API = "https://api.pff.com";
type Row = Record<string, unknown>;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function pff(path: string, q: Record<string, string | number>): Promise<Row[]> {
  const key = process.env["PFF_API_KEY"];
  if (!key) throw new Error("PFF_API_KEY is not configured");
  const url = new URL(path, API);
  for (const [k, v] of Object.entries(q)) url.searchParams.set(k, String(v));
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, accept: "application/json" }, signal: AbortSignal.timeout(30_000) });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, (Number(res.headers.get("retry-after")) || 15) * 1000)); continue; }
    if (!res.ok) throw new Error(`PFF ${res.status} ${path}: ${(await res.text()).slice(0, 200)}`);
    const body = (await res.json()) as Record<string, unknown>;
    const list = Object.values(body).find(Array.isArray);
    return (list ?? []) as Row[];
  }
  throw new Error(`PFF rate limited on ${path}`);
}

const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
const team = (league: string, t: unknown) => (league === "nfl" ? canonicalTeamCode(String(t ?? "")) : String(t ?? ""));

/** Numeric fields of a row under a prefix; null/strings dropped. */
function numeric(prefix: string, r: Row, only?: string[]) {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(r)) {
    if (only && !only.includes(k)) continue;
    if (["player_id", "franchise_id", "jersey_number", "draft_season", "eligible_season"].includes(k)) continue;
    const x = n(v);
    if (x != null) out[`${prefix}${k}`] = x;
  }
  return out;
}

const PRESSURE_KEEP = ["pressure_dropbacks_percent", "blitz_dropbacks_percent", "pressure_grades_pass", "blitz_grades_pass", "no_pressure_grades_pass", "pressure_ypa", "blitz_ypa", "pressure_twp_rate"];

async function pffEspnMap(): Promise<Map<string, string>> {
  const res = await fetch("https://github.com/nflverse/nflverse-data/releases/download/players/players.csv", { headers: { "user-agent": "curl/8.5.0" } });
  if (!res.ok) throw new Error(`nflverse players ${res.status}`);
  const lines = (await res.text()).split("\n");
  const h = lines[0]!.split(",");
  const iP = h.indexOf("pff_id"), iE = h.indexOf("espn_id");
  const map = new Map<string, string>();
  for (const l of lines.slice(1)) {
    const f = l.split(",");
    if (f[iP] && f[iE]) map.set(f[iP]!, f[iE]!);
  }
  return map;
}

/** Import one league-week from every fantasy-relevant PFF report. */
/**
 * One college week's players read and returned, nothing stored: for the prospect grade's
 * back-test on past seasons, which only needs a few columns and would otherwise fill
 * pff_weekly with hundreds of thousands of rows. `keep` limits the columns returned.
 */
export async function fetchCollegeWeek(season: number, week: number, keep: Set<string>): Promise<{ pffId: number; name: string; position: string; team: string; stats: Record<string, number> }[]> {
  const q = { league: "ncaa", season, week };
  const [rec, rush, pass, pblk, rblk, prush, rdef, cov] = await Promise.all([
    pff("/v1/facet/receiving/summary", q), pff("/v1/facet/rushing/summary", q), pff("/v1/facet/passing/summary", q),
    pff("/v1/facet/offense/pass_blocking", q), pff("/v1/facet/offense/run_blocking", q),
    pff("/v1/facet/defense/pass_rush", q), pff("/v1/facet/defense/run", q), pff("/v1/facet/defense/coverage", q),
  ]);
  const players = new Map<number, { pffId: number; name: string; position: string; team: string; stats: Record<string, number> }>();
  const add = (rows: Row[], prefix: string) => {
    for (const r of rows) {
      const id = n(r["player_id"]);
      if (id == null) continue;
      const cur = players.get(id) ?? { pffId: id, name: String(r["player"] ?? ""), position: String(r["position"] ?? ""), team: String(r["team_name"] ?? ""), stats: {} };
      for (const [k, v] of Object.entries(numeric(prefix, r))) if (keep.has(k)) cur.stats[k] = v;
      players.set(id, cur);
    }
  };
  add(rec, "rec_"); add(rush, "rush_"); add(pass, "pass_"); add(prush, "prsh_"); add(rdef, "rdef_"); add(cov, "cov_"); add(pblk, "pblk_"); add(rblk, "rblk_");
  return [...players.values()].filter((p) => Object.keys(p.stats).length > 0);
}

export async function importPffWeek(league: "nfl" | "ncaa", season: number, week: number, espnByPff?: Map<string, string>) {
  const q = { league, season, week };
  const [rec, rush, pass, press, pblk, rblk, prush, rdef, cov] = await Promise.all([
    pff("/v1/facet/receiving/summary", q), pff("/v1/facet/rushing/summary", q), pff("/v1/facet/passing/summary", q),
    pff("/v1/facet/passing/pressure", q), pff("/v1/facet/offense/pass_blocking", q), pff("/v1/facet/offense/run_blocking", q),
    pff("/v1/facet/defense/pass_rush", q), pff("/v1/facet/defense/run", q), pff("/v1/facet/defense/coverage", q),
  ]);
  const players = new Map<number, { name: string; pos: string; team: string; stats: Record<string, number> }>();
  const add = (rows: Row[], prefix: string, only?: string[]) => {
    for (const r of rows) {
      const id = n(r["player_id"]);
      if (id == null) continue;
      const cur = players.get(id) ?? { name: String(r["player"] ?? ""), pos: String(r["position"] ?? ""), team: team(league, r["team_name"]), stats: {} };
      Object.assign(cur.stats, numeric(prefix, r, only));
      players.set(id, cur);
    }
  };
  add(rec, "rec_"); add(rush, "rush_"); add(pass, "pass_"); add(press, "pres_", PRESSURE_KEEP);
  // College only: linemen and defenders as players too (the prospect grade reads them, behind
  // the scenes). The NFL side keeps units only, so its season cache stays the size it was.
  if (league === "ncaa") { add(prush, "prsh_"); add(rdef, "rdef_"); add(cov, "cov_"); add(pblk, "pblk_"); add(rblk, "rblk_"); }

  // Unit grades: snap-weighted sums so later weeks can be combined exactly.
  const teams = new Map<string, Record<string, number>>();
  const unit = (rows: Row[], g: string, s: string, key: string, extra?: [string, string][]) => {
    for (const r of rows) {
      const grade = n(r[g]), snaps = n(r[s]);
      const t = team(league, r["team_name"]);
      if (!t) continue;
      const o = teams.get(t) ?? {};
      if (grade != null && snaps) { o[`${key}G`] = (o[`${key}G`] ?? 0) + grade * snaps; o[`${key}S`] = (o[`${key}S`] ?? 0) + snaps; }
      for (const [col, k] of extra ?? []) { const v = n(r[col]); if (v != null) o[k] = (o[k] ?? 0) + v; }
      teams.set(t, o);
    }
  };
  unit(pblk, "grades_pass_block", "snap_counts_pass_block", "pb", [["pressures_allowed", "prAllowed"], ["sacks_allowed", "sackAllowed"]]);
  unit(rblk, "grades_run_block", "snap_counts_run_block", "rb");
  unit(prush, "grades_pass_rush_defense", "snap_counts_pass_rush", "pr", [["total_pressures", "prGen"], ["pass_rush_wins", "prWins"], ["pass_rush_opp", "prOpp"]]);
  unit(rdef, "grades_run_defense", "snap_counts_run", "rd");
  unit(cov, "grades_coverage_defense", "snap_counts_coverage", "cv");
  for (const r of pass) { const t = team(league, r["team_name"]); const d = n(r["dropbacks"]); if (t && d) { const o = teams.get(t) ?? {}; o["db"] = (o["db"] ?? 0) + d; teams.set(t, o); } }

  const db = await admin();
  const at = new Date().toISOString();
  const rows = [...players.entries()].map(([id, p]) => ({
    league, season, week, pff_id: id, espn_id: espnByPff?.get(String(id)) ?? null,
    player_name: p.name, position: p.pos, team: p.team, stats: p.stats as unknown as NonNullable<Json>, updated_at: at,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("pff_weekly").upsert(rows.slice(i, i + 500), { onConflict: "league,season,week,pff_id" });
    if (error) throw new Error(error.message);
  }
  const trows = [...teams.entries()].map(([t, s]) => ({ league, season, week, team: t, stats: s as unknown as NonNullable<Json>, updated_at: at }));
  if (trows.length) {
    const { error } = await db.from("pff_team_weekly").upsert(trows, { onConflict: "league,season,week,team" });
    if (error) throw new Error(error.message);
  }
  return { players: rows.length, linked: rows.filter((r) => r.espn_id).length, teams: trows.length };
}

/** Compact per-week trend values (rounded) from one stored player-week. */
export function compactWeek(s: Record<string, number>): PffWeek {
  const r1 = (v: number | undefined | null) => (v == null || !Number.isFinite(v) ? undefined : Math.round(v * 100) / 100);
  const routes = s["rec_routes"] ?? s["rush_routes"];
  const tgt = s["rec_targets"] ?? s["rush_targets"];
  const out: Record<keyof PffWeek, number | undefined> = {
    routes: r1(routes), routeRate: r1(s["rec_route_rate"]), yprr: r1(s["rec_yprr"] ?? s["rush_yprr"]),
    tprr: routes && tgt != null ? r1((tgt / routes) * 100) : undefined, tgt: r1(tgt),
    slot: r1(s["rec_slot_rate"]), wide: r1(s["rec_wide_rate"]), inline: r1(s["rec_inline_rate"]),
    grRoute: r1(s["rec_grades_pass_route"] ?? s["rush_grades_pass_route"]), grOff: r1(s["rec_grades_offense"] ?? s["rush_grades_offense"] ?? s["pass_grades_offense"]),
    adotP: r1(s["rec_avg_depth_of_target"]), cRate: r1(s["rec_contested_catch_rate"]), mtfRec: r1(s["rec_avoided_tackles"]),
    yacR: r1(s["rec_yards_after_catch_per_reception"]),
    mtfRush: r1(s["rush_avoided_tackles"]), elusive: r1(s["rush_elusive_rating"]), ycoAtt: r1(s["rush_yco_attempt"]),
    breakaway: r1(s["rush_breakaway_percent"]), grRun: r1(s["rush_grades_run"]), zone: s["rush_attempts"] ? r1(((s["rush_zone_attempts"] ?? 0) / s["rush_attempts"]) * 100) : undefined,
    att: r1(s["rush_attempts"]),
    grPass: r1(s["pass_grades_pass"]), btt: r1(s["pass_btt_rate"]), twp: r1(s["pass_twp_rate"]), ttt: r1(s["pass_avg_time_to_throw"]),
    acc: r1(s["pass_accuracy_percent"]), p2s: r1(s["pass_pressure_to_sack_rate"]), dropbacks: r1(s["pass_dropbacks"]),
    pressPct: r1(s["pres_pressure_dropbacks_percent"]), blitzPct: r1(s["pres_blitz_dropbacks_percent"]), grPress: r1(s["pres_pressure_grades_pass"]),
    scrambles: r1(s["pass_scrambles"] ?? s["rush_scrambles"]),
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as PffWeek;
}

/** Rebuild the season blob from stored weeks (players keyed by ESPN id + our nfl_players id). */
export async function rebuildPffCache(league: "nfl" | "ncaa", season: number): Promise<number> {
  const db = await admin();
  const ours = new Map<string, string>();
  if (league === "nfl") {
    for (let page = 0; page < 10; page++) {
      const { data } = await db.from("nfl_players").select("id, espn_id").not("espn_id", "is", null).range(page * 1000, page * 1000 + 999);
      for (const r of data ?? []) if (r.espn_id) ours.set(String(r.espn_id), r.id);
      if ((data ?? []).length < 1000) break;
    }
  }
  const out: PffSeason = { players: {}, teams: {} };
  for (let page = 0; page < 200; page++) {
    let q = db.from("pff_weekly").select("week, espn_id, position, team, stats").eq("league", league).eq("season", season);
    if (league === "nfl") q = q.not("espn_id", "is", null);
    const { data, error } = await q.order("week").order("pff_id").range(page * 1000, page * 1000 + 999);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) {
      if (!r.espn_id) continue;
      const p = (out.players[r.espn_id] ??= { our: ours.get(r.espn_id), pos: r.position ?? "", team: r.team ?? "", w: {} });
      p.team = r.team ?? p.team;
      p.w[String(r.week)] = compactWeek(r.stats as Record<string, number>);
    }
    if ((data ?? []).length < 1000) break;
  }
  const { data: tw } = await pagedQuery(db.from("pff_team_weekly").select("week, team, stats").eq("league", league).eq("season", season), 5000);
  for (const r of tw ?? []) (out.teams[r.team] ??= {})[String(r.week)] = r.stats as unknown as PffTeamWeek;
  await db.from("pff_season_cache").upsert({ league, season, data: out as unknown as NonNullable<Json>, updated_at: new Date().toISOString() }, { onConflict: "league,season" });
  return Object.keys(out.players).length;
}

export async function readPffSeason(league: "nfl" | "ncaa", season: number): Promise<PffSeason | null> {
  const db = await admin();
  const { data } = await db.from("pff_season_cache").select("data").eq("league", league).eq("season", season).maybeSingle();
  return (data?.data as unknown as PffSeason) ?? null;
}

/**
 * Weekly sync: fill missing finished weeks and always re-pull the latest one
 * (PFF revises grades into midweek). At most `maxWeeks` weeks per call.
 */
export async function syncPff(league: "nfl" | "ncaa", season: number, lastFinished: number, maxWeeks = 3) {
  const db = await admin();
  const { data } = await pagedQuery(db.from("pff_team_weekly").select("week").eq("league", league).eq("season", season), 5000);
  const have = new Set((data ?? []).map((r) => r.week));
  const todo = [lastFinished, ...Array.from({ length: lastFinished }, (_, i) => i + 1).filter((w) => !have.has(w))]
    .filter((w, i, a) => w >= 1 && a.indexOf(w) === i).slice(0, maxWeeks);
  const map = league === "nfl" ? await pffEspnMap() : undefined;
  const weeks: Record<number, unknown> = {};
  for (const w of todo) weeks[w] = await importPffWeek(league, season, w, map);
  const cached = todo.length ? await rebuildPffCache(league, season) : null;
  const remaining = Array.from({ length: lastFinished }, (_, i) => i + 1).filter((w) => !have.has(w) && !todo.includes(w)).length;
  return { league, season, weeks, cached, remaining };
}
