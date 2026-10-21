import { createServerFn } from "@tanstack/react-start";
import {
  requireMember,
  requireCommissioner,
  requireSiteAdmin,
  requireLeague,
  requireLeagueCommish,
  db,
} from "./session.server";
import { applyTrade } from "./league.server";

import type {
  Team,
  RosterPlayer,
  DraftPick,
  RankingWeek,
  RankingEntry,
  Trade,
  TradeItem,
  HistoryEntry,
  Announcement,
  PlayerRanking,
  NewsPost,
  RuleSection,
  WeeklyRecap,
  CheckIn,
  DuesStatus,
  Role,
  PositionalEdition,
  PositionalEntry,
} from "./league-types";

export const getLeagueData = createServerFn({ method: "GET" }).handler(async () => {
  const { role, leagueId } = await requireLeague();
  const supabase = await db();
  const [teams, players, picks, weeks, entries, trades, items, history, announcements, news, rules] =
    await Promise.all([
      supabase.from("teams").select("*").eq("league_id", leagueId).order("sort_order"),
      supabase.from("roster_players").select("*").order("sort_order"),
      supabase.from("draft_picks").select("*").order("year").order("round"),
      supabase
        .from("power_ranking_weeks")
        .select("*")
        .eq("league_id", leagueId)
        .order("season", { ascending: false })
        .order("week", { ascending: false }),
      supabase.from("power_ranking_entries").select("*").order("rank"),
      supabase.from("trades").select("*").eq("league_id", leagueId).order("created_at", { ascending: false }),
      supabase.from("trade_items").select("*"),
      supabase
        .from("history_entries")
        .select("*")
        .eq("league_id", leagueId)
        .order("created_at", { ascending: false }),
      supabase
        .from("announcements")
        .select("*")
        .eq("league_id", leagueId)
        .order("created_at", { ascending: false }),
      supabase
        .from("news_posts")
        .select("*")
        .eq("league_id", leagueId)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false }),
      supabase.from("rules_sections").select("*").eq("league_id", leagueId).order("sort_order"),
    ]);


  const [recaps, posEditions, posEntries] = await Promise.all([
    supabase
      .from("weekly_recaps")
      .select("*")
      .eq("league_id", leagueId)
      .order("season", { ascending: false })
      .order("week", { ascending: false }),

    supabase
      .from("positional_ranking_editions")
      .select("*")
      .eq("league_id", leagueId)
      .order("created_at", { ascending: false }),
    supabase.from("positional_ranking_entries").select("*").order("rank"),
  ]);

  // Child rows have no league column, so keep only those tied to this league's
  // teams, weeks, trades and editions — never another league's.
  const teamIds = new Set((teams.data ?? []).map((t) => t.id));
  const weekIds = new Set((weeks.data ?? []).map((w) => w.id));
  const tradeIds = new Set((trades.data ?? []).map((t) => t.id));
  const editionIds = new Set((posEditions.data ?? []).map((e) => e.id));

  return {
    role: role as Role,
    teams: (teams.data ?? []) as unknown as Team[],
    players: (players.data ?? []).filter((p) => teamIds.has(p.team_id)) as unknown as RosterPlayer[],
    picks: (picks.data ?? []).filter((p) => teamIds.has(p.current_team_id) || teamIds.has(p.original_team_id)) as unknown as DraftPick[],
    weeks: (weeks.data ?? []) as unknown as RankingWeek[],
    entries: (entries.data ?? []).filter((e) => weekIds.has(e.week_id)) as unknown as RankingEntry[],
    trades: (trades.data ?? []) as unknown as Trade[],
    tradeItems: (items.data ?? []).filter((i) => tradeIds.has(i.trade_id)) as unknown as TradeItem[],
    history: (history.data ?? []) as unknown as HistoryEntry[],
    announcements: (announcements.data ?? []) as unknown as Announcement[],
    news: (news.data ?? []) as unknown as NewsPost[],
    rules: (rules.data ?? []) as unknown as RuleSection[],
    recaps: (recaps.data ?? []) as unknown as WeeklyRecap[],
    posEditions: (posEditions.data ?? []) as unknown as PositionalEdition[],
    posEntries: (posEntries.data ?? []).filter((e) => editionIds.has(e.edition_id)) as unknown as PositionalEntry[],
  };
});

export const verifyCommishPin = createServerFn({ method: "POST" })
  .inputValidator((data: { pin: string }) => data)
  .handler(async ({ data }) => {
    const expected = process.env["COMMISSIONER_PASSWORD"];
    const pin = (data.pin ?? "").trim();
    if (!expected) throw new Error("Commissioner PIN is not configured.");
    if (!pin || pin !== expected) return { ok: false as const };
    return { ok: true as const };
  });

export const setTeamDues = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; dues_status: DuesStatus }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const { error } = await supabase
      .from("teams")
      .update({ dues_status: data.dues_status })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const saveNewsPost = createServerFn({ method: "POST" })
  .inputValidator((data: { id?: string; title: string; body: string; pinned: boolean }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const title = data.title.trim().slice(0, 140);
    if (!title) throw new Error("Give the post a title.");
    const supabase = await db();
    const row = { title, body: data.body.trim().slice(0, 5000), pinned: data.pinned };
    const { error } = data.id
      ? await supabase.from("news_posts").update(row).eq("id", data.id).eq("league_id", leagueId)
      : await supabase.from("news_posts").insert({ ...row, league_id: leagueId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteNewsPost = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase.from("news_posts").delete().eq("id", data.id).eq("league_id", leagueId);
    return { ok: true };
  });

export const saveRuleSection = createServerFn({ method: "POST" })
  .inputValidator((data: { id?: string; title: string; body: string; sort_order: number }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const title = data.title.trim().slice(0, 140);
    if (!title) throw new Error("Give the rule a title.");
    const supabase = await db();
    const row = { title, body: data.body.trim().slice(0, 8000), sort_order: data.sort_order };
    const { error } = data.id
      ? await supabase.from("rules_sections").update(row).eq("id", data.id).eq("league_id", leagueId)
      : await supabase.from("rules_sections").insert({ ...row, league_id: leagueId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteRuleSection = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase.from("rules_sections").delete().eq("id", data.id).eq("league_id", leagueId);
    return { ok: true };
  });



export const getPlayerRankings = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  const supabase = await db();
  const { data } = await supabase.from("player_rankings").select("*").order("rank");
  return (data ?? []) as unknown as PlayerRanking[];
});

/* ---------------- Teams & rosters ---------------- */

export const saveTeam = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; name: string; abbrev: string; owner_name: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const { error } = await supabase
      .from("teams")
      .update({ name: data.name, abbrev: data.abbrev, owner_name: data.owner_name })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const savePlayer = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id?: string;
      team_id: string;
      name: string;
      position: string;
      nfl_team: string;
      notes: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const row = {
      team_id: data.team_id,
      name: data.name,
      position: data.position,
      nfl_team: data.nfl_team,
      notes: data.notes,
    };
    const { error } = data.id
      ? await supabase.from("roster_players").update(row).eq("id", data.id)
      : await supabase.from("roster_players").insert(row);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deletePlayer = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    await supabase.from("roster_players").delete().eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Draft picks ---------------- */

export const setPickOwner = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; current_team_id: string; notes?: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const { error } = await supabase
      .from("draft_picks")
      .update({ current_team_id: data.current_team_id, ...(data.notes !== undefined ? { notes: data.notes } : {}) })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addPickYear = createServerFn({ method: "POST" })
  .inputValidator((data: { year: number; rounds: number }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const { data: teams } = await supabase.from("teams").select("id");
    const rows: { year: number; round: number; original_team_id: string; current_team_id: string }[] = [];
    for (const t of teams ?? []) {
      for (let r = 1; r <= data.rounds; r++) {
        rows.push({ year: data.year, round: r, original_team_id: t.id, current_team_id: t.id });
      }
    }
    const { error } = await supabase.from("draft_picks").upsert(rows, {
      onConflict: "year,round,original_team_id",
      ignoreDuplicates: true,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ---------------- Power rankings ---------------- */

export const saveRankingWeek = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id?: string;
      season: number;
      week: number;
      intro: string;
      entries: { team_id: string; rank: number; note: string }[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    let weekId = data.id;
    if (weekId) {
      const { error } = await supabase
        .from("power_ranking_weeks")
        .update({ season: data.season, week: data.week, intro: data.intro, auto_generated: false })
        .eq("id", weekId);
      if (error) throw new Error(error.message);
      await supabase.from("power_ranking_entries").delete().eq("week_id", weekId);
    } else {
      const { data: created, error } = await supabase
        .from("power_ranking_weeks")
        .insert({ season: data.season, week: data.week, intro: data.intro, league_id: leagueId })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      weekId = created.id;
    }
    const { error: entryError } = await supabase
      .from("power_ranking_entries")
      .insert(data.entries.map((e) => ({ ...e, week_id: weekId! })));
    if (entryError) throw new Error(entryError.message);
    return { ok: true, id: weekId };
  });

/** Commissioner: have the app write (or rewrite) this week's rankings. */
export const generateRankingWeek = createServerFn({ method: "POST" })
  .inputValidator((data: { force?: boolean }) => data ?? {})
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const { generatePowerRankings } = await import("./power-rankings-ai.server");
    return generatePowerRankings(leagueId, { force: !!data.force });
  });

export const deleteRankingWeek = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    await supabase.from("power_ranking_weeks").delete().eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Trades ---------------- */

export const proposeTrade = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      team_a_id: string;
      team_b_id: string;
      proposed_by: string;
      note: string;
      items: {
        kind: "player" | "pick";
        id: string;
        label: string;
        from_team_id: string;
        to_team_id: string;
      }[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeague();
    if (data.items.length === 0) throw new Error("Add at least one asset to the trade.");
    const supabase = await db();
    const { data: trade, error } = await supabase
      .from("trades")
      .insert({
        league_id: leagueId,
        team_a_id: data.team_a_id,
        team_b_id: data.team_b_id,
        proposed_by: data.proposed_by,
        note: data.note,
        status: "pending",
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const { error: itemError } = await supabase.from("trade_items").insert(
      data.items.map((i) => ({
        trade_id: trade.id,
        kind: i.kind,
        player_id: i.kind === "player" ? i.id : null,
        pick_id: i.kind === "pick" ? i.id : null,
        label: i.label,
        from_team_id: i.from_team_id,
        to_team_id: i.to_team_id,
      })),
    );
    if (itemError) throw new Error(itemError.message);
    return { ok: true };
  });

export const resolveTrade = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; accept: boolean }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    if (data.accept) await applyTrade(supabase, data.id);
    const { error } = await supabase
      .from("trades")
      .update({
        status: data.accept ? "accepted" : "rejected",
        resolved_at: new Date().toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteTrade = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    await supabase.from("trades").delete().eq("id", data.id);
    return { ok: true };
  });

/* ---------------- Weekly recap ---------------- */

export const saveWeeklyRecap = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id?: string;
      season: number;
      week: number;
      headline: string;
      body: string;
      matchup_home: string;
      matchup_away: string;
      matchup_note: string;
      awards: { label: string; winner: string; detail: string }[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    const row = {
      season: data.season,
      week: data.week,
      headline: data.headline.trim().slice(0, 160),
      body: data.body.trim().slice(0, 6000),
      matchup_home: data.matchup_home.trim().slice(0, 120),
      matchup_away: data.matchup_away.trim().slice(0, 120),
      matchup_note: data.matchup_note.trim().slice(0, 1000),
      awards: data.awards
        .filter((a) => a.label.trim() || a.winner.trim())
        .map((a) => ({
          label: a.label.trim().slice(0, 60),
          winner: a.winner.trim().slice(0, 80),
          detail: a.detail.trim().slice(0, 160),
        })),
    };
    const { error } = data.id
      ? await supabase.from("weekly_recaps").update(row).eq("id", data.id).eq("league_id", leagueId)
      : await supabase.from("weekly_recaps").insert({ ...row, league_id: leagueId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteWeeklyRecap = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase.from("weekly_recaps").delete().eq("id", data.id).eq("league_id", leagueId);
    return { ok: true };
  });

/* ---------------- History & announcements ---------------- */

export const saveHistoryEntry = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id?: string;
      title: string;
      season_year: number | null;
      category: string;
      body: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    const row = {
      title: data.title,
      season_year: data.season_year,
      category: data.category,
      body: data.body,
    };
    const { error } = data.id
      ? await supabase.from("history_entries").update(row).eq("id", data.id).eq("league_id", leagueId)
      : await supabase.from("history_entries").insert({ ...row, league_id: leagueId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteHistoryEntry = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase.from("history_entries").delete().eq("id", data.id).eq("league_id", leagueId);
    return { ok: true };
  });

export const addAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((data: { body: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId, userId } = await requireLeagueCommish();
    const supabase = await db();
    const { error } = await supabase
      .from("announcements")
      .insert({ body: data.body, league_id: leagueId });
    if (error) throw new Error(error.message);
    const n = await import("./notify.server");
    await n.notifyAnnouncement({ leagueId, authorId: userId, body: data.body }).catch(() => null);
    return { ok: true };
  });

export const deleteAnnouncement = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase.from("announcements").delete().eq("id", data.id).eq("league_id", leagueId);
    return { ok: true };
  });

/* ---------------- Player rankings ---------------- */

export const importPlayerRankings = createServerFn({ method: "POST" })
  .inputValidator((data: { text: string; source: string; replace: boolean }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    const rows = data.text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, index) => {
        const parts = line.split(/[,\t|]/).map((p) => p.trim());
        const leading = parts[0] ?? "";
        const hasRank = /^\d+[.)]?$/.test(leading);
        let rank = hasRank ? parseInt(leading, 10) : index + 1;
        const rest = hasRank ? parts.slice(1) : parts;
        let nameField = rest[0] ?? leading.replace(/^\d+[.)]?\s*/, "");
        let position = (rest[1] ?? "").toUpperCase();
        let nfl_team = (rest[2] ?? "").toUpperCase();
        const tier = rest[3] ?? "";

        // Fallback for space-separated pastes: "1. Ja'Marr Chase WR CIN"
        if (!position) {
          const m = nameField.match(
            /^\s*(?:(\d+)[.)]?\s+)?(.+?)\s+(QB|RB|WR|TE|K|PK|DEF|DST|D\/ST)\b[\s,-]*([A-Z]{2,4})?/i,
          );
          if (m) {
            if (!hasRank && m[1]) rank = parseInt(m[1], 10);
            nameField = (m[2] ?? "").trim();
            position = (m[3] ?? "").toUpperCase().replace("D/ST", "DEF").replace("DST", "DEF");
            nfl_team = (m[4] ?? "").toUpperCase();
          } else if (!hasRank) {
            const r = nameField.match(/^\s*(\d+)[.)]?\s+(.*)$/);
            if (r) {
              rank = parseInt(r[1] ?? "", 10);
              nameField = (r[2] ?? "").trim();
            }
          }
        }

        return { rank, name: nameField.trim(), position, nfl_team, tier, source: data.source };
      })
      .filter((r) => r.name.length > 0);

    // Remember where each player sat before this import so the UI can show movement.
    const { data: existing } = await supabase
      .from("player_rankings")
      .select("name, position, rank, prev_rank");
    const key = (name: string, position: string) =>
      `${name.trim().toLowerCase()}|${(position || "").toUpperCase()}`;
    const prevByKey = new Map<string, number>();
    for (const row of (existing ?? []) as { name: string; position: string; rank: number }[]) {
      prevByKey.set(key(row.name, row.position), row.rank);
    }
    const withPrev = rows.map((r) => {
      const prev = prevByKey.get(key(r.name, r.position));
      return { ...r, prev_rank: prev === undefined || prev === r.rank ? (prev ?? null) : prev };
    });

    if (data.replace) {
      // A skill-player import shouldn't wipe the separately maintained K / DEF boards.
      const importsSpecial = rows.some((r) => r.position === "K" || r.position === "DEF");
      const del = supabase.from("player_rankings").delete();
      if (importsSpecial) await del.neq("rank", -1);
      else await del.not("position", "in", '("K","DEF")');
    }
    if (withPrev.length > 0) {
      const { error } = await supabase.from("player_rankings").insert(withPrev);
      if (error) throw new Error(error.message);
    }

    // Archive the resulting board so past rankings can be revisited later in the season.
    const { data: board } = await supabase
      .from("player_rankings")
      .select("rank, name, position, nfl_team, tier, source")
      .order("rank");
    const boardRows = board ?? [];
    if (boardRows.length > 0) {
      const stamp = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" });
      await supabase.from("player_ranking_snapshots").insert({
        label: `${data.source?.trim() || "Rankings"} — ${stamp}`,
        source: data.source ?? "",
        player_count: boardRows.length,
        players: boardRows,
      });
    }

    return { ok: true, count: rows.length };
  });

export const listRankingSnapshots = createServerFn({ method: "GET" }).handler(async () => {
  await requireMember();
  const supabase = await db();
  const { data } = await supabase
    .from("player_ranking_snapshots")
    .select("id, label, source, player_count, created_at")
    .order("created_at", { ascending: false });
  return (data ?? []) as {
    id: string;
    label: string;
    source: string;
    player_count: number;
    created_at: string;
  }[];
});

export const getRankingSnapshot = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const { data: row } = await supabase
      .from("player_ranking_snapshots")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (!row) return null;
    return row as unknown as {
      id: string;
      label: string;
      source: string;
      player_count: number;
      created_at: string;
      players: { rank: number; name: string; position: string; nfl_team: string; tier: string }[];
    };
  });

export const deleteRankingSnapshot = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const supabase = await db();
    await supabase.from("player_ranking_snapshots").delete().eq("id", data.id);
    return { ok: true };
  });

export const clearPlayerRankings = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const supabase = await db();
  await supabase.from("player_rankings").delete().neq("rank", -1);
  return { ok: true };
});


/* ---------------- Check-ins ---------------- */

export const recordCheckIn = createServerFn({ method: "POST" })
  .inputValidator((data: { name: string; espnTeamId: number | null; teamName: string }) => data)
  .handler(async ({ data }) => {
    const supabase = await db();
    const name = (data.name ?? "").trim().slice(0, 60);
    const teamName = (data.teamName ?? "").trim().slice(0, 80);
    if (!name && !teamName) throw new Error("Tell us who you are first.");
    const { error } = await supabase.from("check_ins").insert({
      display_name: name,
      espn_team_id: data.espnTeamId ?? null,
      team_name: teamName,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listCheckIns = createServerFn({ method: "GET" }).handler(async () => {
  await requireSiteAdmin();
  const supabase = await db();
  const { data } = await supabase
    .from("check_ins")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? []) as unknown as CheckIn[];
});

export const clearCheckIns = createServerFn({ method: "POST" }).handler(async () => {
  await requireSiteAdmin();
  const supabase = await db();
  await supabase.from("check_ins").delete().neq("display_name", "\u0000");
  return { ok: true };
});

/* ---------------- Positional (position-group) rankings ---------------- */

export const savePositionalEdition = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      id?: string;
      season: number;
      label: string;
      intro: string;
      isPublished?: boolean;
      entries: { position_group: string; team_id: string; rank: number; note: string }[];
    }) => data,
  )
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    const label = data.label.trim().slice(0, 80) || "Position rankings";
    let editionId = data.id;
    if (editionId) {
      const { error } = await supabase
        .from("positional_ranking_editions")
        .update({
          season: data.season,
          label,
          intro: data.intro.trim().slice(0, 1000),
          ...(data.isPublished === undefined ? {} : { is_published: data.isPublished }),
        })
        .eq("id", editionId);
      if (error) throw new Error(error.message);
      await supabase.from("positional_ranking_entries").delete().eq("edition_id", editionId);
    } else {
      const { data: created, error } = await supabase
        .from("positional_ranking_editions")
        .insert({
          season: data.season,
          label,
          intro: data.intro.trim().slice(0, 1000),
          is_published: data.isPublished ?? true,
          league_id: leagueId,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      editionId = created.id;
    }
    if (data.entries.length > 0) {
      const { error: entryError } = await supabase
        .from("positional_ranking_entries")
        .insert(data.entries.map((e) => ({ ...e, edition_id: editionId! })));
      if (entryError) throw new Error(entryError.message);
    }
    // The newest hand-made set becomes the one shown everywhere; older sets step aside.
    if (data.isPublished !== false) {
      await supabase
        .from("positional_ranking_editions")
        .update({ is_published: true })
        .eq("id", editionId!);
      await supabase
        .from("positional_ranking_editions")
        .update({ is_published: false })
        .eq("league_id", leagueId)
        .neq("id", editionId!);
    }
    return { ok: true, id: editionId };
  });

/** Publishing a hand-made set makes the home screen use it instead of the automatic ranks. */
export const setPositionalPublished = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; published: boolean }) => data)
  .handler(async ({ data }) => {
    const { leagueId } = await requireLeagueCommish();
    const supabase = await db();
    await supabase
      .from("positional_ranking_editions")
      .update({ is_published: false })
      .eq("league_id", leagueId)
      .neq("id", data.id);
    if (data.published) {
      const { error } = await supabase
        .from("positional_ranking_editions")
        .update({ is_published: true })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
    } else {
      await supabase
        .from("positional_ranking_editions")
        .update({ is_published: false })
        .eq("id", data.id);
    }
    return { ok: true };
  });

export const deletePositionalEdition = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireCommissioner();
    const supabase = await db();
    await supabase.from("positional_ranking_editions").delete().eq("id", data.id);
    return { ok: true };
  });
