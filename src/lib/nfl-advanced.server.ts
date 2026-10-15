/**
 * Weekly advanced NFL stats from the public nflverse release (EPA, CPOE,
 * target/air-yards share, WOPR, explosive plays). Players are matched by ESPN
 * id through nflverse's id crosswalk — never by name.
 */

const BASE = "https://github.com/nflverse/nflverse-data/releases/download";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** Minimal quote-aware CSV parser. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() ?? [];
  return rows
    .filter((r) => r.length > 1)
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
}

const num = (v: string | undefined) => {
  const n = Number(v);
  return v === undefined || v === "" || v === "NA" || !Number.isFinite(n) ? null : n;
};

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 BBSports" } });
  if (!res.ok) throw new Error(`nflverse ${res.status} ${url}`);
  return res.text();
}

/** Import every regular-season week of a season. Safe to re-run. */
export async function importNflAdvanced(season: number): Promise<{ saved: number; unmatched: number; ngs: number }> {
  const db = await admin();
  const [weekCsv, playersCsv] = await Promise.all([
    fetchText(`${BASE}/stats_player/stats_player_week_${season}.csv`),
    fetchText(`${BASE}/players/players.csv`),
  ]);
  const espnByGsis = new Map<string, string>();
  for (const p of parseCsv(playersCsv)) if (p["gsis_id"] && p["espn_id"]) espnByGsis.set(p["gsis_id"], p["espn_id"]);

  const ours = new Map<string, string>();
  for (let page = 0; page < 10; page += 1) {
    const { data } = await db
      .from("nfl_players")
      .select("id, espn_id")
      .not("espn_id", "is", null)
      .range(page * 1000, page * 1000 + 999);
    for (const r of data ?? []) if (r.espn_id) ours.set(String(r.espn_id), r.id);
    if ((data ?? []).length < 1000) break;
  }

  let unmatched = 0;
  const rows = [];
  for (const r of parseCsv(weekCsv)) {
    if (r["season_type"] !== "REG") continue;
    const espn = espnByGsis.get(r["player_id"] ?? "");
    const id = espn ? ours.get(espn) : undefined;
    if (!id) {
      unmatched += 1;
      continue;
    }
    const explosive =
      (num(r["rushing_10"]) ?? 0) + (num(r["receiving_10"]) ?? 0);
    rows.push({
      player_id: id,
      season,
      week: Number(r["week"]),
      team: r["team"] || null,
      opponent: r["opponent_team"] || null,
      attempts: num(r["attempts"]) ?? 0,
      carries: num(r["carries"]) ?? 0,
      targets: num(r["targets"]) ?? 0,
      receptions: num(r["receptions"]) ?? 0,
      rush_tds: num(r["rushing_tds"]) ?? 0,
      rec_tds: num(r["receiving_tds"]) ?? 0,
      target_share: num(r["target_share"]),
      air_yards_share: num(r["air_yards_share"]),
      wopr: num(r["wopr"]),
      pass_epa: num(r["passing_epa"]),
      rush_epa: num(r["rushing_epa"]),
      rec_epa: num(r["receiving_epa"]),
      cpoe: num(r["passing_cpoe"]),
      explosive,
      fantasy_ppr: num(r["fantasy_points_ppr"]),
      // Sleeper-style keys so league scoring can be applied when our own
      // official row for the week is missing.
      stats_json: {
        gp: 1,
        pass_att: num(r["attempts"]) ?? 0,
        pass_cmp: num(r["completions"]) ?? 0,
        pass_yd: num(r["passing_yards"]) ?? 0,
        pass_td: num(r["passing_tds"]) ?? 0,
        pass_int: num(r["passing_interceptions"]) ?? 0,
        rush_att: num(r["carries"]) ?? 0,
        rush_yd: num(r["rushing_yards"]) ?? 0,
        rush_td: num(r["rushing_tds"]) ?? 0,
        rec_tgt: num(r["targets"]) ?? 0,
        rec: num(r["receptions"]) ?? 0,
        rec_yd: num(r["receiving_yards"]) ?? 0,
        rec_td: num(r["receiving_tds"]) ?? 0,
        fum_lost: num(r["fumbles_lost_total"]) ?? 0,
      },
      updated_at: new Date().toISOString(),
    });
  }
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("nfl_advanced_weekly").upsert(rows.slice(i, i + 500) as never, {
      onConflict: "player_id,season,week",
    });
    if (error) throw new Error(error.message);
  }
  const ngs = await importNextGenStats(season, espnByGsis, ours).catch((err) => {
    console.error("[ngs] import failed", err);
    return 0;
  });
  return { saved: rows.length, unmatched, ngs };
}

async function fetchGzCsv(url: string): Promise<Record<string, string>[]> {
  const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0 BBSports" } });
  if (!res.ok || !res.body) throw new Error(`ngs ${res.status} ${url}`);
  const text = await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).text();
  return parseCsv(text);
}

/**
 * Next Gen Stats season-to-date lines (week 0 rows): receiver separation,
 * cushion and YAC over expected, rusher yards over expected, QB time to throw.
 * Matched by gsis id → ESPN id, never by name.
 */
export async function importNextGenStats(
  season: number,
  espnByGsis: Map<string, string>,
  ours: Map<string, string>,
): Promise<number> {
  const base = `${BASE}/nextgen_stats`;
  const [rec, rush, pass] = await Promise.all([
    fetchGzCsv(`${base}/ngs_receiving.csv.gz`),
    fetchGzCsv(`${base}/ngs_rushing.csv.gz`),
    fetchGzCsv(`${base}/ngs_passing.csv.gz`),
  ]);
  const byId = new Map<string, Record<string, unknown>>();
  const row = (r: Record<string, string>) => {
    if (r["season"] !== String(season) || r["season_type"] !== "REG" || r["week"] !== "0") return null;
    const espn = espnByGsis.get(r["player_gsis_id"] ?? "");
    const id = espn ? ours.get(espn) : undefined;
    if (!id) return null;
    const cur = byId.get(id) ?? { player_id: id, season, position: r["player_position"] || null, team: r["team_abbr"] || null };
    byId.set(id, cur);
    return cur;
  };
  for (const r of rec) {
    const o = row(r);
    if (!o) continue;
    o["targets"] = num(r["targets"]);
    o["avg_separation"] = num(r["avg_separation"]);
    o["avg_cushion"] = num(r["avg_cushion"]);
    o["yac_over_expected"] = num(r["avg_yac_above_expectation"]);
  }
  for (const r of rush) {
    const o = row(r);
    if (!o) continue;
    o["rush_attempts"] = num(r["rush_attempts"]);
    o["ryoe_per_att"] = num(r["rush_yards_over_expected_per_att"]);
  }
  for (const r of pass) {
    const o = row(r);
    if (!o) continue;
    o["pass_attempts"] = num(r["attempts"]);
    o["time_to_throw"] = num(r["avg_time_to_throw"]);
    o["aggressiveness"] = num(r["aggressiveness"]);
    o["cpoe"] = num(r["completion_percentage_above_expectation"]);
  }
  const rows = [...byId.values()].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  const db = await admin();
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("nfl_ngs_season").upsert(rows.slice(i, i + 500) as never, { onConflict: "player_id,season" });
    if (error) throw new Error(error.message);
  }
  return rows.length;
}
