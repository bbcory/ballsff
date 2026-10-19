import type { SportKey } from "@/lib/sports-config";
import type { StatusEntry } from "@/lib/status-board";
import { injuryByKey, matchInjury } from "@/lib/injury-library";
import { recoveryRange, similarCases, type Stint } from "@/lib/injury-cases";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const today = () => new Date().toISOString().slice(0, 10);

/** Opens new stints for players on the report and closes stints for players who left it. */
export async function recordStints(sport: SportKey, rows: StatusEntry[]) {
  if (!rows.length) return;
  const db = await admin();
  const { data: open } = await db
    .from("injury_stints")
    .select("athlete_id, started_on, worst_level")
    .eq("sport", sport)
    .is("returned_on", null)
    .limit(3000);
  const openBy = new Map((open ?? []).map((o) => [o.athlete_id, o]));
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const upserts = [];
  for (const r of rows) {
    if (!r.athleteId || seen.has(r.athleteId)) continue;
    seen.add(r.athleteId);
    const hit = matchInjury(r.reason, r.detail);
    const prev = openBy.get(r.athleteId);
    upserts.push({
      sport,
      athlete_id: r.athleteId,
      started_on: prev?.started_on ?? today(),
      name: r.name,
      position: r.position,
      team_code: r.teamCode,
      injury_key: hit?.key ?? null,
      region: hit?.region ?? null,
      reason: [r.reason, r.detail].filter(Boolean).join(" — ").slice(0, 300),
      worst_level: prev?.worst_level === "out" || r.level === "out" ? "out" : r.level,
      last_seen: now,
    });
  }
  for (let i = 0; i < upserts.length; i += 200) {
    await db.from("injury_stints").upsert(upserts.slice(i, i + 200), { onConflict: "sport,athlete_id,started_on" });
  }
  const gone = [...openBy.keys()].filter((id) => !seen.has(id));
  for (let i = 0; i < gone.length; i += 200) {
    await db
      .from("injury_stints")
      .update({ returned_on: today() })
      .eq("sport", sport)
      .is("returned_on", null)
      .in("athlete_id", gone.slice(i, i + 200));
  }
}

function toStint(r: Record<string, unknown>): Stint {
  return {
    sport: String(r["sport"]),
    athleteId: String(r["athlete_id"]),
    name: String(r["name"] ?? ""),
    position: String(r["position"] ?? ""),
    teamCode: String(r["team_code"] ?? ""),
    injuryKey: (r["injury_key"] as string | null) ?? null,
    region: (r["region"] as string | null) ?? null,
    startedOn: String(r["started_on"]),
    returnedOn: (r["returned_on"] as string | null) ?? null,
    worstLevel: String(r["worst_level"] ?? ""),
  };
}

export async function getInjuryDetail(sport: SportKey, athleteId: string) {
  const { getStatusBoard } = await import("@/lib/status-board.server");
  const board = await getStatusBoard(sport).catch(() => [] as StatusEntry[]);
  const row = board.find((r) => r.athleteId === athleteId) ?? null;
  if (!row) return { active: false as const };
  const entry = matchInjury(row.reason, row.detail);
  const db = await admin();
  let stints: Stint[] = [];
  if (entry) {
    const keys = [entry.key, ...(entry.related ?? [])];
    const { data } = await db
      .from("injury_stints")
      .select("*")
      .eq("sport", sport)
      .or(`injury_key.in.(${keys.join(",")}),region.eq.${entry.region}`)
      .gte("started_on", new Date(Date.now() - 5 * 365 * 86_400_000).toISOString().slice(0, 10))
      .limit(3000);
    stints = (data ?? []).map((r) => toStint(r as Record<string, unknown>));
  }
  const own = stints.find((s) => s.athleteId === athleteId && !s.returnedOn) ?? null;
  return {
    active: true as const,
    row,
    injuryKey: entry?.key ?? null,
    recovery: entry ? recoveryRange(stints, entry.key, row.position) : null,
    similar: entry
      ? similarCases(stints, { athleteId, injuryKey: entry.key, region: entry.region, position: row.position })
      : [],
    since: own?.startedOn ?? null,
    known: Boolean(injuryByKey(entry?.key)),
  };
}
