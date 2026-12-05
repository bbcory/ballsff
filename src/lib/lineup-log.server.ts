/**
 * The lineup change log (server). Rules are pure in lineup-log.ts.
 *
 * One lab_cache row per save (`lineup-log:<league>:<week>:<time>-<salt>`): no table needed,
 * and two saves at the same moment can't overwrite each other. Service role only; read by
 * the league's commissioners and the site admin (getLineupLog checks). Entries older than
 * 120 days are removed when the log is opened.
 */
import { lineupMoves, logKey, logRows, type LineupLogEntry, type LineupSource } from "./lineup-log";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

/** Write down one save. Never throws: a log that can't be written must not undo a lineup save. */
export async function logLineupChange(e: { leagueId: string; teamId: string; week: number; by: string | null; source: LineupSource; before: { slot: string; playerId: string | null }[]; after: { slot: string; playerId: string | null }[] }): Promise<void> {
  try {
    const moves = lineupMoves(e.before, e.after);
    if (!moves.length) return;
    const now = Date.now();
    const entry: LineupLogEntry = { at: new Date(now).toISOString(), leagueId: e.leagueId, teamId: e.teamId, week: e.week, by: e.by, source: e.source, moves };
    const salt = Math.round(performance.now() * 1000 % 1e6).toString(36) + e.teamId.slice(0, 4);
    await (await db()).from("lab_cache").upsert({ key: logKey(e.leagueId, e.week, now, salt), payload: entry, built_at: entry.at }, { onConflict: "key" });
  } catch (err) {
    console.error("[lineup-log] not written", err instanceof Error ? err.message : err);
  }
}

/** The league's log, newest first, with names. `week` and `teamId` narrow it. */
export async function lineupLog(leagueId: string, opts: { week?: number | undefined; teamId?: string | undefined } = {}) {
  const conn = await db();
  const prefix = `lineup-log:${leagueId}:${opts.week ? `${String(opts.week).padStart(2, "0")}:` : ""}`;
  const { pageAll } = await import("./paged-read");
  // Old entries go when the log is opened.
  await conn.from("lab_cache").delete().like("key", `lineup-log:${leagueId}:%`).lt("built_at", new Date(Date.now() - 120 * 86_400_000).toISOString()).then(() => null, () => null);
  const raw = await pageAll<{ payload: LineupLogEntry }>((from, to) => conn.from("lab_cache").select("payload").like("key", `${prefix}%`).order("key", { ascending: false }).range(from, to), 2000).catch(() => [] as { payload: LineupLogEntry }[]);
  let entries = raw.map((r) => r.payload).filter((e) => e && Array.isArray(e.moves));
  if (opts.teamId) entries = entries.filter((e) => e.teamId === opts.teamId);
  entries = entries.slice(0, 300);
  const playerIds = [...new Set(entries.flatMap((e) => e.moves.map((m) => m.playerId)))];
  const userIds = [...new Set(entries.map((e) => e.by).filter((x): x is string => Boolean(x)))];
  const players = new Map<string, string>();
  for (let i = 0; i < playerIds.length; i += 300) {
    const { data } = await conn.from("nfl_players").select("id, full_name, position").in("id", playerIds.slice(i, i + 300));
    for (const p of (data ?? []) as { id: string; full_name: string; position: string | null }[]) players.set(p.id, p.position ? `${p.full_name} (${p.position})` : p.full_name);
  }
  const [{ data: teams }, { data: people }] = await Promise.all([
    conn.from("teams_v2").select("id, name").eq("league_id", leagueId),
    userIds.length ? conn.from("profiles").select("user_id, display_name, username").in("user_id", userIds.slice(0, 200)) : Promise.resolve({ data: [] }),
  ]);
  const team = new Map(((teams ?? []) as { id: string; name: string }[]).map((t) => [t.id, t.name]));
  const user = new Map(((people ?? []) as { user_id: string; display_name: string | null; username: string | null }[]).map((p) => [p.user_id, p.display_name || p.username || "A member"]));
  const weeks = [...new Set(raw.map((r) => r.payload?.week).filter((w): w is number => typeof w === "number"))].sort((a, b) => b - a);
  return { rows: logRows(entries, { team, user, player: players }), teams: [...team.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)), weeks };
}
