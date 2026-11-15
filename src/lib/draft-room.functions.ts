/**
 * One call that gives the draft room everything it renders: draft state,
 * teams, picks, the enriched board, the caller's queue, live grades and role.
 */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { getDraftState, getDraftQueue } from "./engine.server";
import { getEnrichedBoard } from "./draft-board.server";
import { buildDraftRecap, type RecapTeam } from "./draft-recap.server";
import { isDailySport, type DailySport } from "./fantasy-sports";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function assertMember(leagueId: string, userId: string) {
  const conn = await admin();
  const { data } = await conn
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role;
}

export interface DraftRoomTeam {
  id: string;
  name: string;
  abbr: string | null;
  draftSlot: number | null;
  logoUrl: string | null;
  ownerUserId: string | null;
  isMine: boolean;
}

export interface DraftRoomState {
  draft: {
    id: string;
    status: string;
    type: string;
    kind: string | null;
    rounds: number;
    /** Seconds for the pick on the clock now (the later-rounds clock once it kicks in). */
    secondsPerPick: number;
    /** The league's later-rounds clock, if it runs one (startup/redraft drafts). */
    lateClock: { fromRound: number; seconds: number } | null;
    currentOverallPick: number | null;
    currentTeamId: string | null;
    pickExpiresAt: string | null;
    startedAt: string | null;
    completedAt: string | null;
    season: number | null;
  } | null;
  teams: DraftRoomTeam[];
  picks: Awaited<ReturnType<typeof getDraftState>>["picks"];
  board: Awaited<ReturnType<typeof getEnrichedBoard>>;
  myTeamId: string | null;
  queue: string[];
  isCommish: boolean;
  grades: RecapTeam[];
  leagueName: string;
  isDynasty: boolean;
  /** Dynasty league past its startup draft — new drafts are rookie drafts. */
  rookieMode: boolean;
  now: string;
  /** Dynasty startup picks and their owners before the board exists (traded picks included). */
  startupPicks?: { id: string; round: number; inRound: number; overall: number; originalTeamId: string; currentTeamId: string; used: boolean; label: string }[];
  /** Which sport's engine runs this room. Screens are identical; only rules differ. */
  sport?: "nfl" | "nba" | "nhl" | "mlb" | "ncaaf";
  /** Auction drafts: budgets, the player on the block and the high bid. */
  auction?: import("./auction.server").AuctionView | null;
  /** Starting lineup slots for the Team tab (defaults to football's). */
  slots?: { label: string; accepts: string[] }[] | undefined;
  /** Position filters for the Players tab (defaults to football's). */
  positions?: string[];
}

export const getDraftRoom = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  // board/grades default on; the live room asks for them separately (they're the heavy
  // parts) so the every-few-seconds refresh stays fast.
  .inputValidator((d: { leagueId: string; board?: boolean; grades?: boolean }) => ({ leagueId: String(d.leagueId).slice(0, 40), board: d.board !== false, grades: d.grades !== false }))
  .handler(async ({ data, context }): Promise<DraftRoomState> => {
    const { data: lg } = await (await admin()).from("leagues").select("sport").eq("id", data.leagueId).maybeSingle();
    if (isDailySport(lg?.sport)) {
      const { getHoopsDraftRoom } = await import("./hoops.server");
      return (await getHoopsDraftRoom(data.leagueId, context.userId)) as unknown as DraftRoomState;
    }
    const role = await assertMember(data.leagueId, context.userId);
    const isCommish = role === "commissioner" || role === "co_commissioner";
    const conn = await admin();

    const [state, board, teamsRow, leagueRow] = await Promise.all([
      getDraftState(data.leagueId),
      // Everything but the draft itself is optional: one bad piece must never leave the
      // whole room stuck on "Loading draft…".
      data.board
        ? getEnrichedBoard(data.leagueId, 400).catch((e) => { console.error("draft-room board", e); return [] as Awaited<ReturnType<typeof getEnrichedBoard>>; })
        : Promise.resolve([] as Awaited<ReturnType<typeof getEnrichedBoard>>),
      conn
        .from("teams_v2")
        .select("id, name, abbr, draft_slot, owner_user_id, logo_url")
        .eq("league_id", data.leagueId)
        .order("draft_slot"),
      conn.from("leagues").select("name, league_format").eq("id", data.leagueId).maybeSingle(),
    ]);
    const { normalizeFormat, isDynastyFormat } = await import("./dynasty");

    const mineIds = new Set(await (await import("./team-access.server")).managedTeamIds(context.userId, data.leagueId).catch((e) => { console.error("draft-room teams", e); return [] as string[]; }));
    const teams: DraftRoomTeam[] = (teamsRow.data ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      abbr: t.abbr ?? null,
      draftSlot: t.draft_slot ?? null,
      logoUrl: t.logo_url ?? null,
      ownerUserId: t.owner_user_id ?? null,
      isMine: mineIds.has(t.id),
    }));

    const myTeam = teams.find((t) => t.isMine) ?? null;
    const [queue, grades] = await Promise.all([
      myTeam ? getDraftQueue(data.leagueId, myTeam.id).catch(() => [] as string[]) : Promise.resolve([] as string[]),
      data.grades
        ? buildDraftRecap(data.leagueId, context.userId, { live: true }).catch((e) => { console.error("draft-room recap", e); return { teams: [] as RecapTeam[] }; })
        : Promise.resolve({ teams: [] as RecapTeam[] }),
    ]);

    const d = state.draft as Record<string, unknown> | null;
    // Two-speed clock: the ring and labels use the current round's length.
    const { clockForRound, lateClockOf } = await import("./draft-rules");
    const late = d && d["kind"] !== "rookie" && String(d["type"] ?? "snake") !== "auction"
      ? lateClockOf((await (await import("./engine.server")).getLeagueSettings(data.leagueId).catch(() => null))?.draft.late_clock)
      : null;
    const curOverall = d ? Number(d["current_overall_pick"] ?? 1) : 1;
    const curRound = state.picks.find((p) => p.overall === curOverall)?.round ?? 1;
    return {
      draft: d
        ? {
            id: String(d["id"]),
            status: String(d["status"]),
            type: String(d["type"] ?? "snake"),
            kind: (d["kind"] as string | null) ?? null,
            rounds: Number(d["rounds"] ?? 0),
            secondsPerPick: clockForRound(Number(d["seconds_per_pick"] ?? 90), curRound, late),
            lateClock: late ? { fromRound: late.from_round, seconds: late.seconds } : null,
            currentOverallPick: (d["current_overall_pick"] as number | null) ?? null,
            currentTeamId: (d["current_team_id"] as string | null) ?? null,
            pickExpiresAt: (d["pick_expires_at"] as string | null) ?? null,
            startedAt: (d["started_at"] as string | null) ?? null,
            completedAt: (d["completed_at"] as string | null) ?? null,
            season: (d["season"] as number | null) ?? null,
          }
        : null,
      teams,
      picks: state.picks,
      board,
      myTeamId: myTeam?.id ?? null,
      queue,
      isCommish,
      grades: grades.teams,
      leagueName: leagueRow.data?.name ?? "League",
      isDynasty: isDynastyFormat(normalizeFormat(null, leagueRow.data?.league_format ?? null)),
      // A brand-new dynasty league runs a full startup draft first; rookie
      // drafts only take over once a draft has been completed.
      // Keeper leagues redraft every year (keepers fill their rounds), so only true dynasty leagues switch.
      rookieMode:
        normalizeFormat(null, leagueRow.data?.league_format ?? null) === "dynasty" &&
        !!d &&
        (String(d["status"]) === "complete" || d["kind"] === "rookie"),
      // Before the board exists: startup picks with their owners after any trades (dynasty).
      startupPicks: d ? [] : await (await import("./startup-picks.server")).listStartupPicks(data.leagueId).catch(() => []),
      now: new Date().toISOString(),
      auction: d && String(d["type"]) === "auction" ? await (await import("./auction.server")).auctionView(data.leagueId).catch(() => null) : null,
      // The league's real starting lineup (superflex included) for the Team tab and the board label.
      slots: await footballLineupSlots(data.leagueId).catch(() => undefined),
    };
  });

const SLOT_ACCEPTS: Record<string, string[]> = {
  FLEX: ["RB", "WR", "TE"], WRRB: ["RB", "WR"], RBWR: ["RB", "WR"], WRTE: ["WR", "TE"],
  SUPERFLEX: ["QB", "RB", "WR", "TE"], OP: ["QB", "RB", "WR", "TE"],
};
const SLOT_SHORT: Record<string, string> = { SUPERFLEX: "SF", OP: "SF", DEF: "D/ST", WRRB: "W/R", RBWR: "W/R", WRTE: "W/T" };

async function footballLineupSlots(leagueId: string) {
  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const out: { label: string; accepts: string[] }[] = [];
  for (const s of settings.slots) {
    if (["BN", "IR", "IL", "TAXI"].includes(s.slot)) continue;
    for (let i = 0; i < s.count; i++) out.push({ label: SLOT_SHORT[s.slot] ?? s.slot, accepts: SLOT_ACCEPTS[s.slot] ?? [s.slot] });
  }
  return out.length ? out : undefined;
}

/** Same full current-value/dynasty board as live drafts, including rostered players. */
export const getMockBoard = createServerFn({ method: "GET" })
  .handler(async () => {
    const { requireLeague } = await import("./session.server");
    const { leagueId } = await requireLeague();
    const { getEnrichedCustomBoard } = await import("./draft-board.server");
    return getEnrichedCustomBoard(leagueId);
  });

/** The draft room's player list (heavy: values, form, byes). Fetched now and then, not every refresh. */
export const getDraftRoomBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const { getRoomBoard } = await import("./draft-board.server");
    return { board: await getRoomBoard(data.leagueId, 400) };
  });

/** Team grades for the Team tab (heavy), only while that tab is open. */
export const getDraftRoomGrades = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertMember(data.leagueId, context.userId);
    const r = await buildDraftRecap(data.leagueId, context.userId, { live: true }).catch(() => ({ teams: [] as RecapTeam[] }));
    return { grades: r.teams };
  });

