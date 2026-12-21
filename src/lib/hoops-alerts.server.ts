/**
 * Daily-sport fantasy alerts (basketball, hockey, baseball, college), sent
 * through notify()/notifyDigest() and deduped in hoops_alert_log (one key per
 * alert, never sent twice):
 *  - injury changes for rostered players (Out / Doubtful / Questionable / back)
 *  - late scratches: a player in today's starting lineup ruled out before his game
 *  - minutes shifts (basketball): last 3 games vs the 7 before moved 6+ minutes (nightly)
 *  - probable starters (baseball pitchers, hockey goalies): a starting-lineup
 *    pitcher/goalie who isn't the listed starter, or a benched one who is
 * Owners and co-managers of the player's team get them.
 */
import { pagedQuery } from "@/lib/paged-read";
import type { DailySport } from "./fantasy-sports";
import { startWord } from "./fantasy-sports";
import { availabilityOf, minutesShift, type Availability } from "./hoops-model";
import { easternDayKey, shiftDate } from "./sports-config";

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

/** Keys not yet sent; marks them sent. */
async function claimKeys(keys: string[]): Promise<Set<string>> {
  if (!keys.length) return new Set();
  const conn = await db();
  const { data } = await conn.from("hoops_alert_log").select("key").in("key", keys);
  const seen = new Set(((data ?? []) as { key: string }[]).map((r) => r.key));
  const fresh = keys.filter((k) => !seen.has(k));
  if (fresh.length) await conn.from("hoops_alert_log").upsert(fresh.map((key) => ({ key })), { onConflict: "key", ignoreDuplicates: true });
  return new Set(fresh);
}

/** Rosters in this sport's leagues holding any of these players: league, team, managers. */
async function holders(playerIds: string[], sport: DailySport = "nba") {
  const conn = await db();
  if (!playerIds.length) return [];
  const { data: rows } = await conn.from("fantasy_rosters").select("league_id, team_id, player_id, leagues!inner(sport)").in("player_id", playerIds).eq("leagues.sport", sport);
  const list = (rows ?? []) as { league_id: string; team_id: string; player_id: string }[];
  const teamIds = [...new Set(list.map((r) => r.team_id))];
  if (!teamIds.length) return [];
  const [{ data: teams }, { data: managers }] = await Promise.all([
    conn.from("teams_v2").select("id, owner_user_id").in("id", teamIds),
    conn.from("team_managers").select("team_id, user_id").in("team_id", teamIds),
  ]);
  const users = new Map<string, Set<string>>();
  for (const t of (teams ?? []) as { id: string; owner_user_id: string | null }[]) if (t.owner_user_id) users.set(t.id, new Set([t.owner_user_id]));
  for (const m of (managers ?? []) as { team_id: string; user_id: string }[]) (users.get(m.team_id) ?? users.set(m.team_id, new Set()).get(m.team_id)!).add(m.user_id);
  return list.map((r) => ({ ...r, users: [...(users.get(r.team_id) ?? [])] })).filter((r) => r.users.length);
}

/** Today's starters per team (latest saved lineup on or before today). */
async function todaysStarters(teamIds: string[]): Promise<Map<string, Set<string>>> {
  const conn = await db();
  const today = easternDayKey();
  const out = new Map<string, Set<string>>();
  for (const teamId of teamIds) {
    const { data } = await conn.from("daily_lineups").select("lineup_date, slot, player_id").eq("team_id", teamId).lte("lineup_date", today).order("lineup_date", { ascending: false }).limit(40);
    const rows = (data ?? []) as { lineup_date: string; slot: string; player_id: string }[];
    const latest = rows[0]?.lineup_date;
    out.set(teamId, new Set(rows.filter((r) => r.lineup_date === latest && r.slot !== "BN" && r.slot !== "IR").map((r) => r.player_id)));
  }
  return out;
}

const LABEL: Record<Availability, string> = { healthy: "Active", probable: "Probable", questionable: "Questionable", doubtful: "Doubtful", out: "Out" };

export interface InjuryChange { id: string; name: string; team: string | null; from: string | null; to: string | null }

/** Injury changes (ESPN intel sync for basketball, roster sync for the others) → owner alerts and late-scratch pushes. */
export async function sendInjuryAlerts(changes: InjuryChange[], sport: DailySport = "nba") {
  const real = changes.filter((c) => availabilityOf(c.from) !== availabilityOf(c.to));
  if (!real.length) return { sent: 0 };
  const today = easternDayKey();
  const held = await holders(real.map((c) => c.id), sport);
  if (!held.length) return { sent: 0 };
  const conn = await db();
  const { data: games } = await conn.from("hoops_game_times").select("home_code, away_code, starts_at").eq("sport", sport).eq("game_date", today);
  const tipBy = new Map<string, string>();
  for (const g of (games ?? []) as { home_code: string; away_code: string; starts_at: string }[]) { tipBy.set(g.home_code, g.starts_at); tipBy.set(g.away_code, g.starts_at); }
  const starters = await todaysStarters([...new Set(held.map((h) => h.team_id))]);
  const { notify } = await import("./notify.server");
  let sent = 0;
  for (const h of held) {
    const c = real.find((x) => x.id === h.player_id)!;
    const to = availabilityOf(c.to);
    const tip = c.team ? tipBy.get(c.team) : undefined;
    const startingTonight = Boolean(tip && Date.parse(tip) > Date.now() && starters.get(h.team_id)?.has(c.id));
    const scratch = startingTonight && (to === "out" || to === "doubtful");
    const key = `${scratch ? "scratch" : "inj"}:${h.league_id}:${c.id}:${to}:${today}`;
    if (!(await claimKeys([key])).size) continue;
    const title = scratch ? `Late scratch: ${c.name} is ${LABEL[to].toLowerCase()} today` : `${c.name}: ${LABEL[availabilityOf(c.from)]} → ${LABEL[to]}`;
    const body = scratch ? `He's in your starting lineup. Swap him before ${startWord(sport)}.` : to === "healthy" ? "Cleared to play — check your lineup." : `${c.team ?? ""} · on your roster`.trim();
    await notify(h.users, scratch ? "lineup_reminders" : "player_news", { title, body, path: "/roster" }).catch(() => null);
    sent += 1;
  }
  return { sent };
}

/** Nightly: rostered players whose minutes moved 6+ (last 3 vs the 7 before). */
export async function sendMinutesAlerts() {
  const conn = await db();
  const { data: rostered } = await conn.from("fantasy_rosters").select("player_id, leagues!inner(sport)").eq("leagues.sport", "nba");
  const ids = [...new Set(((rostered ?? []) as { player_id: string }[]).map((r) => r.player_id))];
  if (!ids.length) return { sent: 0 };
  const since = shiftDate(easternDayKey(), -30);
  const mins = new Map<string, { d: string; m: number }[]>();
  for (let i = 0; i < ids.length; i += 150) {
    const { data } = await pagedQuery(conn.from("fantasy_player_games").select("player_id, game_date, stats").eq("sport", "nba").eq("final", true).gte("game_date", since).in("player_id", ids.slice(i, i + 150)), 5000);
    for (const g of (data ?? []) as { player_id: string; game_date: string; stats: Record<string, number> }[]) (mins.get(g.player_id) ?? mins.set(g.player_id, []).get(g.player_id)!).push({ d: g.game_date, m: Number(g.stats?.["min"] ?? 0) });
  }
  const shifts = new Map<string, NonNullable<ReturnType<typeof minutesShift>>>();
  for (const [id, list] of mins) {
    const s = minutesShift(list.sort((a, b) => b.d.localeCompare(a.d)).map((x) => x.m));
    if (s && Math.abs(s.delta) >= 6) shifts.set(id, s);
  }
  if (!shifts.size) return { sent: 0 };
  const { data: names } = await conn.from("fantasy_players").select("id, full_name").eq("sport", "nba").in("id", [...shifts.keys()]);
  const nameOf = new Map(((names ?? []) as { id: string; full_name: string }[]).map((r) => [r.id, r.full_name]));
  const held = await holders([...shifts.keys()]);
  // The Sunday that starts this Eastern week. The weekday must come from the Eastern date too: the server's clock is
  // UTC, so from 7 PM Eastern it already read tomorrow, the key changed mid-day and the same alert could go out twice.
  const today = easternDayKey();
  const week = shiftDate(today, -new Date(`${today}T12:00:00Z`).getUTCDay());
  const entries: { users: string[]; item: { title: string; body: string; path: string } }[] = [];
  for (const h of held) {
    const s = shifts.get(h.player_id)!;
    const key = `min:${h.league_id}:${h.player_id}:${s.delta > 0 ? "up" : "down"}:${week}`;
    if (!(await claimKeys([key])).size) continue;
    const name = nameOf.get(h.player_id) ?? "A player";
    entries.push({ users: h.users, item: { title: `${name}'s minutes ${s.delta > 0 ? "are up" : "dropped"}`, body: `${s.recent} min a game over his last 3, ${s.before} before.`, path: "/roster" } });
  }
  if (!entries.length) return { sent: 0 };
  const { notifyDigest } = await import("./notify.server");
  return notifyDigest("player_news", entries, "Minutes changes on your roster");
}

/**
 * Baseball probable pitchers and hockey starting goalies. Once both starters
 * for a game are listed: a pitcher/goalie in a starting lineup who isn't the
 * listed starter gets a "not starting" push, and a benched one who is gets a
 * "starting — on your bench" push. Once per player, league and day.
 */
export async function sendProbableAlerts(sport: "mlb" | "nhl") {
  const conn = await db();
  const today = easternDayKey();
  const now = Date.now();
  const { data: games } = await conn.from("hoops_game_times").select("home_code, away_code, starts_at, probables").eq("sport", sport).eq("game_date", today);
  const byTeam = new Map<string, { starts: string; probables: string[] }>();
  for (const g of (games ?? []) as { home_code: string; away_code: string; starts_at: string; probables: string[] | null }[]) {
    const probables = g.probables ?? [];
    // Both starters must be listed, or a missing name could just mean "not announced yet".
    if (probables.length < 2 || Date.parse(g.starts_at) <= now) continue;
    for (const code of [g.home_code, g.away_code]) if (!byTeam.has(code)) byTeam.set(code, { starts: g.starts_at, probables });
  }
  if (!byTeam.size) return { sent: 0 };
  const { data: rostered } = await conn.from("fantasy_rosters").select("player_id, leagues!inner(sport)").eq("leagues.sport", sport);
  const ids = [...new Set(((rostered ?? []) as { player_id: string }[]).map((r) => r.player_id))];
  if (!ids.length) return { sent: 0 };
  const players: { id: string; full_name: string; team_code: string | null; positions: string[] | null; injury_status: string | null }[] = [];
  for (let i = 0; i < ids.length; i += 300) {
    const { data } = await conn.from("fantasy_players").select("id, full_name, team_code, positions, injury_status").eq("sport", sport).in("id", ids.slice(i, i + 300));
    players.push(...((data ?? []) as typeof players));
  }
  const starterRole = (pos: string[]) => (sport === "nhl" ? pos.includes("G") : pos.includes("SP") && pos.every((x) => x === "SP" || x === "RP"));
  const watch = players.filter((p) => p.team_code && byTeam.has(p.team_code) && starterRole(p.positions ?? []) && availabilityOf(p.injury_status) !== "out");
  if (!watch.length) return { sent: 0 };
  const held = await holders(watch.map((p) => p.id), sport);
  const starters = await todaysStarters([...new Set(held.map((h) => h.team_id))]);
  const { notify } = await import("./notify.server");
  const role = sport === "nhl" ? "goalie" : "pitcher";
  let sent = 0;
  for (const h of held) {
    const p = watch.find((x) => x.id === h.player_id)!;
    const game = byTeam.get(p.team_code!)!;
    const listed = game.probables.includes(p.id);
    const inLineup = starters.get(h.team_id)?.has(p.id) ?? false;
    if (listed === inLineup) continue;
    const kind = listed ? "benched" : "sitting";
    const key = `prob:${kind}:${h.league_id}:${p.id}:${today}`;
    if (!(await claimKeys([key])).size) continue;
    const time = new Date(game.starts).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
    const title = listed ? `${p.full_name} is starting today — he's on your bench` : `${p.full_name} isn't the starting ${role} today`;
    const body = listed ? `${sport === "nhl" ? "Confirmed in net" : "Listed to start"} at ${time} ET. Move him into your lineup.` : `He's in your lineup but someone else is listed to start. Swap him before ${startWord(sport)}.`;
    await notify(h.users, "lineup_reminders", { title, body, path: "/roster" }).catch(() => null);
    sent += 1;
  }
  return { sent };
}
