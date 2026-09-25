/**
 * One-time BB Score history harvest.
 *
 * Walks each league's calendar day by day, syncs that day's scoreboard and
 * grades every finished game. State lives in bb_backfill_state so each run
 * processes a bounded batch and the job can be paused and resumed.
 */

import { BB_SPORTS, type BBSport } from "./bb-score";
import { easternDayKey, type SportKey } from "./sports-config";
import { seasonStart } from "./bb-leaders.server";

const SEASONS_BACK = 3;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function shift(day: string, days: number) {
  const [y, m, d] = day.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/** First day of the oldest season we backfill for this sport. */
export function backfillStart(sport: BBSport) {
  const current = seasonStart(sport);
  const [y, rest] = [Number(current.slice(0, 4)), current.slice(4)];
  return `${y - (SEASONS_BACK - 1)}${rest}`;
}

export interface BackfillRow {
  sport: string;
  startDate: string;
  endDate: string;
  cursor: string;
  status: string;
  daysDone: number;
  daysTotal: number;
  gamesDone: number;
  graded: number;
  lastError: string;
  updatedAt: string;
}

function toRow(r: Record<string, unknown>): BackfillRow {
  const start = String(r["start_date"] ?? "");
  const end = String(r["end_date"] ?? "");
  return {
    sport: String(r["sport"] ?? ""),
    startDate: start,
    endDate: end,
    cursor: String(r["cursor_date"] ?? ""),
    status: String(r["status"] ?? "idle"),
    daysDone: Number(r["days_done"] ?? 0),
    daysTotal: Math.max(1, daysBetween(start, end) + 1),
    gamesDone: Number(r["games_done"] ?? 0),
    graded: Number(r["graded"] ?? 0),
    lastError: String(r["last_error"] ?? ""),
    updatedAt: String(r["updated_at"] ?? ""),
  };
}

export async function backfillStatus(): Promise<BackfillRow[]> {
  const db = await admin();
  const { data } = await db.from("bb_backfill_state").select("*");
  const rows = (data ?? []).map((r) => toRow(r as Record<string, unknown>));
  return BB_SPORTS.map(
    (s) =>
      rows.find((r) => r.sport === s) ?? {
        sport: s,
        startDate: backfillStart(s),
        endDate: easternDayKey(),
        cursor: backfillStart(s),
        status: "idle",
        daysDone: 0,
        daysTotal: Math.max(1, daysBetween(backfillStart(s), easternDayKey()) + 1),
        gamesDone: 0,
        graded: 0,
        lastError: "",
        updatedAt: "",
      },
  );
}

/** Queue (or requeue) the harvest for the given sports. */
export async function startBackfill(sports: BBSport[], restart = false) {
  const db = await admin();
  const today = easternDayKey();
  const existing = await backfillStatus();
  const rows = sports.map((sport) => {
    const prev = existing.find((r) => r.sport === sport);
    const start = backfillStart(sport);
    const keep = !restart && prev && prev.cursor > start ? prev : null;
    return {
      sport,
      start_date: start,
      end_date: today,
      cursor_date: keep ? keep.cursor : start,
      status: "running",
      days_done: keep ? keep.daysDone : 0,
      games_done: keep ? keep.gamesDone : 0,
      graded: keep ? keep.graded : 0,
      last_error: "",
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await db.from("bb_backfill_state").upsert(rows, { onConflict: "sport" });
  if (error) throw error;
  return backfillStatus();
}

export async function setBackfillStatus(sports: BBSport[], status: "running" | "paused") {
  const db = await admin();
  await db
    .from("bb_backfill_state")
    .update({ status, updated_at: new Date().toISOString() })
    .in("sport", sports);
  return backfillStatus();
}

/**
 * Process a bounded slice of work. Sports take turns a day at a time so no
 * single league starves the others, and the run always stops inside budget.
 * Passing `only` narrows the run to those sports, so several workers can chew
 * through different leagues at the same time.
 */
export async function runBackfillBatch(budgetMs = 40_000, only?: string[]) {
  const started = Date.now();
  const db = await admin();
  const { syncScoreboard } = await import("./sports-scores.server");
  const { harvestSlate } = await import("./bb-score.server");

  const done: Array<{ sport: string; day: string; games: number; graded: number }> = [];

  while (Date.now() - started < budgetMs) {
    const { data } = await db.from("bb_backfill_state").select("*").eq("status", "running").order("updated_at", { ascending: true });
    const queue = (data ?? [])
      .map((r) => toRow(r as Record<string, unknown>))
      .filter((r) => r.cursor <= r.endDate)
      .filter((r) => !only || only.length === 0 || only.includes(r.sport));
    if (queue.length === 0) break;


    for (const job of queue) {
      if (Date.now() - started > budgetMs) break;
      const sport = job.sport as SportKey;
      const day = job.cursor;
      let games = 0;
      let graded = 0;
      let error = "";
      try {
        const sync = await syncScoreboard(sport, day);
        games = sync.games ?? 0;
        if (games > 0) {
          const harvest = await harvestSlate(sport, day, 200);
          graded = harvest.graded;
        }
      } catch (err) {
        error = err instanceof Error ? err.message.slice(0, 200) : "sync failed";
      }
      const next = shift(day, 1);
      await db
        .from("bb_backfill_state")
        .update({
          cursor_date: next,
          status: next > job.endDate ? "done" : "running",
          days_done: job.daysDone + 1,
          games_done: job.gamesDone + games,
          graded: job.graded + graded,
          last_error: error,
          updated_at: new Date().toISOString(),
        })
        .eq("sport", job.sport);
      done.push({ sport: job.sport, day, games, graded });
    }
  }

  return { processed: done.length, ms: Date.now() - started, done };
}
