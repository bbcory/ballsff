/**
 * Look-ahead projections: BB's own numbers for the weeks after next (rules in
 * projection-ahead.ts). Rebuilt every night after midnight Eastern, one week per run of the
 * reminders job (each week is a full model run), starting from the week after next, so a
 * big Sunday reaches the next several weeks by morning. Stored per week in lab_cache
 * (`proj-ahead:v1:<season>:<week>`), never in player_projections_app, so nothing that reads
 * "this week's projections" changes. Scored with each league's rules when read.
 */
import { aheadKey, aheadWeeks, nextAheadWeek, packAhead, type AheadRow } from "./projection-ahead";

const STATE_KEY = (season: number) => `proj-ahead:state:${season}`;
const WEEK_KEY = (season: number, week: number) => `proj-ahead:v1:${season}:${week}`;

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

function easternDay(now: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * One step of tonight's look-ahead build. Waits until next week's own projection exists and,
 * on Mondays, until the Monday 12 AM update (projection moves) has used Sunday's games.
 */
export async function lookAheadTick(now = new Date()) {
  const { currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const next = week + 1;
  if (next >= 18) return { skipped: "season almost over" };
  const conn = await db();
  const today = easternDay(now);
  const { data: stateRow } = await conn.from("lab_cache").select("payload").eq("key", STATE_KEY(season)).maybeSingle();
  const state = (stateRow?.payload ?? null) as { day: string; next: number; built: number[] } | null;
  const target = nextAheadWeek(state, today, next);
  if (target == null) return { skipped: "done for today" };

  // Monday: Sunday's games must have reached next week's projection first.
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(now);
  if (weekday === "Mon") {
    const { data: run } = await conn.from("projection_move_runs").select("after_at").eq("season", season).eq("week", next).maybeSingle();
    if (!run?.after_at) return { skipped: "waiting for the Monday update" };
  }

  const { projectAheadRows } = await import("./projection.server");
  const rows = await projectAheadRows(season, target, next);
  if (!rows.length) return { skipped: `no rows for week ${target}` };
  const payload = { season, week: target, fromWeek: next, builtAt: now.toISOString(), rows: packAhead(rows as never) };
  await conn.from("lab_cache").upsert({ key: WEEK_KEY(season, target), payload, built_at: now.toISOString() }, { onConflict: "key" });
  const built = state && state.day === today && state.next === next ? [...state.built, target] : [target];
  await conn.from("lab_cache").upsert({ key: STATE_KEY(season), payload: { day: today, next, built }, built_at: now.toISOString() }, { onConflict: "key" });
  return { week: target, players: Object.keys(payload.rows).length, left: aheadWeeks(next).filter((w) => !built.includes(w)).length };
}

/** One player's look-ahead rows for the given weeks (null where a week isn't built). */
export async function aheadForPlayer(season: number, weeks: number[], playerId: string): Promise<Map<number, AheadRow>> {
  const out = new Map<number, AheadRow>();
  if (!weeks.length) return out;
  const conn = await db();
  const key = aheadKey(playerId);
  const keys = weeks.map((w) => WEEK_KEY(season, w));
  // Read just this player's entry out of each week's copy (ids are letters/digits; anything
  // else reads the whole week, which is still small).
  const simple = /^[A-Za-z0-9_]+$/.test(key);
  const { data } = await conn.from("lab_cache").select(simple ? `key, row:payload->rows->${key}` : "key, payload").in("key", keys);
  for (const r of (data ?? []) as Array<{ key: string; row?: AheadRow | null; payload?: { rows?: Record<string, AheadRow> } }>) {
    const w = Number(r.key.split(":").pop());
    const row = simple ? r.row : r.payload?.rows?.[key];
    if (row && Number.isFinite(w)) out.set(w, row);
  }
  return out;
}
