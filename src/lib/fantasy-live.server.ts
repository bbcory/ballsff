/**
 * Live fantasy stats from the same game feed the Scores section uses.
 *
 * While NFL games are in progress, each game's box score is turned into the
 * fantasy stat keys league scoring reads (stats_json) and written to
 * player_stats with source = 'live'. The slower official feed still runs and
 * takes over once a game has been final for a while, so stat corrections win.
 */
import { stableStringify } from "./write-diff";
import { canonicalTeamCode } from "./nfl-team-codes";
import { espnJson } from "./espn-http.server";
import { liveInjuryFeed } from "./live-injuries";
import { LIVE_INJURY, LIVE_INJURY_KEY } from "./live-projection";

const SUMMARY = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary";
const MIN_INTERVAL_MS = 5_000;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

type Stats = Record<string, number>;

interface BoxCategory {
  name?: string;
  keys?: string[];
  athletes?: Array<{ athlete?: { id?: string; displayName?: string; lastName?: string }; stats?: string[] }>;
}
interface ConversionPlay {
  id?: string;
  text?: string;
  team?: { abbreviation?: string; id?: string };
  start?: { team?: { id?: string } };
  type?: { text?: string };
  valid?: boolean;
}
export interface Summary {
  boxscore?: { players?: Array<{ team?: { abbreviation?: string }; statistics?: BoxCategory[] }>; teams?: Array<{ team?: { abbreviation?: string }; statistics?: Array<{ name?: string; displayValue?: string }> }> };
  header?: { competitions?: Array<{ status?: { type?: { state?: string } }; competitors?: Array<{ homeAway?: string; score?: string; team?: { abbreviation?: string } }> }> };
  scoringPlays?: ConversionPlay[];
  drives?: { previous?: Array<{ plays?: ConversionPlay[] }>; current?: { plays?: ConversionPlay[] } };
}

function num(v: string | undefined) {
  const n = Number(String(v ?? "").replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
}
function pair(v: string | undefined): [number, number] {
  const [a, b] = String(v ?? "").split("/");
  return [num(a), num(b)];
}
function add(s: Stats, key: string, v: number) {
  if (v) s[key] = (s[key] ?? 0) + v;
}

/** Map one game's box score into per-athlete and per-team fantasy stat lines. */
export function boxToFantasyStats(json: Summary) {
  const athletes = new Map<string, Stats>();
  const kickers = new Map<string, { id: string; last: string }[]>();
  const teamDef = new Map<string, Stats>();
  const teamOf = new Map<string, string>();
  const identities: Array<{ id: string; team: string; teamId: string; name: string; role: string }> = [];
  const get = (id: string) => {
    let s = athletes.get(id);
    if (!s) athletes.set(id, (s = {}));
    return s;
  };

  for (const side of json.boxscore?.players ?? []) {
    const team = canonicalTeamCode(side.team?.abbreviation ?? "");
    const def = teamDef.get(team) ?? {};
    teamDef.set(team, def);
    for (const cat of side.statistics ?? []) {
      const keys = cat.keys ?? [];
      const at = (row: string[] | undefined, k: string) => row?.[keys.indexOf(k)];
      for (const a of cat.athletes ?? []) {
        const id = a.athlete?.id;
        if (!id) continue;
        const r = a.stats;
        const s = get(id);
        teamOf.set(id, team);
        identities.push({ id, team, teamId: String((side.team as { id?: string })?.id ?? ""), name: a.athlete?.displayName ?? "", role: cat.name ?? "" });
        switch (cat.name) {
          case "passing": {
            const [cmp, att] = pair(at(r, "completions/passingAttempts"));
            add(s, "pass_cmp", cmp);
            add(s, "pass_att", att);
            add(s, "pass_yd", num(at(r, "passingYards")));
            add(s, "pass_td", num(at(r, "passingTouchdowns")));
            add(s, "pass_int", num(at(r, "interceptions")));
            break;
          }
          case "rushing":
            add(s, "rush_att", num(at(r, "rushingAttempts")));
            add(s, "rush_yd", num(at(r, "rushingYards")));
            add(s, "rush_td", num(at(r, "rushingTouchdowns")));
            break;
          case "receiving":
            add(s, "rec", num(at(r, "receptions")));
            add(s, "rec_yd", num(at(r, "receivingYards")));
            add(s, "rec_td", num(at(r, "receivingTouchdowns")));
            add(s, "rec_tgt", num(at(r, "receivingTargets")));
            break;
          case "fumbles":
            add(s, "fum_lost", num(at(r, "fumblesLost")));
            add(def, "fum_rec", num(at(r, "fumblesRecovered")));
            break;
          case "defensive":
            add(def, "sack", num(at(r, "sacks")));
            add(def, "def_td", num(at(r, "defensiveTouchdowns")));
            break;
          case "interceptions":
            add(def, "def_int", num(at(r, "interceptions")));
            break;
          case "kickReturns":
            add(def, "st_td", num(at(r, "kickReturnTouchdowns")));
            break;
          case "puntReturns":
            add(def, "st_td", num(at(r, "puntReturnTouchdowns")));
            break;
          case "kicking": {
            const [xpm, xpa] = pair(at(r, "extraPointsMade/extraPointAttempts"));
            const [fgm, fga] = pair(at(r, "fieldGoalsMade/fieldGoalAttempts"));
            add(s, "xpm", xpm);
            add(s, "xpmiss", xpa - xpm);
            add(s, "fgm", fgm);
            add(s, "fgmiss", fga - fgm);
            const list = kickers.get(team) ?? [];
            list.push({ id, last: (a.athlete?.lastName ?? a.athlete?.displayName?.split(" ").pop() ?? "").toLowerCase() });
            kickers.set(team, list);
            break;
          }
        }
      }
    }
  }

  // The box-score columns omit conversions. The same summary carries their
  // confirmed outcomes, so supplement only these missing counters. Resolve
  // names inside the scoring team and offensive role, never globally.
  const seen = new Set<string>();
  const plays = [...(json.scoringPlays ?? []), ...(json.drives?.previous ?? []).flatMap((d) => d.plays ?? []), ...(json.drives?.current?.plays ?? [])];
  for (const p of plays) {
    if (p.valid === false) continue;
    const text = p.text ?? "";
    if (!/two[ -]point/i.test(text)) continue;
    const key = p.id ?? text;
    if (seen.has(key)) continue;
    seen.add(key);
    const attempt = text.split(/TWO-POINT CONVERSION ATTEMPT\./i).pop() ?? text;
    if (/fail|no good|unsuccessful|no play|nullified/i.test(attempt)) continue;
    const team = canonicalTeamCode(p.team?.abbreviation ?? "");
    const teamId = p.team?.id ?? p.start?.team?.id;
    const resolve = (name: string, role: string) => {
      const normalized = norm(name);
      const candidates = identities.filter((x) => x.role === role && (team ? x.team === team : Boolean(teamId) && x.teamId === teamId));
      const matches = candidates.filter((x) => norm(x.name) === normalized || norm(`${x.name.charAt(0)}.${x.name.split(" ").slice(1).join(" ")}`) === normalized);
      const ids = [...new Set(matches.map((x) => x.id))];
      return ids.length === 1 ? ids[0] : undefined;
    };
    const pass = /\(([^()]+?) Pass to ([^()]+?) for Two[ -]Point Conversion\)/i.exec(attempt)
      ?? /^\s*([^()]+?) pass to (.+?) is complete[\s\S]*ATTEMPT SUCCEEDS/i.exec(attempt);
    const rush = /\(([^()]+?) (?:Run|Rush) for Two[ -]Point Conversion\)/i.exec(attempt)
      ?? /^\s*([^()]+?) rushes[\s\S]*ATTEMPT SUCCEEDS/i.exec(attempt);
    if (pass) {
      const qb = resolve(pass[1] ?? "", "passing");
      const receiver = resolve(pass[2] ?? "", "receiving");
      if (qb) add(get(qb), "pass_2pt", 1);
      if (receiver) add(get(receiver), "rec_2pt", 1);
    } else if (rush) {
      const runner = resolve(rush[1] ?? "", "rushing");
      if (runner) add(get(runner), "rush_2pt", 1);
    }
  }

  // Field-goal distance buckets come from the scoring summary.
  for (const sp of json.scoringPlays ?? []) {
    const m = /(\d+)\s*Yd\s*Field Goal/i.exec(sp.text ?? "");
    if (!m) continue;
    const team = canonicalTeamCode(sp.team?.abbreviation ?? "");
    const list = kickers.get(team) ?? [];
    const k = list.find((x) => x.last && (sp.text ?? "").toLowerCase().includes(x.last)) ?? list[0];
    if (!k) continue;
    const d = Number(m[1]);
    const bucket = d < 20 ? "fgm_0_19" : d < 30 ? "fgm_20_29" : d < 40 ? "fgm_30_39" : d < 50 ? "fgm_40_49" : d < 60 ? "fgm_50_59" : "fgm_60p";
    add(get(k.id), bucket, 1);
  }

  // Long touchdowns (40+ / 50+ yards) come from the scoring summary, written
  // with Sleeper's keys so live and official lines score the same. Names are
  // resolved inside the scoring team and role, never globally.
  const longSeen = new Set<string>();
  for (const sp of json.scoringPlays ?? []) {
    const text = sp.text ?? "";
    const key = sp.id ?? text;
    if (longSeen.has(key)) continue;
    longSeen.add(key);
    const team = canonicalTeamCode(sp.team?.abbreviation ?? "");
    const teamId = sp.team?.id ?? sp.start?.team?.id;
    const resolveIn = (name: string, role: string) => {
      const normalized = norm(name.trim());
      const candidates = identities.filter((x) => x.role === role && (team ? x.team === team : Boolean(teamId) && x.teamId === teamId));
      const ids = [...new Set(candidates.filter((x) => norm(x.name) === normalized).map((x) => x.id))];
      return ids.length === 1 ? ids[0] : undefined;
    };
    const credit = (id: string | undefined, prefix: "pass" | "rush" | "rec", yards: number) => {
      if (!id || yards < 40) return;
      add(get(id), `${prefix}_td_40p`, 1);
      if (yards >= 50) add(get(id), `${prefix}_td_50p`, 1);
    };
    const pass = /^\s*(.+?)\s+(\d+)\s*Yd\s+pass from\s+(.+?)(?:\s*\(|$)/i.exec(text);
    if (pass) {
      const yards = Number(pass[2]);
      credit(resolveIn(pass[1] ?? "", "receiving"), "rec", yards);
      credit(resolveIn(pass[3] ?? "", "passing"), "pass", yards);
      continue;
    }
    const run = /^\s*(.+?)\s+(\d+)\s*Yd\s+(?:Run|Rush)\b/i.exec(text);
    if (run) credit(resolveIn(run[1] ?? "", "rushing"), "rush", Number(run[2]));
  }

  // Safeties come from the scoring summary (credited to the scoring team's D/ST).
  for (const sp of json.scoringPlays ?? []) {
    if (!/safety/i.test(`${sp.type?.text ?? ""} ${sp.text ?? ""}`)) continue;
    const team = canonicalTeamCode(sp.team?.abbreviation ?? "");
    const def = teamDef.get(team) ?? {};
    add(def, "safe", 1);
    teamDef.set(team, def);
  }

  // In-game injuries: only what the play text says, resolved to a box-score
  // athlete ID within the tagged team (or uniquely across both). Latest status wins;
  // a player who returns to the game is cleared.
  const ordered = [...(json.drives?.previous ?? []).flatMap((d) => d.plays ?? []), ...(json.drives?.current?.plays ?? [])]
    .filter((p) => p.valid !== false)
    .reverse()
    .map((p) => ({ text: p.text ?? "" }));
  for (const inj of liveInjuryFeed(ordered)) {
    const id = resolveInjured(identities, inj.name, inj.team ? canonicalTeamCode(inj.team) : "");
    if (!id) continue;
    get(id)[LIVE_INJURY_KEY] = inj.status === "out" ? LIVE_INJURY.out : inj.status === "doubtful" ? LIVE_INJURY.doubtful : LIVE_INJURY.questionable;
  }

  const comps = json.header?.competitions?.[0]?.competitors ?? [];
  const codes = comps.map((c) => canonicalTeamCode(c.team?.abbreviation ?? ""));
  // Net offensive yards and lost fumbles belong to the opponent. Team totals
  // cover plays without an athlete entry and do not double-count recoveries.
  const teamStats = new Map((json.boxscore?.teams ?? []).map((side) => [canonicalTeamCode(side.team?.abbreviation ?? ""), new Map((side.statistics ?? []).map((stat) => [stat.name, stat.displayValue]))]));
  // Fumble recoveries: a D/ST only earns the opponent's lost fumbles — the box
  // score's "recovered" column also counts an offense falling on its own ball.
  if (codes.length === 2) {
    for (const [i, team] of codes.entries()) {
      const opp = codes[1 - i];
      const def = teamDef.get(team) ?? {};
      delete def["fum_rec"];
      let lost = 0;
      for (const [eid, s] of athletes) if (s["fum_lost"] && teamOf.get(eid) === opp) lost += s["fum_lost"];
      const totals = teamStats.get(opp ?? "");
      if (totals?.has("fumblesLost")) lost = num(totals.get("fumblesLost"));
      add(def, "fum_rec", lost);
      if (totals?.has("totalYards")) def["yds_allow"] = num(totals.get("totalYards"));
      teamDef.set(team, def);
    }
  }
  // Points allowed = opponent's score minus points its D/ST scored itself
  // (return/defensive TDs and safeties don't count against this defense).
  for (const [i, c] of comps.entries()) {
    const team = codes[i] ?? "";
    const opp = comps.find((o) => o !== c);
    const oppDef = teamDef.get(codes[1 - i] ?? "") ?? {};
    const def = teamDef.get(team) ?? {};
    const byOppDef = ((oppDef["def_td"] ?? 0) + (oppDef["st_td"] ?? 0)) * 6 + (oppDef["safe"] ?? 0) * 2;
    def["pts_allow"] = Math.max(0, num(opp?.score) - byOppDef);
    teamDef.set(team, def);
  }
  return { athletes, teamDef, state: json.header?.competitions?.[0]?.status?.type?.state ?? "" };
}

/** Match "K.Winston" / "Kyle Winston" to one box-score athlete ID; ambiguous names resolve to nothing. */
export function resolveInjured(identities: Array<{ id: string; team: string; name: string }>, name: string, team: string) {
  const key = norm(name);
  const pool = team ? identities.filter((x) => x.team === team) : identities;
  const ids = new Set(
    pool
      .filter((x) => norm(x.name) === key || norm(`${x.name.charAt(0)}.${x.name.split(" ").slice(1).join(" ")}`) === key)
      .map((x) => x.id),
  );
  return ids.size === 1 ? [...ids][0] : undefined;
}

/** Standard ESPN-style points-allowed bracket for the baseline D/ST number. */
function paPoints(pa: number) {
  return pa === 0 ? 10 : pa <= 6 ? 7 : pa <= 13 ? 4 : pa <= 20 ? 1 : pa <= 27 ? 0 : pa <= 34 ? -1 : -4;
}

export function basePoints(s: Stats) {
  const g = (k: string) => s[k] ?? 0;
  const isDef = "pts_allow" in s;
  const def = isDef
    ? g("sack") + g("def_int") * 2 + g("fum_rec") * 2 + (g("def_td") + g("st_td")) * 6 + g("safe") * 2 + paPoints(g("pts_allow"))
    : 0;
  const std =
    g("pass_yd") / 25 + g("pass_td") * 4 - g("pass_int") * 2 +
    g("rush_yd") / 10 + g("rush_td") * 6 + g("rec_yd") / 10 + g("rec_td") * 6 - g("fum_lost") * 2 +
    (g("pass_2pt") + g("rush_2pt") + g("rec_2pt")) * 2 +
    g("xpm") + (g("fgm_0_19") + g("fgm_20_29") + g("fgm_30_39")) * 3 + g("fgm_40_49") * 4 + (g("fgm_50_59") + g("fgm_60p")) * 5 +
    def;
  const r = (v: number) => Math.round(v * 100) / 100;
  return { pts_std: r(std), pts_half_ppr: r(std + g("rec") * 0.5), pts_ppr: r(std + g("rec")) };
}

let lastRun = 0;
let inFlight: Promise<unknown> | null = null;

/** Pull live box scores for in-progress (and just-finished) games of a week. */
export { ensureLinked };
export function syncLiveFantasyStats(season: number, week: number) {
  if (inFlight) return inFlight;
  if (Date.now() - lastRun < MIN_INTERVAL_MS) return Promise.resolve({ skipped: true });
  lastRun = Date.now();
  inFlight = run(season, week).finally(() => (inFlight = null));
  return inFlight;
}

const norm = (n: string) => n.toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b/g, "").replace(/[^a-z]/g, "");

/**
 * Fallback link by team roster + name for players the main player list
 * hasn't tagged with a live-feed ID yet (common for rookies and newer stars).
 */
export async function linkByRoster(db: Awaited<ReturnType<typeof admin>>) {
  const { data: missing } = await db
    .from("nfl_players")
    .select("id, full_name, nfl_team, position")
    .is("espn_id", null)
    .neq("position", "DEF")
    .neq("nfl_team", "FA")
    .eq("is_active", true);
  if (!missing?.length) return 0;
  const { fetchWithTimeout } = await import("./http-timeout.server");
  const teams = await fetchWithTimeout("https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams", {
    headers: { "user-agent": "Mozilla/5.0" },
  }).then((r) => r.json()).catch(() => null);
  // Team + name + position, and only when exactly one ESPN player has that key.
  const pos = (p: string) => (p === "PK" ? "K" : p).toUpperCase();
  const keyOf = (team: string, name: string, position: string) => `${canonicalTeamCode(team)}:${norm(name)}:${pos(position)}`;
  const espnByKey = new Map<string, string | null>();
  for (const t of teams?.sports?.[0]?.leagues?.[0]?.teams ?? []) {
    const code = t.team?.abbreviation ?? "";
    const roster = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${t.team.id}/roster`, {
      headers: { "user-agent": "Mozilla/5.0" },
    }).then((r) => r.json()).catch(() => null);
    for (const grp of roster?.athletes ?? []) {
      for (const a of grp.items ?? []) {
        const key = keyOf(code, a.fullName ?? "", a.position?.abbreviation ?? "");
        espnByKey.set(key, espnByKey.has(key) ? null : String(a.id));
      }
    }
  }
  const ourCount = new Map<string, number>();
  for (const p of missing) {
    const key = keyOf(p.nfl_team, p.full_name, p.position ?? "");
    ourCount.set(key, (ourCount.get(key) ?? 0) + 1);
  }
  let n = 0;
  const skipped: string[] = [];
  for (const p of missing) {
    const key = keyOf(p.nfl_team, p.full_name, p.position ?? "");
    const id = espnByKey.get(key);
    if (!id || ourCount.get(key) !== 1) {
      if (espnByKey.has(key)) skipped.push(`${p.full_name} (${p.nfl_team})`);
      continue;
    }
    // Never hand one ESPN id to two players.
    const { data: taken } = await db.from("nfl_players").select("id").eq("espn_id", id).limit(1);
    if (taken?.length) {
      skipped.push(`${p.full_name} (${p.nfl_team})`);
      continue;
    }
    await db.from("nfl_players").update({ espn_id: id }).eq("id", p.id).is("espn_id", null);
    n++;
  }
  if (skipped.length) console.warn("[linkByRoster] ambiguous matches left unlinked for review:", skipped.slice(0, 50));
  return n;
}

let linkChecked = false;
/** Make sure players are linked to the live feed (one-time per server). */
async function ensureLinked(db: Awaited<ReturnType<typeof admin>>) {
  if (linkChecked) return;
  linkChecked = true;
  const { count } = await db.from("nfl_players").select("id", { count: "exact", head: true }).not("espn_id", "is", null);
  if ((count ?? 0) < 500) {
    const { syncNflPlayers } = await import("./sleeper.server");
    await syncNflPlayers(true).catch(() => null);
  }
  await linkByRoster(db).catch(() => 0);
}

async function run(season: number, week: number) {
  const db = await admin();
  await ensureLinked(db);
  const recent = new Date(Date.now() - 30 * 60_000).toISOString();
  const { data: games } = await db
    .from("nfl_games")
    .select("external_id, status, updated_at")
    .eq("season", season)
    .eq("week", week)
    .or(`status.eq.in,and(status.eq.post,updated_at.gte.${recent})`);
  if (!games?.length) return { games: 0, written: 0, changed: [] as string[] };

  // All live games at once — one slow game no longer delays the rest.
  const counts = await Promise.all(
    games.map(async (g) => {
      try {
        const json = await espnJson<Summary>(`${SUMMARY}?event=${encodeURIComponent(g.external_id)}`, { timeoutMs: 6_000 });
        if (!json) throw new Error("Game summary unavailable");
        const parsed = boxToFantasyStats(json);
        return await writeLive(db, season, week, parsed);
      } catch {
        return [] as string[]; /* one bad game shouldn't block the others */
      }
    }),
  );
  // Players whose stats changed: their shared screen copies get rebuilt (fantasy-prebuild.server.ts).
  const changed = counts.flat();
  return { games: games.length, written: changed.length, changed };
}

async function writeLive(
  db: Awaited<ReturnType<typeof admin>>,
  season: number,
  week: number,
  parsed: ReturnType<typeof boxToFantasyStats>,
) {
  const espnIds = [...parsed.athletes.keys()];
  const teams = [...parsed.teamDef.keys()].filter(Boolean);
  const idMap = new Map<string, string>();
  for (let i = 0; i < espnIds.length; i += 500) {
    const { data } = await db.from("nfl_players").select("id, espn_id").in("espn_id", espnIds.slice(i, i + 500));
    for (const r of data ?? []) if (r.espn_id) idMap.set(r.espn_id, r.id);
  }
  const defMap = new Map<string, string>();
  if (teams.length) {
    const { data } = await db.from("nfl_players").select("id, nfl_team").eq("position", "DEF").in("nfl_team", teams);
    for (const r of data ?? []) defMap.set(r.nfl_team, r.id);
  }

  const lines = new Map<string, Stats>();
  for (const [eid, s] of parsed.athletes) {
    const id = idMap.get(eid);
    if (id) lines.set(id, s);
  }
  for (const [team, s] of parsed.teamDef) {
    const id = defMap.get(team);
    if (id) lines.set(id, s);
  }
  const ids = [...lines.keys()];
  if (!ids.length) return [] as string[];

  // Never overwrite a finished game's official correction.
  const { data: existing } = await db
    .from("player_stats")
    .select("player_id, source, stats_json")
    .eq("season", season)
    .eq("week", week)
    .eq("season_type", "regular")
    .in("player_id", ids);
  const prev = new Map((existing ?? []).map((r) => [r.player_id, r]));

  const now = new Date().toISOString();
  const rows = ids.flatMap((id) => {
    const s = lines.get(id);
    if (!s) return [];
    const p = prev.get(id);
    if (p?.source === "official" && parsed.state === "post") return [];
    if (p && stableStringify(p.stats_json) === stableStringify(s)) return [];
    return [{ player_id: id, season, week, season_type: "regular", stats_json: s as never, ...basePoints(s), source: "live", updated_at: now }];
  });
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await db.from("player_stats").upsert(rows.slice(i, i + 500) as never, { onConflict: "player_id,season,week,season_type" });
    if (error) throw new Error(error.message);
  }
  return rows.map((r) => r.player_id);
}
