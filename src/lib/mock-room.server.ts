import { db } from "./session.server";
import {
  addToRoster,
  aiPick,
  normalizePosition,
  picksForSlot,
  roundForPick,
  slotForPick,
  type BoardPlayer,
} from "./mock-draft";
import type { Room, RoomBoardPlayer, RoomPick, RoomSeat, RoomState } from "./mock-room";

const MAX_STEPS = 60;

export function generateCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 5; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export async function loadState(roomId: string): Promise<RoomState | null> {
  const supabase = await db();
  const { data: room } = await supabase.from("mock_rooms").select("*").eq("id", roomId).maybeSingle();
  if (!room) return null;
  const [{ data: seats }, { data: picks }] = await Promise.all([
    supabase
      .from("mock_room_seats")
      .select("id, slot, team_name, display_name, is_ai, ready, autopick")
      .eq("room_id", roomId)
      .order("slot"),
    supabase
      .from("mock_room_picks")
      .select(
        "overall, round, slot, team_name, drafted_by, is_ai, player_name, position, nfl_team, player_rank",
      )
      .eq("room_id", roomId)
      .order("overall"),
  ]);
  const r = room as unknown as Room & { board: RoomBoardPlayer[] };
  return {
    room: {
      id: r.id,
      code: r.code,
      name: r.name,
      host_key: r.host_key,
      team_count: r.team_count,
      rounds: r.rounds,
      seconds_per_pick: r.seconds_per_pick,
      ai_speed_ms: r.ai_speed_ms,
      status: r.status,
      current_overall: r.current_overall,
      pick_deadline: r.pick_deadline,
      created_at: r.created_at,
    },
    seats: (seats ?? []) as unknown as RoomSeat[],
    picks: (picks ?? []) as unknown as RoomPick[],
    board: (r.board ?? []) as RoomBoardPlayer[],
  };
}

function availableFrom(board: RoomBoardPlayer[], picks: RoomPick[]): BoardPlayer[] {
  const taken = new Set(picks.map((p) => p.player_name));
  return board
    .filter((p) => !taken.has(p.name))
    .map((p) => ({
      id: p.id,
      rank: p.rank,
      name: p.name,
      position: normalizePosition(p.position),
      nfl_team: p.nfl_team,
    }));
}

/** Choose a player for a slot the way the solo mock's AI does (K/DEF held for the last picks). */
function chooseForSlot(
  state: RoomState,
  slot: number,
  overall: number,
  noise: number[],
): BoardPlayer | null {
  const { room, board, picks } = state;
  const pool = availableFrom(board, picks);
  if (pool.length === 0) return null;

  const roster: Record<string, number> = {};
  for (const p of picks.filter((x) => x.slot === slot)) addToRoster(roster, p.position);

  const picksLeft = picksForSlot(slot, room.team_count, room.rounds).filter(
    (o) => o >= overall,
  ).length;
  const missing = (["DEF", "K"] as const).filter((pos) => (roster[pos] ?? 0) < 1);
  if (missing.length > 0 && picksLeft <= missing.length) {
    const want = missing[0]!;
    const forced = pool.find((p) => normalizePosition(p.position) === want);
    if (forced) return forced;
  }

  return aiPick(
    pool,
    roster,
    roundForPick(overall, room.team_count),
    room.rounds,
    noise[slot - 1] ?? 1,
  );
}

async function insertPick(
  state: RoomState,
  slot: number,
  overall: number,
  player: BoardPlayer,
  draftedBy: string,
  isAi: boolean,
): Promise<boolean> {
  const supabase = await db();
  const seat = state.seats.find((s) => s.slot === slot);
  const { error } = await supabase.from("mock_room_picks").insert({
    room_id: state.room.id,
    overall,
    round: roundForPick(overall, state.room.team_count),
    slot,
    team_name: seat?.team_name || `Team ${slot}`,
    drafted_by: draftedBy,
    is_ai: isAi,
    player_name: player.name,
    position: normalizePosition(player.position),
    nfl_team: player.nfl_team,
    player_rank: player.rank,
  });
  if (error) return false; // someone else already made this pick

  state.picks.push({
    overall,
    round: roundForPick(overall, state.room.team_count),
    slot,
    team_name: seat?.team_name || `Team ${slot}`,
    drafted_by: draftedBy,
    is_ai: isAi,
    player_name: player.name,
    position: normalizePosition(player.position),
    nfl_team: player.nfl_team,
    player_rank: player.rank,
  });
  return true;
}

async function setClock(state: RoomState, overall: number) {
  const supabase = await db();
  const total = state.room.team_count * state.room.rounds;
  if (overall > total || availableFrom(state.board, state.picks).length === 0) {
    await supabase
      .from("mock_rooms")
      .update({ status: "complete", pick_deadline: null, current_overall: overall })
      .eq("id", state.room.id);
    state.room.status = "complete";
    state.room.pick_deadline = null;
    state.room.current_overall = overall;
    return;
  }
  const slot = slotForPick(overall, state.room.team_count);
  const seat = state.seats.find((s) => s.slot === slot);
  const human = seat && !seat.is_ai && !seat.autopick;
  const ms = human ? state.room.seconds_per_pick * 1000 : state.room.ai_speed_ms;
  const deadline = new Date(Date.now() + ms).toISOString();
  await supabase
    .from("mock_rooms")
    .update({ current_overall: overall, pick_deadline: deadline })
    .eq("id", state.room.id);
  state.room.current_overall = overall;
  state.room.pick_deadline = deadline;
}

/**
 * Runs the room clock forward: AI seats pick when their (short) timer expires,
 * human seats get auto-picked if they let the clock run out.
 */
export async function advanceRoom(roomId: string): Promise<RoomState | null> {
  let state = await loadState(roomId);
  if (!state) return null;
  if (state.room.status !== "drafting") return state;

  const supabase = await db();
  const { data: raw } = await supabase.from("mock_rooms").select("noise").eq("id", roomId).maybeSingle();
  const noise = ((raw?.noise as unknown as number[]) ?? []) as number[];

  for (let step = 0; step < MAX_STEPS; step++) {
    const overall = state.picks.length + 1;
    const total = state.room.team_count * state.room.rounds;
    if (overall > total || availableFrom(state.board, state.picks).length === 0) {
      await setClock(state, overall);
      break;
    }

    if (state.room.current_overall !== overall) {
      await setClock(state, overall);
    }

    const deadline = state.room.pick_deadline ? Date.parse(state.room.pick_deadline) : 0;
    if (Date.now() < deadline) break;

    const slot = slotForPick(overall, state.room.team_count);
    const player = chooseForSlot(state, slot, overall, noise);
    if (!player) {
      await setClock(state, overall + 1);
      break;
    }
    const seat = state.seats.find((s) => s.slot === slot);
    const ok = await insertPick(
      state,
      slot,
      overall,
      player,
      seat && !seat.is_ai ? "Autopick" : "AI",
      true,
    );
    if (!ok) {
      state = (await loadState(roomId))!;
      continue;
    }
    await setClock(state, state.picks.length + 1);
  }

  return state;
}

/** A human seat makes a pick. Returns the refreshed state. */
export async function humanPick(
  roomId: string,
  claimKey: string,
  playerName: string,
): Promise<RoomState | null> {
  const state = await loadState(roomId);
  if (!state) throw new Error("That draft room is gone.");
  if (state.room.status !== "drafting") throw new Error("The draft isn't running.");

  const overall = state.picks.length + 1;
  const slot = slotForPick(overall, state.room.team_count);
  const seat = state.seats.find((s) => s.slot === slot);
  const supabase = await db();
  const { data: owner } = await supabase
    .from("mock_room_seats")
    .select("slot")
    .eq("room_id", roomId)
    .eq("slot", slot)
    .eq("claim_key", claimKey)
    .maybeSingle();
  if (!owner) throw new Error("It isn't your pick.");

  const player = availableFrom(state.board, state.picks).find((p) => p.name === playerName);
  if (!player) throw new Error("That player is already off the board.");

  // Every roster must end with a defense and a kicker.
  const have = new Set(
    state.picks.filter((p) => p.slot === slot).map((p) => normalizePosition(p.position)),
  );
  const missing = (["DEF", "K"] as const).filter((pos) => !have.has(pos));
  if (missing.length > 0) {
    const picksLeft = picksForSlot(slot, state.room.team_count, state.room.rounds).filter(
      (o) => o >= overall,
    ).length;
    if (picksLeft <= missing.length && normalizePosition(player.position) !== missing[0]) {
      throw new Error(
        `You still need a ${missing[0] === "DEF" ? "defense" : "kicker"} — this pick has to fill it.`,
      );
    }
  }

  const ok = await insertPick(state, slot, overall, player, seat?.display_name ?? "", false);
  if (!ok) throw new Error("Someone just took that pick.");
  await setClock(state, state.picks.length + 1);
  return advanceRoom(roomId);
}
