/**
 * Storage and checks for the taxi move limit and the no-return rule (taxi-moves.ts). One small
 * saved row per league (lab_cache "taxi-log:<league>"), read only when a league has a rule on.
 * Every path that moves a player on or off taxi calls gate() before and record() after:
 * dynasty.server setTaxi (football, incl. swaps), roster-bundle.server (add + stash in one
 * move) and hoops-dynasty.server setDailyTaxi. A new path must do the same.
 */
import type { DynastyRules } from "./dynasty";
import type { TaxiLog, TaxiMove } from "./taxi-moves";

const keyOf = (leagueId: string) => `taxi-log:${leagueId}`;
const rulesOn = (r: Pick<DynastyRules, "taxiMovesPerSeason" | "taxiNoReturn">) => r.taxiMovesPerSeason > 0 || r.taxiNoReturn;

async function conn() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as { from: (t: string) => any };
}

export async function loadTaxiLog(leagueId: string): Promise<TaxiLog> {
  const { normalizeTaxiLog } = await import("./taxi-moves");
  const db = await conn();
  const { data } = await db.from("lab_cache").select("payload").eq("key", keyOf(leagueId)).maybeSingle();
  return normalizeTaxiLog(data?.payload);
}

/** Throws the reason when the league's taxi rules don't allow this move. Does nothing when no rule is on. */
export async function taxiGate(leagueId: string, rules: DynastyRules, move: TaxiMove): Promise<void> {
  if (!rulesOn(rules) || (!move.stash.length && !move.promote.length)) return;
  const [{ checkTaxiMove }, log] = await Promise.all([import("./taxi-moves"), loadTaxiLog(leagueId)]);
  let names = new Map<string, string>();
  if (rules.taxiNoReturn && move.stash.length) {
    const db = await conn();
    const { data } = await db.from("nfl_players").select("id, full_name").in("id", move.stash.slice(0, 50)).limit(50);
    names = new Map(((data ?? []) as { id: string; full_name: string | null }[]).map((p) => [String(p.id), p.full_name ?? "He"]));
  }
  const why = checkTaxiMove(rules, log, move, (id) => names.get(id) ?? "He");
  if (why) throw new Error(why);
}

/** Saves a move that went through. Never throws: a failed save must not undo a finished roster move. */
export async function taxiRecord(leagueId: string, rules: DynastyRules, move: TaxiMove): Promise<void> {
  if (!rulesOn(rules) || (!move.stash.length && !move.promote.length)) return;
  try {
    const [{ recordTaxiMove }, log, db] = await Promise.all([import("./taxi-moves"), loadTaxiLog(leagueId), conn()]);
    const day = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
    await db.from("lab_cache").upsert({ key: keyOf(leagueId), payload: recordTaxiMove(rules, log, move, day), built_at: new Date().toISOString() }, { onConflict: "key" });
  } catch { /* the move stands; the count is one short */ }
}

/** What the taxi screen shows for one team: the moves line and the players who can't go back. */
export async function taxiMoveStatus(leagueId: string, rules: DynastyRules, season: number, teamId: string, inSeason: boolean): Promise<{ line: string | null; left: number | null; blocked: string[] }> {
  if (!rulesOn(rules)) return { line: null, left: null, blocked: [] };
  const [{ movesLine, movesLeft }, log] = await Promise.all([import("./taxi-moves"), loadTaxiLog(leagueId)]);
  const prefix = `${teamId}:`;
  return {
    line: movesLine(rules, log, season, teamId, inSeason),
    left: inSeason ? movesLeft(rules, log, season, teamId) : null,
    blocked: rules.taxiNoReturn ? Object.keys(log.promoted).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)) : [],
  };
}
