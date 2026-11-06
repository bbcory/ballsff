/**
 * Basketball fantasy alerts, sent through notify()/notifyDigest() and deduped
 * in hoops_alert_log (one key per alert, never sent twice):
 *  - injury changes for rostered players (Out / Doubtful / Questionable / back)
 *  - late scratches: a player in today's starting lineup ruled out before tip
 *  - minutes shifts: last 3 games vs the 7 before moved 6+ minutes (nightly)
 * Owners and co-managers of the player's team get them.
 */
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

/** Basketball rosters holding any of these players: league, team, managers. */
async function holders(playerIds: string[]) {
  const conn = await db();
  if (!playerIds.length) return [];
  const { data: rows } = await conn.from("fantasy_rosters").select("league_id, team_id, player_id, leagues!inner(sport)").in("player_id", playerIds).eq("leagues.sport", "nba");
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

/** Injury changes from the ESPN intel sync → owner alerts and late-scratch pushes. */
export async function sendInjuryAlerts(changes: InjuryChange[]) {
  const real = changes.filter((c) => availabilityOf(c.from) !== availabilityOf(c.to));
  if (!real.length) return { sent: 0 };
  const today = easternDayKey();
  const held = await holders(real.map((c) => c.id));
  if (!held.length) return { sent: 0 };
  const conn = await db();
  const { data: games } = await conn.from("hoops_game_times").select("home_code, away_code, starts_at").eq("sport", "nba").eq("game_date", today);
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
    const title = scratch ? `Late scratch: ${c.name} is ${LABEL[to].toLowerCase()} tonight` : `${c.name}: ${LABEL[availabilityOf(c.from)]} → ${LABEL[to]}`;
    const body = scratch ? "He's in your starting lineup. Swap him before tip." : to === "healthy" ? "Cleared to play — check your lineup." : `${c.team ?? ""} · on your roster`.trim();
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
    const { data } = await conn.from("fantasy_player_games").select("player_id, game_date, stats").eq("sport", "nba").eq("final", true).gte("game_date", since).in("player_id", ids.slice(i, i + 150)).limit(5000);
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
  const week = shiftDate(easternDayKey(), -new Date().getDay());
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
