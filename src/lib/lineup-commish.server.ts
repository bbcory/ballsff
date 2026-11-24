/**
 * Commissioner lineup tools (football): see every team's lineup at a glance and set best lineups.
 *
 *  - lineupBoard: each team's lineup this week — who last saved it (manager / commissioner / nobody),
 *    projected now vs best possible, empty starting spots and starters who won't play.
 *  - setBestLineups: sets the best lineup (same rules as the "Best lineup" button on My Team: locked
 *    players and IR stay put, out/bye/doubtful players sit) for the chosen teams. It saves without
 *    marking the lineup as edited, so it never counts as the manager having set it.
 *
 * "Untouched" = nobody saved this week's lineup (lineups.edited_by is null, 0267). A lineup a
 * commissioner set by hand counts as touched, so the bulk button never overwrites it.
 */
import { bestLineup } from "./lineup-fill";
import { nflSlotAccepts, nflSlotBreadth } from "./nfl-slots";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const OUT = /^(O|OUT|IR|D|DOUBTFUL|PUP|SUS|SUSPENDED|NA)$/i;

type TeamWeek = Awaited<ReturnType<typeof import("./lineup.server").getTeamWeek>>;

/** Best assignment for a team's current week, from the same data My Team shows. */
function planBest(tw: TeamWeek) {
  const roster = [...tw.slots.map((s) => s.player).filter(Boolean), ...tw.unassigned] as NonNullable<TeamWeek["slots"][number]["player"]>[];
  const byId = new Map(roster.map((p) => [p.id, p]));
  const meta = new Map(roster.map((p) => [p.id, {
    id: p.id,
    projected: p.projected ?? 0,
    available: p.gameStatus === "pre" && !OUT.test(p.injury ?? ""),
    locked: p.gameStatus === "in" || p.gameStatus === "post",
  }]));
  const before = tw.slots.map((s) => ({ id: s.slotId, slot: s.slot, playerId: s.player?.id ?? null }));
  const after = bestLineup(before, meta, (slot, id) => nflSlotAccepts(slot, byId.get(id)?.position ?? ""), (slot) => nflSlotBreadth(slot));
  const isStarter = (slot: string) => slot !== "BN" && slot !== "IR";
  const proj = (rows: { slot: string; playerId: string | null }[]) => Math.round(rows.filter((r) => isStarter(r.slot)).reduce((t, r) => t + (r.playerId ? byId.get(r.playerId)?.projected ?? 0 : 0), 0) * 10) / 10;
  const changed = after.filter((a, i) => a.playerId !== before[i]!.playerId).length;
  return { before, after, projected: proj(before), best: proj(after), changed, byId };
}

export interface LineupBoardRow {
  teamId: string;
  name: string;
  logoUrl: string | null;
  hasManager: boolean;
  status: "manager" | "commissioner" | "untouched";
  editedAt: string | null;
  lineupStatus: string;
  projected: number;
  best: number;
  changes: number;
  emptyStarters: number;
  /** Starters who won't play: "Kyler Murray (OUT)", "Garrett Wilson (bye)". */
  problems: string[];
}

const boardKey = (leagueId: string, week: number) => `commish-lineups:v1:${leagueId}:${week}`;

/**
 * The board, from the shared cache: a copy under 30 s old as-is; an older one (up to
 * 20 min) instantly while a new one builds, with `rebuilding` so the screen asks again.
 * Loading every team's week is the slow part (it's My Team's load × every team).
 */
export async function lineupBoard(leagueId: string) {
  const lu = await import("./lineup.server");
  const { week } = await lu.leagueNow(leagueId);
  const { durableLabMeta } = await import("./lab-cache.server");
  const { value, rebuilding } = await durableLabMeta(boardKey(leagueId, week), 30_000, 20 * 60_000, () => buildLineupBoard(leagueId, week));
  return { ...value, rebuilding };
}

/** Rebuild and save the board now (after the commissioner changes lineups). */
export async function refreshLineupBoard(leagueId: string) {
  const lu = await import("./lineup.server");
  const { week } = await lu.leagueNow(leagueId);
  const { primeLab } = await import("./lab-cache.server");
  await primeLab(boardKey(leagueId, week), () => buildLineupBoard(leagueId, week));
}

async function buildLineupBoard(leagueId: string, week: number) {
  const db = await admin();
  const lu = await import("./lineup.server");
  const [{ data: teams }, { data: managers }] = await Promise.all([
    db.from("teams_v2").select("id, name, logo_url, owner_user_id").eq("league_id", leagueId).order("name"),
    // team_managers is newer than the generated types.
    (db as unknown as import("@supabase/supabase-js").SupabaseClient).from("team_managers").select("team_id, user_id").eq("league_id", leagueId).then((r) => r, () => ({ data: [] })),
  ]);
  const list = (teams ?? []) as { id: string; name: string; logo_url: string | null; owner_user_id: string | null }[];
  // Team weeks (each one is the same load My Team does). Pull the week's live data once
  // first so every team's load reads it instead of each one asking for it again.
  const { season } = await lu.leagueNow(leagueId);
  await lu.ensureWeekData(season, week).catch(() => null);
  const weeks = new Map<string, TeamWeek>();
  for (let i = 0; i < list.length; i += 6) {
    const chunk = list.slice(i, i + 6);
    const got = await Promise.all(chunk.map((t) => lu.getTeamWeek(leagueId, t.id, week).catch(() => null)));
    chunk.forEach((t, k) => { if (got[k]) weeks.set(t.id, got[k]!); });
  }
  const lineupIds = [...weeks.values()].map((w) => w.lineupId).filter(Boolean);
  let edits = new Map<string, { by: string | null; at: string | null }>();
  let tracked = true;
  if (lineupIds.length) {
    const { data, error } = await db.from("lineups").select("id, edited_by, edited_at" as "id").in("id", lineupIds);
    if (error) tracked = false;
    else edits = new Map(((data ?? []) as unknown as { id: string; edited_by: string | null; edited_at: string | null }[]).map((r) => [r.id, { by: r.edited_by, at: r.edited_at }]));
  }
  const mgr = new Map<string, Set<string>>();
  for (const t of list) if (t.owner_user_id) mgr.set(t.id, new Set([t.owner_user_id]));
  for (const m of ((managers as { team_id: string; user_id: string }[] | null) ?? [])) (mgr.get(m.team_id) ?? mgr.set(m.team_id, new Set()).get(m.team_id)!).add(m.user_id);

  const rows: LineupBoardRow[] = list.flatMap((t) => {
    const tw = weeks.get(t.id);
    if (!tw) return [];
    const plan = planBest(tw);
    const e = edits.get(tw.lineupId);
    const status: LineupBoardRow["status"] = !e?.by ? "untouched" : mgr.get(t.id)?.has(e.by) ? "manager" : "commissioner";
    const problems = tw.slots
      .filter((s) => s.slot !== "BN" && s.slot !== "IR" && s.player && s.player.gameStatus !== "in" && s.player.gameStatus !== "post")
      .flatMap((s) => {
        const p = s.player!;
        if (p.gameStatus === "bye") return [`${p.name} (bye)`];
        if (OUT.test(p.injury ?? "")) return [`${p.name} (${p.injury.toUpperCase()})`];
        return [];
      });
    return [{
      teamId: t.id, name: t.name, logoUrl: t.logo_url, hasManager: Boolean(t.owner_user_id),
      status, editedAt: e?.at ?? null, lineupStatus: tw.status,
      projected: plan.projected, best: plan.best, changes: plan.changed,
      emptyStarters: tw.emptyStarters, problems,
    }];
  });
  return { week, tracked, rows };
}

/** Set the best lineup for these teams (or every untouched team). Locked players and IR never move. */
export async function setBestLineups(leagueId: string, target: { teamIds: string[] } | { untouched: true }, actorId: string) {
  const db = await admin();
  const lu = await import("./lineup.server");
  const { week } = await lu.leagueNow(leagueId);
  let ids: string[];
  if ("teamIds" in target) ids = target.teamIds;
  else {
    const board = await buildLineupBoard(leagueId, week);
    if (!board.tracked) throw new Error("Apply migration 0267 first, so the app knows who has set their lineup.");
    ids = board.rows.filter((r) => r.status === "untouched").map((r) => r.teamId);
  }
  const results: { teamId: string; name: string; changed: number; gain: number; error?: string }[] = [];
  for (const teamId of ids) {
    const tw = await lu.getTeamWeek(leagueId, teamId, week).catch(() => null);
    const name = tw?.team?.name ?? "Team";
    if (!tw) { results.push({ teamId, name, changed: 0, gain: 0, error: "Couldn't load this lineup." }); continue; }
    if (tw.status !== "open") { results.push({ teamId, name, changed: 0, gain: 0, error: "Lineup is locked." }); continue; }
    const plan = planBest(tw);
    if (!plan.changed) { results.push({ teamId, name, changed: 0, gain: 0 }); continue; }
    try {
      // No userId: a commissioner auto-set never counts as the manager setting the lineup.
      await lu.saveLineup(leagueId, teamId, week, plan.after.map((a) => ({ slotId: a.id, playerId: a.playerId })), {});
      results.push({ teamId, name, changed: plan.changed, gain: Math.round((plan.best - plan.projected) * 10) / 10 });
    } catch (e) {
      results.push({ teamId, name, changed: 0, gain: 0, error: e instanceof Error ? e.message : "Couldn't save." });
    }
  }
  const done = results.filter((r) => r.changed > 0);
  if (done.length) {
    await db.from("league_transactions").insert({
      league_id: leagueId,
      kind: "commissioner",
      summary: `Commissioner set the best lineup for ${done.length === 1 ? done[0]!.name : `${done.length} teams`} (week ${week})`,
      detail: { week, teams: done.map((d) => d.teamId), by: "best_lineup" },
      created_by: actorId,
    } as never).then(() => null, () => null);
  }
  if (done.length) await refreshLineupBoard(leagueId).catch(() => null);
  return { week, results };
}
