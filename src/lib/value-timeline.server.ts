/**
 * Week-by-week player value (value-timeline.ts) from data the app already keeps: weekly fantasy
 * points (player_stats, full PPR) for the redraft line and the daily dynasty market history for
 * the dynasty line. Nothing here runs on a timer.
 *
 * Speed (Dec 10, 2026, "it's slow"): the redraft lines need every player ranked, so they are
 * built once per NFL week for everyone (finished weeks only, pages read side by side) and saved
 * as four small per-position copies. Opening a card reads one of them, not the whole league.
 */
import type { DynastyPoint, PackedRedraft, RedraftWeek } from "./value-timeline";

const POSITIONS = ["QB", "RB", "WR", "TE"] as const;
type Pos = (typeof POSITIONS)[number];
interface Saved { through: number; players: PackedRedraft }
/** Players ranked worse than this all season are left out of the saved copy. */
const KEEP_RANK: Record<Pos, number> = { QB: 50, RB: 110, WR: 140, TE: 60 };
const keyOf = (season: number, week: number, pos: string) => `value-timeline:redraft:v2:${season}:${week}:${pos}`;

export interface ValueTimeline {
  season: number; week: number; position: string;
  /** The league this was opened from: its format decides which line shows first. */
  dynastyLeague: boolean; superflex: boolean;
  redraft: RedraftWeek[];
  dynasty: DynastyPoint[];
  dynastySf: DynastyPoint[];
  /** Where he stands at his position in the dynasty market today. */
  dynastyRank: number | null; dynastySfRank: number | null;
  /** First week the app has a saved market value for; earlier dynasty weeks are estimates. */
  marketFrom: number | null;
}

const inflight = new Map<string, Promise<Record<Pos, Saved>>>();

/** Every position's redraft lines through the last finished week. Also saves the other positions' copies. */
function buildAll(season: number, week: number): Promise<Record<Pos, Saved>> {
  const k = `${season}:${week}`;
  const cur = inflight.get(k);
  if (cur) return cur;
  const p = (async () => {
    const [{ supabaseAdmin }, { redraftTimelines, packRedraft }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./value-timeline")]);
    const base = () => supabaseAdmin.from("player_stats").select("player_id, week, pts_ppr", { count: "exact" }).eq("season", season).eq("season_type", "regular").lt("week", Math.max(2, week)).order("week").order("player_id");
    const first = await base().range(0, 999);
    const rows = (first.data ?? []) as { player_id: string; week: number; pts_ppr: number }[];
    const pages = Math.min(60, Math.ceil((first.count ?? rows.length) / 1000));
    for (let i = 1; i < pages; i += 8) {
      const got = await Promise.all(Array.from({ length: Math.min(8, pages - i) }, (_, j) => base().range((i + j) * 1000, (i + j) * 1000 + 999)));
      for (const g of got) rows.push(...((g.data ?? []) as typeof rows));
    }
    const ids = [...new Set(rows.map((r) => r.player_id))];
    const pos = new Map<string, string>();
    const chunks = Array.from({ length: Math.ceil(ids.length / 300) }, (_, i) => ids.slice(i * 300, i * 300 + 300));
    for (let i = 0; i < chunks.length; i += 6) {
      const got = await Promise.all(chunks.slice(i, i + 6).map((c) => supabaseAdmin.from("nfl_players").select("id, position").in("id", c).limit(300)));
      for (const g of got) for (const pl of (g.data ?? []) as { id: string; position: string | null }[]) pos.set(String(pl.id), String(pl.position ?? "").split("/")[0] ?? "");
    }
    const all = redraftTimelines(rows.map((r) => ({ playerId: r.player_id, week: Number(r.week), pts: Number(r.pts_ppr) || 0 })), pos);
    const through = rows.reduce((m, r) => Math.max(m, Number(r.week) || 0), 0);
    const out = Object.fromEntries(POSITIONS.map((q) => [q, { through, players: {} as PackedRedraft }])) as Record<Pos, Saved>;
    for (const [id, weeks] of all) {
      const q = pos.get(id) as Pos;
      if (out[q] && weeks.some((w) => w.posRank <= KEEP_RANK[q])) out[q].players[id] = packRedraft(weeks);
    }
    return out;
  })().finally(() => setTimeout(() => inflight.delete(k), 60_000));
  inflight.set(k, p);
  return p;
}

async function redraftFor(season: number, week: number, pos: Pos): Promise<Saved> {
  const { durableFeed } = await import("./lab-cache.server");
  // Finished weeks don't change, and the key carries the week, so a copy is good for a day.
  return durableFeed(keyOf(season, week, pos), 24 * 3_600_000, 8 * 86_400_000, async () => {
    const all = await buildAll(season, week);
    // The build covered every position: save the other three too so their first open is a quick read.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const built_at = new Date().toISOString();
    await (supabaseAdmin as unknown as { from: (t: string) => any }).from("lab_cache")
      .upsert(POSITIONS.filter((q) => q !== pos).map((q) => ({ key: keyOf(season, week, q), payload: all[q], built_at })), { onConflict: "key" }).then(() => null, () => null);
    return all[pos];
  });
}

export async function valueTimeline(playerId: string, leagueId: string | null, position: string): Promise<ValueTimeline> {
  const [{ currentWeek }, { supabaseAdmin }, vt, { tradeValueGrade }, { weekForDate, seasonAnchor }, { isSuperflexSlots }] = await Promise.all([
    import("./lineup.server"), import("@/integrations/supabase/client.server"), import("./value-timeline"), import("./trade-scale"), import("./season-week"), import("./league-settings"),
  ]);
  const pos = (POSITIONS as readonly string[]).includes(position) ? (position as Pos) : null;
  const { season, week } = await currentWeek();
  const db = supabaseAdmin as unknown as { from: (t: string) => any };
  const since = new Date(seasonAnchor(season).getTime() - 14 * 86_400_000).toISOString().slice(0, 10);
  const [saved, { data: hist }, { data: top }, { data: topSf }, { data: peers }, settings] = await Promise.all([
    pos ? redraftFor(season, week, pos).catch(() => null) : Promise.resolve(null),
    db.from("dynasty_value_history").select("day, value, sf_value").eq("player_id", playerId).gte("day", since).order("day", { ascending: true }).limit(400),
    db.from("dynasty_values").select("value").order("value", { ascending: false }).limit(1),
    db.from("dynasty_values").select("sf_value").order("sf_value", { ascending: false }).limit(1),
    pos ? db.from("dynasty_values").select("player_id, value, sf_value").eq("position", pos).limit(1000) : Promise.resolve({ data: [] }),
    leagueId ? import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null) : Promise.resolve(null),
  ]);
  const redraft = vt.unpackRedraft(saved?.players[playerId]);
  const maxValue = Number(top?.[0]?.value) || 0, maxSf = Number(topSf?.[0]?.sf_value) || 0;
  const anchor = seasonAnchor(season).getTime();
  const days = ((hist ?? []) as { day: string; value: number; sf_value: number }[]).map((h) => ({ day: String(h.day), value: Number(h.value) || 0, sf: Number(h.sf_value) || 0 })).filter((h) => h.value > 0);
  const market = maxValue > 0
    ? vt.dynastyTimeline(days, (day) => { const t = Date.parse(`${day}T17:00:00Z`); return t < anchor ? 0 : weekForDate(season, new Date(t)); }, (v, sf) => tradeValueGrade(v, sf ? maxSf || maxValue : maxValue))
    : [];
  const last = Math.max(saved?.through ?? 0, market.length ? market[market.length - 1]!.week : 0);
  const list = (peers ?? []) as { player_id: string; value: number; sf_value: number }[];
  const mine = list.find((p) => p.player_id === playerId);
  return {
    season, week, position: pos ?? "",
    dynastyLeague: settings?.format === "dynasty", superflex: settings ? isSuperflexSlots(settings.slots) : false,
    redraft,
    dynasty: vt.dynastyLine(market.map((m) => ({ week: m.week, grade: m.grade })), redraft, last),
    dynastySf: vt.dynastyLine(market.map((m) => ({ week: m.week, grade: m.sfGrade })), redraft, last),
    dynastyRank: mine ? 1 + list.filter((p) => Number(p.value) > Number(mine.value)).length : null,
    dynastySfRank: mine ? 1 + list.filter((p) => Number(p.sf_value) > Number(mine.sf_value)).length : null,
    marketFrom: market.length ? market[0]!.week : null,
  };
}
