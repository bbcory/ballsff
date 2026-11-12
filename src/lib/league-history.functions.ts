import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { suggestTeam } from "./league-history";
import { confirmedHistoryGames, historyRosterRows, historySeason, type HistorySource } from "./espn-history";
import { historySource, historyJson } from "./espn-history.server";



async function admin(ctx: { supabase: any; userId: string }) {
  const { data } = await ctx.supabase.rpc("has_role", { _user_id: ctx.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

interface SeasonPull {
  teams: { id: number; name: string; ownerIds: string[]; ownerName: string }[];
  games: { week: number; home: number; away: number; hp: number; ap: number; playoff: boolean }[];
}

async function pullSeason(source: HistorySource, season: number, cookie: string | null): Promise<SeasonPull> {
  const d = await historyJson(source, season, "view=mTeam&view=mMatchupScore&view=mSettings", cookie);
  const members = new Map<string, string>();
  for (const m of d.members ?? []) members.set(String(m.id), [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.displayName || "");
  const teams = (d.teams ?? []).map((t: any) => {
    const ownerIds = (t.owners ?? (t.primaryOwner ? [t.primaryOwner] : [])).map(String);
    const name = String(t.name ?? [t.location, t.nickname].filter(Boolean).join(" ") ?? `Team ${t.id}`);
    return { id: Number(t.id), name, ownerIds, ownerName: ownerIds.map((o: string) => members.get(o)).filter(Boolean).join(", ") };
  });
  const games = confirmedHistoryGames(d);
  return { teams, games };
}

export const getHistoryAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const [{ data: cred }, { data: franchises }, { data: teams }, { data: games }] = await Promise.all([
      a.from("league_espn_credentials").select("updated_at,swid,espn_s2").eq("league_id", data.leagueId).maybeSingle(),
      a.from("league_history_franchises").select("id, season, espn_team_id, team_name, owner_name, owner_ids, team_id, former_label").eq("league_id", data.leagueId).order("season").order("espn_team_id"),
      a.from("teams_v2").select("id, name").eq("league_id", data.leagueId).order("name"),
      a.from("league_history_matchups").select("season").eq("league_id", data.leagueId),
    ]);
    const source = await historySource(a, data.leagueId);
    let availableSeasons: number[] = [];
    let sourceError: string | null = null;
    try {
      const current = await historyJson(source, source.season, "view=mTeam&view=mSettings", cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null);
      availableSeasons = [...(current.status?.previousSeasons ?? []).map((s: number) => historySeason(source, s)), source.season];
    } catch (e) { sourceError = e instanceof Error ? e.message : "ESPN unavailable"; }
    const counts: Record<string, number> = {};
    for (const g of games ?? []) counts[g.season] = (counts[g.season] ?? 0) + 1;
    return { source, availableSeasons, sourceError, hasCreds: Boolean(cred), credsUpdated: (cred?.updated_at as string) ?? null, franchises: franchises ?? [], teams: teams ?? [], counts };
  });

export const saveEspnCreds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; swid: string; espnS2: string }) => {
    const swid = String(d.swid).trim();
    const espnS2 = decodeURIComponent(String(d.espnS2).trim());
    if (!/^\{?[0-9A-Fa-f-]{36}\}?$/.test(swid)) throw new Error("SWID should look like {XXXXXXXX-XXXX-...}");
    if (espnS2.length < 50) throw new Error("espn_s2 looks too short");
    return { leagueId: String(d.leagueId), swid: swid.startsWith("{") ? swid : `{${swid}}`, espnS2 };
  })
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const cookie = `SWID=${data.swid}; espn_s2=${data.espnS2}`;
    const source = await historySource(a, data.leagueId);
    await pullSeason(source, source.season, cookie); // test the selected league before saving
    const { error } = await a.from("league_espn_credentials").upsert({ league_id: data.leagueId, swid: data.swid, espn_s2: data.espnS2, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const importHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; seasons: number[] }) => ({
    leagueId: String(d.leagueId),
    seasons: (d.seasons ?? []).map(Number).filter((s) => Number.isInteger(s) && s >= 2010 && s <= new Date().getFullYear()),
  }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", data.leagueId).maybeSingle();
    const source = await historySource(a, data.leagueId);
    const cookie = cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null;

    // Owner GUIDs only; conflicting ownership stays unresolved for manual mapping.
    const [{ data: teams }, { data: existing }] = await Promise.all([
      a.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
      a.from("league_history_franchises").select("season, espn_team_id, owner_ids, team_id, former_label").eq("league_id", data.leagueId),
    ]);
    const ownerToTeam: Map<string, string> = new Map();
    const conflicted = new Set<string>();
    const mapOwner = (owner: string, team: string) => {
      if (conflicted.has(owner)) return;
      const old = ownerToTeam.get(owner);
      if (old && old !== team) { ownerToTeam.delete(owner); conflicted.add(owner); }
      else ownerToTeam.set(owner, team);
    };
    for (const f of existing ?? []) if (f.team_id) for (const o of f.owner_ids ?? []) mapOwner(o, f.team_id);
    try {
      const cur = await pullSeason(source, source.season, cookie);
      const validTeams = new Set((teams ?? []).map((t: any) => String(t.id)));
      const byEspn = new Map(Object.entries(source.teams).filter(([, id]) => validTeams.has(id)));
      for (const f of existing ?? []) if (f.season === source.season && f.team_id && validTeams.has(f.team_id)) byEspn.set(String(f.espn_team_id), f.team_id);
      for (const t of cur.teams) {
        const id = byEspn.get(String(t.id));
        if (id) for (const o of t.ownerIds) mapOwner(o, String(id));
      }
    } catch { /* current season optional for suggestions */ }
    const prev = new Map((existing ?? []).map((f: any) => [`${f.season}:${f.espn_team_id}`, f]));

    const summary: { season: number; teams: number; games: number; error?: string }[] = [];
    for (const season of data.seasons) {
      try {
        const s = await pullSeason(source, season, cookie);
        const rows = s.teams.map((t) => {
          const old = prev.get(`${season}:${t.id}`) as any;
          const keep = old && (old.team_id || old.former_label);
          return {
            league_id: data.leagueId, season, espn_team_id: t.id, owner_ids: t.ownerIds, team_name: t.name, owner_name: t.ownerName,
            team_id: keep ? old.team_id : (season === source.season ? source.teams[String(t.id)] ?? suggestTeam(t.ownerIds, ownerToTeam) : suggestTeam(t.ownerIds, ownerToTeam)),
            former_label: keep ? old.former_label : null,
            updated_at: new Date().toISOString(),
          };
        });
        const { error: fe } = await a.from("league_history_franchises").upsert(rows, { onConflict: "league_id,season,espn_team_id" });
        if (fe) throw new Error(fe.message);
        if (s.games.length) {
          const { error: me } = await a.from("league_history_matchups").upsert(
            s.games.map((g) => ({ league_id: data.leagueId, season, week: g.week, home_espn_id: g.home, away_espn_id: g.away, home_pts: g.hp, away_pts: g.ap, is_playoff: g.playoff })), { onConflict: "league_id,season,week,home_espn_id" },
          );
          if (me) throw new Error(me.message);
        }
        summary.push({ season, teams: rows.length, games: s.games.length });
      } catch (e) {
        summary.push({ season, teams: 0, games: 0, error: e instanceof Error ? e.message : "Failed" });
      }
    }
    await a.from("lab_cache").delete().like("key", `lore:%:${data.leagueId}`);
    return { summary };
  });

export const saveHistoryMapping = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; rows: { id: string; team_id: string | null; former_label: string | null }[] }) => ({
    leagueId: String(d.leagueId),
    rows: (d.rows ?? []).map((r) => ({ id: String(r.id), team_id: r.team_id || null, former_label: r.team_id ? null : (r.former_label?.trim().slice(0, 60) || null) })),
  }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { data: leagueTeams, error: teamError } = await a.from("teams_v2").select("id").eq("league_id", data.leagueId);
    if (teamError) throw new Error(teamError.message);
    const allowed = new Set((leagueTeams ?? []).map((t: any) => t.id));
    if (data.rows.some((r) => r.team_id && !allowed.has(r.team_id))) throw new Error("Mapped teams must belong to this league");
    for (const r of data.rows) {
      const { error } = await a.from("league_history_franchises")
        .update({ team_id: r.team_id, former_label: r.former_label, updated_at: new Date().toISOString() })
        .eq("id", r.id).eq("league_id", data.leagueId);
      if (error) throw new Error(error.message);
    }
    await a.from("lab_cache").delete().like("key", `lore:%:${data.leagueId}`);
    return { ok: true, saved: data.rows.length };
  });

/** Box scores (every rostered player, every week), draft board and rebuilt trades for one imported season. */
export const importHistoryDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number; startPeriod?: number }) => ({ leagueId: String(d.leagueId), season: Number(d.season), startPeriod: Math.max(1, Math.floor(d.startPeriod ?? 1)) }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", data.leagueId).maybeSingle();
    const source = await historySource(a, data.leagueId);
    const cookie = cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null;
    const { season, leagueId } = data;
    const base = await historyJson(source, season, "view=mSettings&view=mDraftDetail&view=mTeam&view=mMatchupScore", cookie);
    const last = Number(base.status?.finalScoringPeriod ?? base.settings?.scheduleSettings?.matchupPeriodCount ?? 17) || 17;
    const rows: any[] = [];
    const names = new Map<string, { name: string; pos: string }>();
    const lastAvailable = season === source.season ? Math.min(last, Number(base.status?.latestScoringPeriod ?? 0)) : last;
    const endPeriod = Math.min(lastAvailable, data.startPeriod + 11);
    const weeks = Array.from({ length: Math.max(0, endPeriod - data.startPeriod + 1) }, (_, i) => i + data.startPeriod);
    for (let i = 0; i < weeks.length; i += 6) {
      const chunk = await Promise.all(weeks.slice(i, i + 6).map((w) => historyJson(source, season, `view=mMatchup&view=mMatchupScore&scoringPeriodId=${w}`, cookie).then((d) => ({ w, d }))));
      for (const { w, d } of chunk) {
        const daily = historyRosterRows(source, leagueId, season, w, d, base);
        for (const r of daily) names.set(r.player_espn_id, { name: r.player_name, pos: r.position });
        rows.push(...daily);
      }
    }
    const dedup = [...new Map(rows.map((r) => [`${r.week}:${r.espn_team_id}:${r.player_espn_id}`, r])).values()];
    for (let i = 0; i < dedup.length; i += 800) {
      const { error } = await a.from("league_history_rosters").upsert(dedup.slice(i, i + 800), { onConflict: "league_id,season,week,espn_team_id,player_espn_id" });
      if (error) throw new Error(error.message);
    }
    const picks = (base.draftDetail?.picks ?? []).map((p: any) => {
      const pid = String(p.playerId);
      return { league_id: leagueId, season, overall_pick: Number(p.overallPickNumber), round: Number(p.roundId), espn_team_id: Number(p.teamId), player_espn_id: pid, player_name: names.get(pid)?.name ?? "", position: names.get(pid)?.pos ?? "", keeper: Boolean(p.keeper) };
    });
    if (picks.length) {
      const { error } = await a.from("league_history_drafts").upsert(picks, { onConflict: "league_id,season,overall_pick" });
      if (error) throw new Error(error.message);
    }
    // Trades: ESPN hides trade items, so rebuild them from roster snapshots.
    const { tradesFromRosters } = await import("./league-lore");
    const savedRows: any[] = [];
    if (source.sport === "nfl" && endPeriod >= lastAvailable) for (let from = 0; ; from += 1000) {
      const { data: part, error } = await a.from("league_history_rosters").select("week,espn_team_id,player_espn_id,player_name,position,slot,points").eq("league_id", leagueId).eq("season", season).order("id").range(from, from + 999);
      if (error) throw new Error(error.message);
      savedRows.push(...(part ?? [])); if (!part || part.length < 1000) break;
    }
    const lore = (source.sport === "nba" ? [] : savedRows ?? []).map((r: any) => ({ season, week: r.week, team: String(r.espn_team_id), player: r.player_espn_id, name: r.player_name, pos: r.position, slot: r.slot, pts: r.points }));
    const trades = tradesFromRosters(lore, season);
    const coveredPeriods = new Set(savedRows.map((r) => Number(r.week)));
    const complete = Array.from({ length: lastAvailable }, (_, i) => i + 1).every((w) => coveredPeriods.has(w));
    if (endPeriod >= lastAvailable && source.sport === "nfl" && !complete) throw new Error("Import all earlier scoring periods before rebuilding trades; existing trades were preserved");
    if (complete && source.sport === "nfl") { const { error } = await a.from("league_history_trades").delete().eq("league_id", leagueId).eq("season", season); if (error) throw new Error(error.message); }
    if (complete && trades.length) {
      const { error } = await a.from("league_history_trades").insert(trades.map((t) => ({ league_id: leagueId, season, week: t.week, team_a: Number(t.teamA), team_b: Number(t.teamB), a_gets: t.aGets, b_gets: t.bGets })));
      if (error) throw new Error(error.message);
    }
    await a.from("lab_cache").delete().like("key", `lore:%:${leagueId}`);
    return { season, rows: dedup.length, picks: picks.length, trades: trades.length, nextPeriod: endPeriod < lastAvailable ? endPeriod + 1 : null, totalPeriods: lastAvailable };
  });

/* ------------------------------------------------------------ ESPN trade check */

const moveSchema = z.object({ player: z.string().regex(/^-?\d{1,10}$/), from: z.number().int().min(1).max(99), to: z.number().int().min(1).max(99) });

/** Compare every trade ESPN knows about (activity log, transaction log, weekly rosters) with the app's, for one season. */
export const auditEspnTradeHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), season: z.number().int().min(2000).max(2100).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { auditSeason } = await import("./espn-trade-audit.server");
    return auditSeason(a, data.leagueId, data.season);
  });

/** Add a trade the check found missing, or one typed by hand. */
export const addHistoryTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), season: z.number().int().min(2000).max(2100), week: z.number().int().min(1).max(25), moves: z.array(moveSchema).min(2).max(30), origin: z.enum(["espn", "manual"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { addTrade } = await import("./espn-trade-audit.server");
    const { isTrade } = await import("./espn-trade-audit");
    if (!isTrade(data.moves)) throw new Error("Each team in a trade has to give and get at least one player.");
    return { written: await addTrade(a, data.leagueId, data.season, data.week, data.moves, data.origin) };
  });

/** Remove a trade added by the check or by hand (duplicates, mistakes). */
export const removeHistoryTrade = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), season: z.number().int().min(2000).max(2100), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { removeTrade } = await import("./espn-trade-audit.server");
    await removeTrade(a, data.leagueId, data.season, data.id);
    return { ok: true };
  });

export const searchHistoryTradePlayers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), season: z.number().int().min(2000).max(2100), q: z.string().max(40) }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { searchTradePlayers } = await import("./espn-trade-audit.server");
    return searchTradePlayers(a, data.leagueId, data.season, data.q);
  });

/** Trade list import: match a pasted (or the saved 2026) trade list to the league for the admin to confirm. */
export const previewTradeListFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ leagueId: z.string().uuid(), text: z.string().max(40_000) }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { previewTradeList } = await import("./trade-import.server");
    return previewTradeList(a, data.leagueId, data.text);
  });

const listMove = z.object({ player: z.string().min(1).max(64), from: z.string().uuid(), to: z.string().uuid() });

/** Write the confirmed trades, oldest first (skips ones the app already has). */
export const importTradeListFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    leagueId: z.string().uuid(),
    rows: z.array(z.object({ at: z.string().datetime(), week: z.number().int().min(1).max(25), moves: z.array(listMove).min(2).max(30), replace: z.array(z.string().uuid()).max(5) })).min(1).max(150),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { importTradeList } = await import("./trade-import.server");
    return importTradeList(a, data.leagueId, data.rows);
  });
