import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { suggestTeam } from "./league-history";

const LEAGUE_ID = "1275383238";
const BASE = "https://lm-api-reads.fantasy.espn.com/apis/v3/games/ffl/seasons";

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

async function pullSeason(season: number, cookie: string | null): Promise<SeasonPull> {
  const url = `${BASE}/${season}/segments/0/leagues/${LEAGUE_ID}?view=mTeam&view=mMatchupScore&view=mSettings`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0", accept: "application/json", ...(cookie ? { cookie } : {}) } });
  if (!res.ok) throw new Error(res.status === 401 ? `ESPN refused ${season} (cookies missing or expired)` : `ESPN returned ${res.status} for ${season}`);
  const d = (await res.json()) as any;
  const members = new Map<string, string>();
  for (const m of d.members ?? []) members.set(String(m.id), [m.firstName, m.lastName].filter(Boolean).join(" ").trim() || m.displayName || "");
  const teams = (d.teams ?? []).map((t: any) => {
    const ownerIds = (t.owners ?? (t.primaryOwner ? [t.primaryOwner] : [])).map(String);
    const name = String(t.name ?? [t.location, t.nickname].filter(Boolean).join(" ") ?? `Team ${t.id}`);
    return { id: Number(t.id), name, ownerIds, ownerName: ownerIds.map((o: string) => members.get(o)).filter(Boolean).join(", ") };
  });
  const games = (d.schedule ?? [])
    .filter((g: any) => g.home?.teamId != null && g.away?.teamId != null && g.winner && g.winner !== "UNDECIDED")
    .map((g: any) => ({
      week: Number(g.matchupPeriodId),
      home: Number(g.home.teamId),
      away: Number(g.away.teamId),
      hp: Number(g.home.totalPoints ?? 0),
      ap: Number(g.away.totalPoints ?? 0),
      playoff: g.playoffTierType === "WINNERS_BRACKET",
    }));
  return { teams, games };
}

export const getHistoryAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId) }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const [{ data: cred }, { data: franchises }, { data: teams }, { data: games }] = await Promise.all([
      a.from("league_espn_credentials").select("updated_at").eq("league_id", data.leagueId).maybeSingle(),
      a.from("league_history_franchises").select("id, season, espn_team_id, team_name, owner_name, owner_ids, team_id, former_label").eq("league_id", data.leagueId).order("season").order("espn_team_id"),
      a.from("teams_v2").select("id, name").eq("league_id", data.leagueId).order("name"),
      a.from("league_history_matchups").select("season").eq("league_id", data.leagueId),
    ]);
    const counts: Record<string, number> = {};
    for (const g of games ?? []) counts[g.season] = (counts[g.season] ?? 0) + 1;
    return { hasCreds: Boolean(cred), credsUpdated: (cred?.updated_at as string) ?? null, franchises: franchises ?? [], teams: teams ?? [], counts };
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
    await pullSeason(2024, cookie); // test before saving
    const { error } = await a.from("league_espn_credentials").upsert({ league_id: data.leagueId, swid: data.swid, espn_s2: data.espnS2, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const importHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; seasons: number[] }) => ({
    leagueId: String(d.leagueId),
    seasons: (d.seasons ?? []).map(Number).filter((s) => s >= 2010 && s <= 2025),
  }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", data.leagueId).maybeSingle();
    if (!cred) throw new Error("Save your ESPN cookies first");
    const cookie = `SWID=${cred.swid}; espn_s2=${cred.espn_s2}`;

    // Owner GUID -> current team: from existing mappings, then from the current ESPN season by team name.
    const [{ data: teams }, { data: existing }] = await Promise.all([
      a.from("teams_v2").select("id, name").eq("league_id", data.leagueId),
      a.from("league_history_franchises").select("season, espn_team_id, owner_ids, team_id, former_label").eq("league_id", data.leagueId),
    ]);
    const ownerToTeam: Map<string, string> = new Map();
    for (const f of existing ?? []) if (f.team_id) for (const o of f.owner_ids ?? []) ownerToTeam.set(o, f.team_id);
    try {
      const cur = await pullSeason(2026, cookie);
      const byName = new Map((teams ?? []).map((t: any) => [String(t.name).trim().toLowerCase(), t.id as string]));
      for (const t of cur.teams) {
        const id = byName.get(t.name.trim().toLowerCase());
        if (id) for (const o of t.ownerIds) if (!ownerToTeam.has(o)) ownerToTeam.set(o, String(id));
      }
    } catch { /* current season optional for suggestions */ }
    const prev = new Map((existing ?? []).map((f: any) => [`${f.season}:${f.espn_team_id}`, f]));

    const summary: { season: number; teams: number; games: number; error?: string }[] = [];
    for (const season of data.seasons) {
      try {
        const s = await pullSeason(season, cookie);
        const rows = s.teams.map((t) => {
          const old = prev.get(`${season}:${t.id}`) as any;
          const keep = old && (old.team_id || old.former_label);
          return {
            league_id: data.leagueId, season, espn_team_id: t.id, owner_ids: t.ownerIds, team_name: t.name, owner_name: t.ownerName,
            team_id: keep ? old.team_id : suggestTeam(t.ownerIds, ownerToTeam),
            former_label: keep ? old.former_label : null,
            updated_at: new Date().toISOString(),
          };
        });
        const { error: fe } = await a.from("league_history_franchises").upsert(rows, { onConflict: "league_id,season,espn_team_id" });
        if (fe) throw new Error(fe.message);
        await a.from("league_history_matchups").delete().eq("league_id", data.leagueId).eq("season", season);
        if (s.games.length) {
          const { error: me } = await a.from("league_history_matchups").insert(
            s.games.map((g) => ({ league_id: data.leagueId, season, week: g.week, home_espn_id: g.home, away_espn_id: g.away, home_pts: g.hp, away_pts: g.ap, is_playoff: g.playoff })),
          );
          if (me) throw new Error(me.message);
        }
        summary.push({ season, teams: rows.length, games: s.games.length });
      } catch (e) {
        summary.push({ season, teams: 0, games: 0, error: e instanceof Error ? e.message : "Failed" });
      }
    }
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
    for (const r of data.rows) {
      const { error } = await a.from("league_history_franchises")
        .update({ team_id: r.team_id, former_label: r.former_label, updated_at: new Date().toISOString() })
        .eq("id", r.id).eq("league_id", data.leagueId);
      if (error) throw new Error(error.message);
    }
    return { ok: true, saved: data.rows.length };
  });

const SLOT: Record<number, string> = { 0: "QB", 1: "TQB", 2: "RB", 3: "RB/WR", 4: "WR", 5: "WR/TE", 6: "TE", 7: "OP", 16: "D/ST", 17: "K", 20: "BE", 21: "IR", 23: "FLEX", 24: "ER" };
const POS: Record<number, string> = { 1: "QB", 2: "RB", 3: "WR", 4: "TE", 5: "K", 16: "D/ST" };

async function espnJson(season: number, query: string, cookie: string) {
  const res = await fetch(`${BASE}/${season}/segments/0/leagues/${LEAGUE_ID}?${query}`, { headers: { "User-Agent": "Mozilla/5.0", accept: "application/json", cookie } });
  if (!res.ok) throw new Error(res.status === 401 ? `ESPN refused ${season} (cookies expired?)` : `ESPN returned ${res.status} for ${season}`);
  return (await res.json()) as any;
}

/** Box scores (every rostered player, every week), draft board and rebuilt trades for one imported season. */
export const importHistoryDetail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; season: number }) => ({ leagueId: String(d.leagueId), season: Number(d.season) }))
  .handler(async ({ data, context }) => {
    const a = await admin(context);
    const { data: cred } = await a.from("league_espn_credentials").select("swid, espn_s2").eq("league_id", data.leagueId).maybeSingle();
    if (!cred) throw new Error("Save your ESPN cookies first");
    const cookie = `SWID=${cred.swid}; espn_s2=${cred.espn_s2}`;
    const { season, leagueId } = data;
    const base = await espnJson(season, "view=mSettings&view=mDraftDetail", cookie);
    const last = Number(base.status?.finalScoringPeriod ?? base.settings?.scheduleSettings?.matchupPeriodCount ?? 17) || 17;
    const rows: any[] = [];
    const names = new Map<string, { name: string; pos: string }>();
    const weeks = Array.from({ length: last }, (_, i) => i + 1);
    for (let i = 0; i < weeks.length; i += 6) {
      const chunk = await Promise.all(weeks.slice(i, i + 6).map((w) => espnJson(season, `view=mMatchup&view=mMatchupScore&scoringPeriodId=${w}`, cookie).then((d) => ({ w, d }))));
      for (const { w, d } of chunk) {
        for (const g of d.schedule ?? []) {
          for (const side of [g.home, g.away]) {
            const entries = side?.rosterForCurrentScoringPeriod?.entries;
            if (!side || !entries) continue;
            for (const e of entries) {
              const p = e.playerPoolEntry?.player ?? {};
              const pid = String(e.playerId ?? p.id);
              const pos = POS[Number(p.defaultPositionId)] ?? "";
              const name = String(p.fullName ?? "");
              names.set(pid, { name, pos });
              rows.push({ league_id: leagueId, season, week: w, espn_team_id: Number(side.teamId), player_espn_id: pid, player_name: name, position: pos, slot: SLOT[Number(e.lineupSlotId)] ?? "BE", points: Number(e.playerPoolEntry?.appliedStatTotal ?? 0) });
          }
          }
        }
      }
    }
    const dedup = [...new Map(rows.map((r) => [`${r.week}:${r.espn_team_id}:${r.player_espn_id}`, r])).values()];
    await a.from("league_history_rosters").delete().eq("league_id", leagueId).eq("season", season);
    for (let i = 0; i < dedup.length; i += 800) {
      const { error } = await a.from("league_history_rosters").insert(dedup.slice(i, i + 800));
      if (error) throw new Error(error.message);
    }
    const picks = (base.draftDetail?.picks ?? []).map((p: any) => {
      const pid = String(p.playerId);
      return { league_id: leagueId, season, overall_pick: Number(p.overallPickNumber), round: Number(p.roundId), espn_team_id: Number(p.teamId), player_espn_id: pid, player_name: names.get(pid)?.name ?? "", position: names.get(pid)?.pos ?? "", keeper: Boolean(p.keeper) };
    });
    await a.from("league_history_drafts").delete().eq("league_id", leagueId).eq("season", season);
    if (picks.length) {
      const { error } = await a.from("league_history_drafts").insert(picks);
      if (error) throw new Error(error.message);
    }
    // Trades: ESPN hides trade items, so rebuild them from roster snapshots.
    const { tradesFromRosters } = await import("./league-lore");
    const lore = dedup.map((r) => ({ season, week: r.week, team: String(r.espn_team_id), player: r.player_espn_id, name: r.player_name, pos: r.position, slot: r.slot, pts: r.points }));
    const trades = tradesFromRosters(lore, season);
    await a.from("league_history_trades").delete().eq("league_id", leagueId).eq("season", season);
    if (trades.length) {
      const { error } = await a.from("league_history_trades").insert(trades.map((t) => ({ league_id: leagueId, season, week: t.week, team_a: Number(t.teamA), team_b: Number(t.teamB), a_gets: t.aGets, b_gets: t.bGets })));
      if (error) throw new Error(error.message);
    }
    return { season, rows: dedup.length, picks: picks.length, trades: trades.length };
  });
