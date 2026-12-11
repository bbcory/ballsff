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
import type { ScoringRules } from "./league-settings";

const POSITIONS = ["QB", "RB", "WR", "TE"] as const;
type Pos = (typeof POSITIONS)[number];
interface Saved { through: number; players: PackedRedraft }
/** Players ranked worse than this all season are left out of the saved copy. */
const KEEP_RANK: Record<Pos, number> = { QB: 50, RB: 110, WR: 140, TE: 60 };
const keyOf = (season: number, week: number, pos: string, variant: string) => `value-timeline:redraft:v3:${season}:${week}:${variant}:${pos}`;
interface Variant { key: string; column: "pts_ppr" | "pts_half_ppr" | "pts_std" | null; scoring: ScoringRules | null; superflex: boolean }

export interface ValueTimeline {
  season: number; week: number; position: string;
  /** The league this was opened from: its format decides which line shows first. */
  dynastyLeague: boolean; superflex: boolean;
  /** The scoring the redraft line is built in, in words. */
  redraftScoring: string;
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
function buildAll(season: number, week: number, v: Variant): Promise<Record<Pos, Saved>> {
  const k = `${season}:${week}:${v.key}`;
  const cur = inflight.get(k);
  if (cur) return cur;
  const p = (async () => {
    const [{ supabaseAdmin }, { redraftTimelines, packRedraft, STARTABLE, STARTABLE_SF }, { scoreStatLine }] = await Promise.all([import("@/integrations/supabase/client.server"), import("./value-timeline"), import("./scoring")]);
    // Preset leagues read the saved weekly total; custom scoring reads the raw stat line and scores it under the league's rules.
    const cols = v.column ? `player_id, week, ${v.column}` : "player_id, week, stats_json";
    const base = () => (supabaseAdmin as unknown as { from: (t: string) => any }).from("player_stats").select(cols, { count: "exact" }).eq("season", season).eq("season_type", "regular").lt("week", Math.max(2, week)).order("week").order("player_id");
    const first = await base().range(0, 999);
    const raw = (first.data ?? []) as Record<string, unknown>[];
    const pages = Math.min(60, Math.ceil((first.count ?? raw.length) / 1000));
    for (let i = 1; i < pages; i += 8) {
      const got = await Promise.all(Array.from({ length: Math.min(8, pages - i) }, (_, j) => base().range((i + j) * 1000, (i + j) * 1000 + 999)));
      for (const g of got) raw.push(...((g.data ?? []) as Record<string, unknown>[]));
    }
    const ids = [...new Set(raw.map((r) => String(r["player_id"])))];
    const pos = new Map<string, string>();
    const chunks = Array.from({ length: Math.ceil(ids.length / 300) }, (_, i) => ids.slice(i * 300, i * 300 + 300));
    for (let i = 0; i < chunks.length; i += 6) {
      const got = await Promise.all(chunks.slice(i, i + 6).map((c) => supabaseAdmin.from("nfl_players").select("id, position").in("id", c).limit(300)));
      for (const g of got) for (const pl of (g.data ?? []) as { id: string; position: string | null }[]) pos.set(String(pl.id), String(pl.position ?? "").split("/")[0] ?? "");
    }
    const rows = raw.flatMap((r) => {
      const playerId = String(r["player_id"]), position = pos.get(playerId) ?? "";
      if (!(POSITIONS as readonly string[]).includes(position)) return [];
      const pts = v.column ? Number(r[v.column]) || 0 : scoreStatLine((r["stats_json"] ?? null) as Record<string, number> | null, position, v.scoring!);
      return [{ playerId, week: Number(r["week"]), pts: Math.round(pts * 100) / 100 }];
    });
    const all = redraftTimelines(rows, pos, v.superflex ? STARTABLE_SF : STARTABLE);
    const through = rows.reduce((m, r) => Math.max(m, r.week || 0), 0);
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

async function redraftFor(season: number, week: number, pos: Pos, v: Variant): Promise<Saved> {
  const { durableFeed } = await import("./lab-cache.server");
  // Finished weeks don't change, and the key carries the week, so a copy is good for a day.
  // The key carries the week and only finished weeks are read, so a copy never goes out of date: build it once (it reads a season of stats).
  return durableFeed(keyOf(season, week, pos, v.key), 8 * 86_400_000, 9 * 86_400_000, async () => {
    const all = await buildAll(season, week, v);
    // The build covered every position: save the other three too so their first open is a quick read.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const built_at = new Date().toISOString();
    await (supabaseAdmin as unknown as { from: (t: string) => any }).from("lab_cache")
      .upsert(POSITIONS.filter((q) => q !== pos).map((q) => ({ key: keyOf(season, week, q, v.key), payload: all[q], built_at })), { onConflict: "key" }).then(() => null, () => null);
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
  // The league's scoring and lineup decide which redraft build is read (league settings are cached, so this is quick).
  const settings = leagueId ? await import("./engine.server").then((m) => m.getLeagueSettings(leagueId)).catch(() => null) : null;
  const sfLeague = settings ? isSuperflexSlots(settings.slots) : false;
  const sv = vt.scoringVariant((settings?.scoring ?? null) as unknown as Record<string, unknown> | null, sfLeague);
  const variant: Variant = { ...sv, scoring: settings?.scoring ?? null, superflex: sfLeague };
  const [saved, { data: hist }, { data: top }, { data: topSf }, { data: peers }] = await Promise.all([
    pos ? redraftFor(season, week, pos, variant).catch(() => null) : Promise.resolve(null),
    db.from("dynasty_value_history").select("day, value, sf_value").eq("player_id", playerId).gte("day", since).order("day", { ascending: true }).limit(400),
    db.from("dynasty_values").select("value").order("value", { ascending: false }).limit(1),
    db.from("dynasty_values").select("sf_value").order("sf_value", { ascending: false }).limit(1),
    pos ? db.from("dynasty_values").select("player_id, value, sf_value").eq("position", pos).limit(1000) : Promise.resolve({ data: [] }),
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
    dynastyLeague: settings?.format === "dynasty", superflex: sfLeague,
    redraftScoring: !settings ? "full PPR" : sv.column === "pts_ppr" ? "full PPR" : sv.column === "pts_half_ppr" ? "half PPR" : sv.column === "pts_std" ? "standard scoring" : "your league's custom scoring",
    redraft,
    dynasty: vt.dynastyLine(market.map((m) => ({ week: m.week, grade: m.grade })), redraft, last),
    dynastySf: vt.dynastyLine(market.map((m) => ({ week: m.week, grade: m.sfGrade })), redraft, last),
    dynastyRank: mine ? 1 + list.filter((p) => Number(p.value) > Number(mine.value)).length : null,
    dynastySfRank: mine ? 1 + list.filter((p) => Number(p.sf_value) > Number(mine.sf_value)).length : null,
    marketFrom: market.length ? market[0]!.week : null,
  };
}

/** Every team's roster value by week (value-timeline.ts teamValueLines), saved six hours per league and week. */
export async function teamValueTimeline(leagueId: string) {
  const [{ currentWeek }, { supabaseAdmin }, vt, { weekForDate, seasonAnchor }, { isSuperflexSlots }, { durableFeed }, { getLeagueSettings }] = await Promise.all([
    import("./lineup.server"), import("@/integrations/supabase/client.server"), import("./value-timeline"), import("./season-week"), import("./league-settings"), import("./lab-cache.server"), import("./engine.server"),
  ]);
  const { season, week } = await currentWeek();
  return durableFeed(`team-values:v5:${leagueId}:${season}:${week}`, 6 * 3_600_000, 3 * 86_400_000, async () => {
    const db = supabaseAdmin as unknown as { from: (t: string) => any };
    const [settings, { data: teams }, { data: spots }] = await Promise.all([
      getLeagueSettings(leagueId).catch(() => null),
      db.from("teams_v2").select("id, name, logo_url").eq("league_id", leagueId).order("draft_slot"),
      db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId).limit(1000),
    ]);
    const sf = settings ? isSuperflexSlots(settings.slots) : false;
    const rosters = ((teams ?? []) as { id: string }[]).map((t) => ({ teamId: t.id, playerIds: ((spots ?? []) as { team_id: string; player_id: string }[]).filter((s) => s.team_id === t.id).map((s) => s.player_id) }));
    const ids = [...new Set(rosters.flatMap((r) => r.playerIds))];
    const anchor = seasonAnchor(season).getTime();
    const since = new Date(anchor - 7 * 86_400_000).toISOString().slice(0, 10);
    // One value per player per week is all the chart needs: read each week's last few days, not every day.
    // Only the days the chart draws: the first day values were saved, the last day of each week and today.
    // (Reading every day for every rostered player was seven times the rows for the same picture.)
    const { data: firstRow } = await db.from("dynasty_value_history").select("day").gte("day", since).order("day").limit(1);
    const firstDay = String(firstRow?.[0]?.day ?? since);
    const days = new Set<string>([firstDay, new Date().toISOString().slice(0, 10), new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)]);
    for (let t = anchor + 7 * 86_400_000 - 86_400_000; t < Date.now(); t += 7 * 86_400_000) { days.add(new Date(t).toISOString().slice(0, 10)); days.add(new Date(t - 86_400_000).toISOString().slice(0, 10)); } // two days per week, so one missed save never blanks a week
    const dayList = [...days].filter((d) => d >= firstDay);
    const history: { playerId: string; week: number; value: number }[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      for (let from = 0; from < 20_000; from += 1000) {
        const { data } = await db.from("dynasty_value_history").select("player_id, day, value, sf_value").in("player_id", ids.slice(i, i + 100)).in("day", dayList).order("day").range(from, from + 999);
        for (const h of (data ?? []) as { player_id: string; day: string; value: number; sf_value: number }[]) {
          const t = Date.parse(`${h.day}T17:00:00Z`);
          history.push({ playerId: h.player_id, week: t < anchor ? 0 : weekForDate(season, new Date(t)), value: Number(sf ? h.sf_value || h.value : h.value) || 0 });
        }
        if ((data ?? []).length < 1000) break;
      }
    }
    // Weeks before the app saved values: estimated from each player's first saved value and how he was playing then.
    const variant: Variant = { ...vt.scoringVariant((settings?.scoring ?? null) as unknown as Record<string, unknown> | null, sf), scoring: settings?.scoring ?? null, superflex: sf };
    // Only saved redraft copies are read here (a quick read). Building them is heavy and belongs to the player card;
    // without them the early weeks are simply held flat, and the chart still draws.
    const { data: savedRows } = await db.from("lab_cache").select("key, payload").in("key", POSITIONS.map((q) => keyOf(season, week, q, variant.key)));
    const saved = ((savedRows ?? []) as { payload: Saved | null }[]).map((r) => r.payload);
    const redraft = new Map<string, { week: number; grade: number }[]>();
    for (const s of saved) for (const [id, packed] of Object.entries(s?.players ?? {})) redraft.set(id, vt.unpackRedraft(packed).map((p) => ({ week: p.week, grade: p.grade })));
    const est = vt.backfillValues(history, redraft);
    const lines = vt.teamValueLines(rosters, [...est.rows, ...history.filter((h) => h.week >= 1)]);
    const counts = { players: ids.length, withValues: new Set(history.map((h) => h.playerId)).size };
    // Breakdown for a tapped team: every player's Value Grade now (the public 1-99 scale, never the raw
    // market number) and how it moved since values were first saved, plus where the roster's value sits by position.
    const { tradeValueGrade } = await import("./trade-scale");
    const { data: topRow } = await db.from("dynasty_values").select(sf ? "sf_value" : "value").order(sf ? "sf_value" : "value", { ascending: false }).limit(1);
    const top = Number((topRow?.[0] as Record<string, number> | undefined)?.[sf ? "sf_value" : "value"]) || 0;
    const info = new Map<string, { name: string; pos: string }>();
    for (let i = 0; i < ids.length; i += 300) {
      const { data: ps } = await db.from("nfl_players").select("id, full_name, position").in("id", ids.slice(i, i + 300)).limit(300);
      for (const pl of (ps ?? []) as { id: string; full_name: string | null; position: string | null }[]) info.set(String(pl.id), { name: pl.full_name ?? "Player", pos: String(pl.position ?? "").split("/")[0] ?? "" });
    }
    const firstVal = new Map<string, number>(), lastVal = new Map<string, number>();
    for (const h of history) { if (!(h.week >= 1) || !(h.value > 0)) continue; if (h.week === (est.realFrom ?? h.week) || !firstVal.has(h.playerId)) firstVal.set(h.playerId, h.value); lastVal.set(h.playerId, h.value); }
    const breakdown = (playerIds: string[]) => {
      const players = playerIds.map((id) => {
        const now = lastVal.get(id) ?? 0, start = firstVal.get(id) ?? now;
        const grade = top > 0 && now > 0 ? tradeValueGrade(now, top) : 0;
        return { id, name: info.get(id)?.name ?? "Player", pos: info.get(id)?.pos ?? "", grade, change: top > 0 && now > 0 && start > 0 ? grade - tradeValueGrade(start, top) : 0, raw: now };
      }).sort((a, b) => b.raw - a.raw);
      const total = players.reduce((t, p) => t + p.raw, 0);
      const share = (["QB", "RB", "WR", "TE"] as const).map((pos) => ({ pos, pct: total > 0 ? Math.round((players.filter((p) => p.pos === pos).reduce((t, p) => t + p.raw, 0) / total) * 100) : 0 }));
      return { players: players.map(({ raw: _r, ...p }) => p), share };
    };
    return { week, superflex: sf, /** First week with real saved values; earlier weeks are estimates. */ realFrom: est.realFrom, counts, teams: ((teams ?? []) as { id: string; name: string; logo_url: string | null }[]).map((t) => ({ teamId: t.id, name: t.name, logo: t.logo_url, points: lines.find((l) => l.teamId === t.id)?.points ?? [], ...breakdown(rosters.find((r) => r.teamId === t.id)?.playerIds ?? []) })) };
  });
}
