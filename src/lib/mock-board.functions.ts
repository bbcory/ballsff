import { createServerFn } from "@tanstack/react-start";

import type { DraftBoardPlayer } from "./draft-board.server";
import type { SlotDef } from "./league-settings";

export type MockMode = "dynasty" | "redraft";

export interface MockLeagueInfo {
  id: string;
  name: string;
  format: string;
  teamCount: number;
  slots: SlotDef[];
  rounds: number;
  minRounds: number;
  secondsPerPick: number;
  teams: { id: string; name: string; logoUrl: string | null }[];
  myTeamId: string | null;
}

export interface MockBoardResult {
  board: DraftBoardPlayer[];
  mode: MockMode;
  superflex: boolean;
  /** True when this is literally the league's draft-room board. */
  sameAsDraftRoom: boolean;
  valuesUpdatedAt: string | null;
  league: MockLeagueInfo | null;
}

const OK_SLOTS = new Set(["QB", "RB", "WR", "TE", "FLEX", "SUPERFLEX", "WRRB", "WRTE", "K", "DEF", "BN", "IR"]);

/**
 * Board for a solo or dynasty mock. With a football league you belong to, it is
 * the same board your draft room shows (same ranks, projections, tiers) when the
 * mock's type matches the league; mocking the other type uses the league's
 * scoring and lineup with that type's rankings. Without a league it uses the
 * custom setup sent in. Dynasty trade values are refreshed first if stale.
 */
export const getMockRoomBoard = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId?: string | null; mode: MockMode; teamCount?: number; slots?: SlotDef[]; scoring?: "ppr" | "half_ppr" | "standard"; tePremium?: number; playoff?: boolean }) => ({
    playoff: Boolean(d?.playoff),
    leagueId: d?.leagueId ? String(d.leagueId).slice(0, 40) : null,
    mode: (d?.mode === "dynasty" ? "dynasty" : "redraft") as MockMode,
    teamCount: Math.min(16, Math.max(4, Math.round(Number(d?.teamCount) || 12))),
    slots: (Array.isArray(d?.slots) ? d.slots : [])
      .filter((s) => s && OK_SLOTS.has(String(s.slot)))
      .map((s) => ({ slot: String(s.slot), count: Math.min(12, Math.max(0, Math.round(Number(s.count) || 0))) }))
      .slice(0, 14),
    scoring: (["ppr", "half_ppr", "standard"].includes(String(d?.scoring)) ? d.scoring : "ppr") as "ppr" | "half_ppr" | "standard",
    tePremium: Math.min(2, Math.max(0, Number(d?.tePremium) || 0)),
  }))
  .handler(async ({ data }): Promise<MockBoardResult> => {
    const { currentUserId, db } = await import("./session.server");
    const userId = await currentUserId();
    const conn = await db();
    const ls = await import("./league-settings");
    const { getCustomMockBoard, getEnrichedBoard } = await import("./draft-board.server");

    let valuesUpdatedAt: string | null = null;
    if (data.mode === "dynasty") {
      const { freshDynastyValues } = await import("./dynasty-rank.server");
      valuesUpdatedAt = await freshDynastyValues().catch(() => null);
    }

    // Playoff mock: no league board (unless the league IS a Playoff League), only the 14 playoff teams.
    if (data.leagueId && !data.playoff) {
      const [{ data: member }, { data: lg }] = await Promise.all([
        conn.from("league_members").select("league_id").eq("league_id", data.leagueId).eq("user_id", userId).maybeSingle(),
        conn.from("leagues").select("id, name, sport, league_format").eq("id", data.leagueId).maybeSingle(),
      ]);
      if (member && lg && (lg.sport ?? "nfl") === "nfl") {
        const { getLeagueSettings } = await import("./engine.server");
        const settings = await getLeagueSettings(data.leagueId);
        const leagueIsDynasty = settings.format === "dynasty";
        const same = leagueIsDynasty === (data.mode === "dynasty");
        const board = same ? await getEnrichedBoard(data.leagueId, 600, true) : await getCustomMockBoard(settings, data.mode);
        const { data: teams } = await conn.from("teams_v2").select("id, name, draft_slot, owner_user_id, logo_url").eq("league_id", data.leagueId).order("draft_slot");
        const list = (teams ?? []) as { id: string; name: string | null; owner_user_id: string | null; logo_url: string | null }[];
        return {
          board,
          mode: data.mode,
          superflex: ls.isSuperflexSlots(settings.slots),
          sameAsDraftRoom: same,
          valuesUpdatedAt,
          league: {
            id: lg.id,
            name: lg.name ?? "Your league",
            format: settings.format,
            teamCount: settings.teamCount,
            slots: settings.slots,
            rounds: Math.max(ls.minDraftRounds(settings.slots), settings.draft.rounds),
            minRounds: ls.minDraftRounds(settings.slots),
            secondsPerPick: settings.draft.seconds_per_pick,
            teams: list.map((t, i) => ({ id: t.id, name: t.name?.trim() || `Team ${i + 1}`, logoUrl: t.logo_url ?? null })),
            myTeamId: list.find((t) => t.owner_user_id === userId)?.id ?? null,
          },
        };
      }
    }

    const slots = data.slots.length ? data.slots : ls.DEFAULT_SETTINGS.slots;
    const settings = {
      ...ls.DEFAULT_SETTINGS,
      format: data.mode === "dynasty" ? ("dynasty" as const) : ("redraft" as const),
      teamCount: data.teamCount,
      slots,
      scoring: { ...ls.presetScoring(data.scoring), rec_te_bonus: data.tePremium, ...(data.tePremium ? { preset: "custom" as const } : {}) },
    };
    let board = await getCustomMockBoard(settings, data.mode, data.playoff ? 1200 : 600);
    if (data.playoff) board = await playoffMockBoard(board, settings.teamCount, slots);
    return { board, mode: data.mode, superflex: ls.isSuperflexSlots(slots), sameAsDraftRoom: false, valuesUpdatedAt, league: null };
  });

/**
 * A mock board for the playoffs: the 14 playoff teams only (the current picture
 * before Week 18 is final), ranked by value × expected playoff games like a real
 * Playoff League's draft room.
 */
async function playoffMockBoard(board: DraftBoardPlayer[], teamCount: number, slots: SlotDef[]): Promise<DraftBoardPlayer[]> {
  const { currentWeek } = await import("./lineup.server");
  const pl = await import("./playoff-league.server");
  const { season } = await currentWeek();
  let pic = await pl.playoffPicture(season);
  if (pic.field.length !== 14) { await pl.syncPlayoffField(season).catch(() => null); pic = await pl.playoffPicture(season); }
  if (pic.field.length !== 14) throw new Error("The playoff picture isn't available right now. Try again in a bit.");
  const { playoffBoard } = await import("./playoff-league");
  const { canonicalTeamCode } = await import("./nfl-team-codes");
  const starters: Record<string, number> = {};
  for (const sl of slots) if (sl.slot !== "BN" && sl.slot !== "IR") starters[sl.slot] = (starters[sl.slot] ?? 0) + sl.count;
  const ranked = playoffBoard(board.map((p) => ({ ...p, nflTeam: canonicalTeamCode(String(p.nflTeam ?? "")), outlook: p.proj })), pic.field, pic.expected, { teamCount, starters }, pic.out);
  return ranked.map((b, i) => {
    const rank = i + 1;
    const tier = rank <= teamCount ? 1 : rank <= teamCount * 3 ? 2 : rank <= teamCount * 7 ? 3 : 4;
    return { ...b.player, rank, tier, tierLabel: ["Elite", "Strong", "Starter", "Depth"][tier - 1] ?? "Depth", playoffGames: b.games, playoffSeed: b.seed, wildCardBye: b.wildCardBye };
  });
}

export type DailyMockSport = "nba" | "nhl" | "mlb";

export interface DailyMockBoardResult {
  board: DraftBoardPlayer[];
  sport: DailyMockSport;
  slots: SlotDef[];
  eligibility: Record<string, string[]>;
  ages: { young: number; old: number };
  league: MockLeagueInfo | null;
}

/**
 * Dynasty startup board for basketball, hockey or baseball: the sport's dynasty
 * rankings (same 0–100 scores as its Dynasty Rankings page). With a league of that
 * sport you belong to, the mock uses its lineup and team names; otherwise the
 * sport's default lineup.
 */
export const getDailyMockBoard = createServerFn({ method: "POST" })
  .inputValidator((d: { sport: DailyMockSport; leagueId?: string | null }) => ({
    sport: (["nba", "nhl", "mlb"].includes(String(d?.sport)) ? d.sport : "nba") as DailyMockSport,
    leagueId: d?.leagueId ? String(d.leagueId).slice(0, 40) : null,
  }))
  .handler(async ({ data }): Promise<DailyMockBoardResult> => {
    const { currentUserId, db } = await import("./session.server");
    const userId = await currentUserId();
    const conn = await db();
    const { FANTASY_SPORTS } = await import("./fantasy-sports");
    const { DAILY_SELL_AGE, DAILY_YOUNG_AGE } = await import("./hoops-dynasty");
    const hd = await import("./hoops-dynasty.server");
    const def = FANTASY_SPORTS[data.sport];
    const [values, rookies] = await Promise.all([hd.dailyDynastyValues(data.sport), hd.dailyRookies(data.sport).catch(() => [])]);
    const rookieIds = new Set(rookies.map((r) => r.id));

    let slots: SlotDef[] = def.defaultSlots;
    let league: MockLeagueInfo | null = null;
    if (data.leagueId) {
      const [{ data: member }, { data: lg }] = await Promise.all([
        conn.from("league_members").select("league_id").eq("league_id", data.leagueId).eq("user_id", userId).maybeSingle(),
        conn.from("leagues").select("id, sport").eq("id", data.leagueId).maybeSingle(),
      ]);
      if (member && lg?.sport === data.sport) {
        const b = await (await import("./hoops.server")).hoopsLeagueBundle(data.leagueId);
        slots = b.slots;
        const slotOf = (t: unknown) => Number((t as { draft_slot?: number | null }).draft_slot ?? 99);
        const teams = [...b.teams].sort((a, c) => slotOf(a) - slotOf(c));
        const rounds = slots.filter((s) => s.slot !== "IR" && s.slot !== "IL").reduce((n, s) => n + s.count, 0);
        league = {
          id: b.league.id,
          name: b.league.name ?? "Your league",
          format: b.league.league_format ?? "redraft",
          teamCount: teams.length,
          slots,
          rounds,
          minRounds: rounds,
          secondsPerPick: 60,
          teams: teams.map((t, i) => ({ id: t.id, name: t.name?.trim() || `Team ${i + 1}`, logoUrl: t.logo_url ?? null })),
          myTeamId: teams.find((t) => t.owner_user_id === userId)?.id ?? null,
        };
      }
    }

    const ranked = [...values.entries()].filter(([, v]) => v.value > 0 && v.position).sort((a, c) => c[1].value - a[1].value).slice(0, 700);
    const teamCount = league?.teamCount ?? 12;
    const board: DraftBoardPlayer[] = ranked.map(([id, v], i) => {
      const rank = i + 1;
      const tier = rank <= teamCount ? 1 : rank <= teamCount * 3 ? 2 : rank <= teamCount * 7 ? 3 : 4;
      return {
        id,
        name: v.name,
        position: v.position,
        nflTeam: v.team ?? "",
        injury: "",
        headshot: v.headshot,
        rank,
        adp: null,
        proj: 0,
        vor: 0,
        tier,
        tierLabel: ["Elite", "Strong", "Starter", "Depth"][tier - 1] ?? "Depth",
        bye: null,
        form: [],
        rookieLabel: rookieIds.has(id) ? "Rookie" : null,
        age: v.age,
        dynastyValue: v.value,
        basis: "dynasty",
      };
    });
    const eligibility: Record<string, string[]> = {};
    for (const [slot, ok] of Object.entries(def.slotEligibility)) if (slot !== "BN" && slot !== "IR") eligibility[slot] = ok;
    return { board, sport: data.sport, slots, eligibility, ages: { young: DAILY_YOUNG_AGE[data.sport], old: DAILY_SELL_AGE[data.sport] }, league };
  });
