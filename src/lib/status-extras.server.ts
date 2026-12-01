import { pagedQuery } from "@/lib/paged-read";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import { matchInjury } from "@/lib/injury-library";
import { recoveryRange, type Stint } from "@/lib/injury-cases";
import type { StatusEntry } from "@/lib/status-board";

import type { NextGame, StatusExtra, Returning } from "@/lib/status-board";
export type { NextGame, StatusExtra, Returning };

const cache = new Map<SportKey, { at: number; data: Awaited<ReturnType<typeof build>> }>();
const TTL = 10 * 60_000;

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

export async function nextGames(sport: SportKey): Promise<Record<string, NextGame>> {
  type C = { homeAway?: string; team?: { id?: string; abbreviation?: string; logo?: string } };
  type J = { events?: Array<{ date?: string; status?: { type?: { state?: string } }; competitions?: Array<{ competitors?: C[] }> }> };
  const base = `https://site.api.espn.com/apis/site/v2/sports/${sportConfig(sport).path}/scoreboard`;
  const days = Array.from({ length: 9 }, (_, i) => ymd(new Date(Date.now() + i * 86_400_000)));
  const pages = await Promise.all(days.map((d) => fetch(`${base}?dates=${d}&limit=300`, { signal: AbortSignal.timeout(6000), headers: { "user-agent": "curl/8.5.0" } }).then((r) => (r.ok ? (r.json() as Promise<J>) : null)).catch(() => null)));
  const json: J = { events: pages.flatMap((p) => p?.events ?? []) };
  const out: Record<string, NextGame> = {};
  const evs = [...(json.events ?? [])].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  for (const e of evs) {
    if (e.status?.type?.state === "post") continue;
    const cs = e.competitions?.[0]?.competitors ?? [];
    for (const c of cs) {
      const id = c.team?.id;
      const o = cs.find((x) => x !== c);
      if (!id || !o || out[id]) continue;
      out[id] = { date: e.date ?? "", opp: o.team?.abbreviation ?? "", oppLogo: o.team?.logo ?? "", home: c.homeAway === "home" };
    }
  }
  return out;
}

async function build(sport: SportKey, rows: StatusEntry[]) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { readMarketRoster } = await import("@/lib/market-roster.server");
  const ids = [...new Set(rows.map((r) => r.athleteId).filter(Boolean))];
  const keys = [...new Set(rows.map((r) => matchInjury(r.reason, r.detail)?.key).filter((k): k is string => !!k))];
  const since5 = new Date(Date.now() - 5 * 365 * 86_400_000).toISOString().slice(0, 10);
  const recent = new Date(Date.now() - 4 * 86_400_000).toISOString().slice(0, 10);

  const [market, games, openRes, histRes, backRes] = await Promise.all([
    readMarketRoster(sport).catch(() => null),
    nextGames(sport).catch(() => ({})),
    pagedQuery(db.from("injury_stints").select("athlete_id, started_on").eq("sport", sport).is("returned_on", null), 4000),
    keys.length
      ? pagedQuery(db.from("injury_stints").select("*").eq("sport", sport).in("injury_key", keys).gte("started_on", since5), 8000)
      : Promise.resolve({ data: [] as Record<string, unknown>[] }),
    db.from("injury_stints").select("athlete_id, name, position, team_code, started_on, returned_on, worst_level").eq("sport", sport).gte("returned_on", recent).eq("worst_level", "out").limit(400),
  ]);
  const mk = market?.players ?? {};
  const openBy = new Map((openRes.data ?? []).map((o) => [o.athlete_id as string, o.started_on as string]));
  const stints: Stint[] = (histRes.data ?? []).map((r) => {
    const x = r as Record<string, unknown>;
    return { sport, athleteId: String(x["athlete_id"]), name: String(x["name"] ?? ""), position: String(x["position"] ?? ""), teamCode: String(x["team_code"] ?? ""), injuryKey: (x["injury_key"] as string) ?? null, region: (x["region"] as string) ?? null, startedOn: String(x["started_on"]), returnedOn: (x["returned_on"] as string) ?? null, worstLevel: String(x["worst_level"] ?? "") };
  });

  // NFL: projections and the healthy next man up at the same team + position.
  const proj = new Map<string, { proj: number; team: string; pos: string }>();
  const fill = new Map<string, { name: string; proj: number; espn: string | null }>();
  if (sport === "nfl" && ids.length) {
    for (let i = 0; i < ids.length; i += 200) {
      const { data } = await db.from("nfl_players").select("espn_id, proj_ppr, nfl_team, position").in("espn_id", ids.slice(i, i + 200));
      for (const p of data ?? []) if (p.espn_id) proj.set(p.espn_id, { proj: p.proj_ppr, team: p.nfl_team, pos: p.position });
    }
    const teams = [...new Set([...proj.values()].map((p) => p.team))];
    if (teams.length) {
      const { data } = await pagedQuery(db.from("nfl_players").select("full_name, proj_ppr, nfl_team, position, espn_id, injury_status").in("nfl_team", teams).eq("is_active", true).in("position", ["QB", "RB", "WR", "TE"]).gt("proj_ppr", 0), 3000);
      const hurt = new Set(ids);
      for (const p of (data ?? []).sort((a, b) => b.proj_ppr - a.proj_ppr)) {
        if (p.espn_id && hurt.has(p.espn_id)) continue;
        if (/out|ir|doubt/i.test(p.injury_status ?? "")) continue;
        const k = `${p.nfl_team}|${p.position}`;
        if (!fill.has(k)) fill.set(k, { name: p.full_name, proj: p.proj_ppr, espn: p.espn_id });
      }
    }
  }

  // Basketball, baseball, hockey: per-game fantasy projection and the healthy next man up.
  if ((sport === "nba" || sport === "mlb" || sport === "nhl") && ids.length) {
    const { loadPool } = await import("@/lib/hoops.server");
    const { FANTASY_SPORTS } = await import("@/lib/fantasy-sports");
    const pool = await loadPool(db, FANTASY_SPORTS[sport].defaultPoints, sport).catch(() => []);
    const hurt = new Set(ids);
    const byKey = new Map<string, typeof pool>();
    for (const p of pool) {
      const k = `${p.team}|${p.positions[0] ?? ""}`;
      (byKey.get(k) ?? byKey.set(k, []).get(k)!).push(p);
    }
    for (const list of byKey.values()) list.sort((a, b) => b.proj - a.proj);
    for (const p of pool) {
      if (!hurt.has(p.id)) continue;
      proj.set(p.id, { proj: p.proj, team: p.team ?? "", pos: p.positions[0] ?? "" });
      // Only regulars get a "next up": the best healthy teammate at his position ranked below him.
      const list = byKey.get(`${p.team}|${p.positions[0] ?? ""}`) ?? [];
      if (list.indexOf(p) > 2 || p.proj <= 0) continue;
      const next = list.find((x) => x.proj < p.proj && x.proj > 0 && !hurt.has(x.id) && !/out|injur|doubt|suspen/i.test(x.injury ?? ""));
      if (next) fill.set(`id:${p.id}`, { name: next.name, proj: next.proj, espn: next.id });
    }
  }

  const round = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10) / 10 : null);
  const extras: Record<string, StatusExtra> = {};
  for (const r of rows) {
    if (!r.athleteId) continue;
    const key = matchInjury(r.reason, r.detail)?.key;
    const rec = key ? recoveryRange(stints, key, r.position) : null;
    const p = proj.get(r.athleteId);
    const f = fill.get(`id:${r.athleteId}`) ?? (sport === "nfl" && p ? fill.get(`${p.team}|${p.pos}`) : undefined);
    extras[r.athleteId] = {
      since: openBy.get(r.athleteId) ?? null,
      rostered: round(mk[r.athleteId]?.rostered),
      rosteredChange: round(mk[r.athleteId]?.change),
      proj: p && p.proj > 0 ? round(p.proj) : null,
      fillIn: f ? { name: f.name, proj: round(f.proj), rostered: f.espn ? round(mk[f.espn]?.rostered) : null } : null,
      recovery: rec ? { median: rec.medianWeeks, low: rec.lowWeeks, high: rec.highWeeks, cases: rec.cases, playedThrough: rec.playedThroughPct } : null,
    };
  }
  const onBoard = new Set(ids);
  const returning: Returning[] = (backRes.data ?? [])
    .filter((b) => !onBoard.has(b.athlete_id as string))
    .map((b) => ({ athleteId: b.athlete_id as string, name: b.name as string, position: b.position as string, teamCode: b.team_code as string, returnedOn: b.returned_on as string, startedOn: b.started_on as string, rostered: round(mk[b.athlete_id as string]?.rostered) }))
    .filter((b) => (b.rostered ?? 0) >= 20)
    .sort((a, b) => (b.rostered ?? 0) - (a.rostered ?? 0))
    .slice(0, 10);
  return { extras, games, returning };
}

/** Extra context for the Status board. Missing values stay null — never guessed. */
export async function getStatusExtras(sport: SportKey) {
  const empty = { extras: {} as Record<string, StatusExtra>, games: {} as Record<string, NextGame>, returning: [] as Returning[] };
  const { isStatusSport } = await import("@/lib/status-board");
  if (!isStatusSport(sport)) return empty;
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const { getStatusBoard } = await import("@/lib/status-board.server");
  const { durableFeed } = await import("@/lib/lab-cache.server");
  // Durable copy (fresh 10 min, served instantly up to 3 h while it rebuilds) so a cold server never waits on ESPN + the database.
  const data = await durableFeed(`status-extras:v2:${sport}`, TTL, 3 * 60 * 60_000, async () =>
    build(sport, await getStatusBoard(sport).catch(() => [] as StatusEntry[])),
  );
  cache.set(sport, { at: Date.now(), data });
  return data;
}
