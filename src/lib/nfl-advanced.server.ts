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
export async function importNflAdvanced(season: number): Promise<{ saved: number; unmatched: number }> {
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
  return { saved: rows.length, unmatched };
}
