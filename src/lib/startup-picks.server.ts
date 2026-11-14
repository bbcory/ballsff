/**
 * Startup pick trading — I/O. Who owns each startup pick is kept in
 * startup_pick_owners (round + original team → current team; migration 0233)
 * and applied when startDraft lays out the board; during the draft the
 * board's own rows (draft_picks_v2.team_id) are moved too, and the table keeps
 * the trade so a restarted draft still has it. Every league has startup
 * picks until its first (startup) draft is finished — redraft, keeper or
 * dynasty, football or the daily sports (whose draft reads the owners live via
 * hoops.server pickOwnerFor). Auction drafts have no picks to trade.
 */
import { isStartupPick, parseStartupPick, snakeOverall, startupPickKey, startupPickLabel, type TradeMove, startupBalanceProblem } from "./startup-picks";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

export interface StartupPick {
  id: string;
  round: number;
  inRound: number;
  overall: number;
  originalTeamId: string;
  currentTeamId: string;
  used: boolean;
  label: string;
}

type FootballDraft = { id: string; kind: string; status: string; type: string; rounds: number; current_overall_pick: number };
type DailyDraft = { status: string; draft_kind: string | null; draft_order: string[]; rounds: number; current_pick: number };

/** Is the league before or inside its startup draft (picks tradable, balance rule on)? */
export async function startupWindow(leagueId: string): Promise<{ open: boolean; draft: FootballDraft | null; daily: DailyDraft | null }> {
  const db = await admin();
  const { data: league } = await db.from("leagues").select("league_format, sport").eq("id", leagueId).maybeSingle();
  if (!league) return { open: false, draft: null, daily: null };
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(league.sport)) {
    const { data: hl } = await db.from("hoops_leagues").select("status, draft_kind, draft_order, rounds, current_pick").eq("league_id", leagueId).maybeSingle();
    const st = hl as DailyDraft | null;
    const open = !st || st.status === "predraft" || (st.status === "drafting" && st.draft_kind !== "rookie");
    return { open, draft: null, daily: st };
  }
  const { data: draft } = await db.from("drafts").select("id, kind, status, type, rounds, current_overall_pick").eq("league_id", leagueId).maybeSingle();
  const open = !draft || (draft.kind !== "rookie" && draft.status !== "complete");
  return { open: Boolean(open), draft: draft as FootballDraft | null, daily: null };
}

async function pickOwners(leagueId: string): Promise<Record<string, string>> {
  const db = await admin();
  const { data, error } = await db.from("startup_pick_owners").select("round, original_team_id, current_team_id").eq("league_id", leagueId);
  if (error) return {};
  const out: Record<string, string> = {};
  for (const r of data ?? []) out[`${r.round}:${r.original_team_id}`] = r.current_team_id;
  return out;
}

/** Every startup pick with its current owner. Empty when the league has none. */
export async function listStartupPicks(leagueId: string): Promise<StartupPick[]> {
  const w = await startupWindow(leagueId);
  if (!w.open || w.draft?.type === "auction") return [];
  const db = await admin();
  // Daily sports while drafting: the order is fixed in hoops_leagues; owners are read live.
  if (w.daily?.status === "drafting" && w.daily.draft_order?.length) {
    const order = w.daily.draft_order, n = order.length, owners = await pickOwners(leagueId);
    const out: StartupPick[] = [];
    for (let i = 0; i < n * (w.daily.rounds || 1); i++) {
      const round = Math.floor(i / n) + 1, inRound = (i % n) + 1;
      const original = order[round % 2 === 1 ? inRound - 1 : n - inRound]!;
      out.push({ id: startupPickKey(round, original), round, inRound, overall: i + 1, originalTeamId: original, currentTeamId: owners[`${round}:${original}`] ?? original, used: i < w.daily.current_pick, label: startupPickLabel(round, inRound) });
    }
    return out;
  }
  if (w.draft) {
    const { data: rows } = await db.from("draft_picks_v2").select("round, pick_in_round, overall_pick, team_id, player_id").eq("draft_id", w.draft.id).order("overall_pick");
    const { data: teams } = await db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId);
    const n = (teams ?? []).length;
    const bySlot = new Map<number, string>((teams ?? []).filter((t: any) => t.draft_slot).map((t: any) => [t.draft_slot as number, t.id as string]));
    return (rows ?? []).flatMap((r: any) => {
      const slot = r.round % 2 === 1 ? r.pick_in_round : n - r.pick_in_round + 1;
      const original = bySlot.get(slot);
      if (!original) return [];
      return [{ id: startupPickKey(r.round, original), round: r.round, inRound: r.pick_in_round, overall: r.overall_pick, originalTeamId: original, currentTeamId: r.team_id, used: Boolean(r.player_id), label: startupPickLabel(r.round, r.pick_in_round) }];
    });
  }
  const [{ data: teams }, { getLeagueSettings }] = await Promise.all([
    db.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId),
    import("./engine.server"),
  ]);
  const list = ((teams ?? []) as { id: string; draft_slot: number | null }[]);
  // Picks only exist once every team has a draft slot.
  if (list.length < 2 || list.some((t) => !t.draft_slot)) return [];
  const settings = await getLeagueSettings(leagueId);
  const rounds = Math.max(1, Math.min(40, Number(settings.draft.rounds) || 15));
  const owners = await pickOwners(leagueId);
  const out: StartupPick[] = [];
  for (let round = 1; round <= rounds; round++) {
    for (const t of list) {
      const { overall, inRound } = snakeOverall(round, t.draft_slot!, list.length);
      out.push({ id: startupPickKey(round, t.id), round, inRound, overall, originalTeamId: t.id, currentTeamId: owners[`${round}:${t.id}`] ?? t.id, used: false, label: startupPickLabel(round, inRound) });
    }
  }
  return out.sort((a, b) => a.overall - b.overall);
}

/** Throws unless every startup pick listed still belongs to the team and hasn't been made. */
export async function assertOwnsStartupPicks(leagueId: string, teamId: string, ids: string[]) {
  const mine = ids.filter(isStartupPick);
  if (!mine.length) return;
  const { error } = await (await admin()).from("startup_pick_owners").select("league_id").limit(1);
  if (error) throw new Error("Startup pick trading isn't switched on yet — the latest database update still has to be applied.");
  const picks = new Map((await listStartupPicks(leagueId)).map((p) => [p.id, p]));
  for (const id of mine) {
    const p = picks.get(id);
    if (!p || p.used || p.currentTeamId !== teamId) throw new Error("One of those startup picks is no longer available to trade.");
  }
}

/** The balance rule, checked whenever the league is before or inside its startup draft. */
export async function assertStartupBalance(leagueId: string, moves: TradeMove[]) {
  const hasStartupPick = moves.some((m) => isStartupPick(m.id));
  const w = await startupWindow(leagueId);
  if (!w.open) {
    if (hasStartupPick) throw new Error("The startup draft is over, so startup picks can't be traded.");
    return;
  }
  const db = await admin();
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", leagueId);
  const name = (id: string) => (teams ?? []).find((t: any) => t.id === id)?.name ?? "A team";
  const problem = startupBalanceProblem(moves, name);
  if (problem) throw new Error(problem);
}

/** Hand a startup pick to its new owner (saved for the board, and moved on a live board). */
export async function transferStartupPick(leagueId: string, id: string, fromTeamId: string, toTeamId: string) {
  const parsed = parseStartupPick(id);
  if (!parsed) return;
  const db = await admin();
  const { error } = toTeamId === parsed.originalTeamId
    ? await db.from("startup_pick_owners").delete().eq("league_id", leagueId).eq("round", parsed.round).eq("original_team_id", parsed.originalTeamId)
    : await db.from("startup_pick_owners").upsert({ league_id: leagueId, round: parsed.round, original_team_id: parsed.originalTeamId, current_team_id: toTeamId, updated_at: new Date().toISOString() }, { onConflict: "league_id,round,original_team_id" });
  if (error) throw new Error("Startup pick trading isn't switched on yet — the latest database update still has to be applied.");
  const w = await startupWindow(leagueId);
  if (!w.draft) return;
  const pick = (await listStartupPicks(leagueId)).find((p) => p.id === id);
  if (!pick) return;
  await db.from("draft_picks_v2").update({ team_id: toTeamId }).eq("draft_id", w.draft.id).eq("overall_pick", pick.overall).eq("team_id", fromTeamId).is("player_id", null);
  if (w.draft.current_overall_pick === pick.overall) {
    await db.from("drafts").update({ current_team_id: toTeamId }).eq("id", w.draft.id).eq("current_overall_pick", pick.overall);
  }
}

/** Owner overrides for startDraft: "round:originalTeamId" → team id. */
export async function startupOwners(leagueId: string) {
  return pickOwners(leagueId);
}
