import { createServerFn } from "@tanstack/react-start";

import { requireMember, db } from "./session.server";
import { advanceRoom, generateCode, humanPick, loadState } from "./mock-room.server";
import { makeTeamNoise, normalizePosition } from "./mock-draft";
import type { RoomBoardPlayer, RoomState, RoomSummary } from "./mock-room";

/** The host key is a secret; every viewer of the room gets this state, so blank it. */
function withoutSecrets<T extends RoomState | null>(state: T): T {
  if (!state) return state;
  return { ...state, room: { ...state.room, host_key: "" } };
}

const isSpecial = (pos: string) => pos === "K" || pos === "DEF";
const sortKey = (p: { rank: number; position: string }) =>
  (isSpecial(normalizePosition(p.position)) ? 10000 : 0) + p.rank;

export const listRooms = createServerFn({ method: "POST" }).handler(async () => {
  await requireMember();
  const supabase = await db();
  const { data: rooms } = await supabase
    .from("mock_rooms")
    .select("id, code, name, status, team_count, rounds, seconds_per_pick, created_at")
    .neq("status", "complete")
    .order("created_at", { ascending: false })
    .limit(12);
  const ids = (rooms ?? []).map((r) => r.id);
  const { data: seats } = ids.length
    ? await supabase.from("mock_room_seats").select("room_id, is_ai").in("room_id", ids)
    : { data: [] as { room_id: string; is_ai: boolean }[] };
  return (rooms ?? []).map((r) => ({
    ...r,
    humans: (seats ?? []).filter((s) => s.room_id === r.id && !s.is_ai).length,
  })) as RoomSummary[];
});

export const createRoom = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      name: string;
      hostKey: string;
      teamCount: number;
      rounds: number;
      secondsPerPick: number;
      aiSpeedMs: number;
      teamNames: string[];
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();

    const { requireLeague } = await import("./session.server");
    const { leagueId } = await requireLeague();
    const { getEnrichedCustomBoard } = await import("./draft-board.server");
    const board: RoomBoardPlayer[] = (await getEnrichedCustomBoard(leagueId)).map((p) => ({
      id: p.id, rank: p.rank, name: p.name, position: p.position, nfl_team: p.nflTeam,
    }));
    if (board.length < data.teamCount * 3) {
      throw new Error("Import more players on the Player Rankings page first.");
    }

    const teamCount = Math.min(20, Math.max(4, data.teamCount || 10));
    const rounds = Math.min(24, Math.max(4, data.rounds || 16));

    let code = generateCode();
    for (let i = 0; i < 5; i++) {
      const { data: clash } = await supabase
        .from("mock_rooms")
        .select("id")
        .eq("code", code)
        .maybeSingle();
      if (!clash) break;
      code = generateCode();
    }

    const { data: room, error } = await supabase
      .from("mock_rooms")
      .insert({
        code,
        name: (data.name ?? "").trim().slice(0, 60) || "Live mock draft",
        host_key: data.hostKey,
        team_count: teamCount,
        rounds,
        seconds_per_pick: Math.min(300, Math.max(10, data.secondsPerPick || 60)),
        ai_speed_ms: Math.min(8000, Math.max(300, data.aiSpeedMs || 1500)),
        board: board as unknown as never,
        noise: makeTeamNoise(teamCount) as unknown as never,
      })
      .select("id")
      .single();
    if (error || !room) throw new Error(error?.message ?? "Couldn't create that room.");

    const seats = Array.from({ length: teamCount }, (_, i) => ({
      room_id: room.id,
      slot: i + 1,
      team_name: (data.teamNames[i] ?? "").trim() || `Team ${i + 1}`,
      is_ai: true,
      ready: true,
    }));
    await supabase.from("mock_room_seats").insert(seats);

    return { id: room.id, code };
  });

export const getRoom = createServerFn({ method: "POST" })
  .inputValidator((data: { id?: string; code?: string; claimKey?: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    let id = data.id ?? "";
    if (!id && data.code) {
      const { data: row } = await supabase
        .from("mock_rooms")
        .select("id")
        .eq("code", data.code.trim().toUpperCase())
        .maybeSingle();
      id = row?.id ?? "";
    }
    if (!id) return null;
    const state = await advanceRoom(id);
    if (state && data.claimKey) {
      const { data: mine } = await supabase
        .from("mock_room_seats")
        .select("slot")
        .eq("room_id", id)
        .eq("claim_key", data.claimKey);
      const slots = new Set((mine ?? []).map((s) => s.slot));
      state.seats = state.seats.map((s) => ({ ...s, mine: slots.has(s.slot) }));
    }
    return withoutSecrets(state as RoomState | null);
  });

export const claimSeat = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { roomId: string; slot: number; displayName: string; claimKey: string }) => data,
  )
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const state = await loadState(data.roomId);
    if (!state) throw new Error("That room is gone.");
    if (state.room.status !== "lobby") throw new Error("The draft already started.");
    if (!data.claimKey || data.claimKey.length < 8) throw new Error("Refresh the page and try again.");

    // Take the seat only if it is still open, so two people can't both get it.
    const { data: taken, error } = await supabase
      .from("mock_room_seats")
      .update({
        is_ai: false,
        display_name: (data.displayName ?? "").trim().slice(0, 40) || "Manager",
        claim_key: data.claimKey,
        ready: false,
        autopick: false,
      })
      .eq("room_id", data.roomId)
      .eq("slot", data.slot)
      .eq("is_ai", true)
      .select("id");
    if (error) throw new Error(error.message);
    if (!taken?.length) {
      const { data: already } = await supabase
        .from("mock_room_seats")
        .select("id")
        .eq("room_id", data.roomId)
        .eq("slot", data.slot)
        .eq("claim_key", data.claimKey)
        .maybeSingle();
      if (!already) throw new Error("That seat is taken.");
    }

    // Then drop any other seat this person held, so a failed claim never costs them their old one.
    await supabase
      .from("mock_room_seats")
      .update({ is_ai: true, display_name: "", claim_key: "", ready: true, autopick: false })
      .eq("room_id", data.roomId)
      .eq("claim_key", data.claimKey)
      .neq("slot", data.slot);
    return { ok: true };
  });

export const leaveSeat = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; claimKey: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    await supabase
      .from("mock_room_seats")
      .update({ is_ai: true, display_name: "", claim_key: "", ready: true, autopick: false })
      .eq("room_id", data.roomId)
      .eq("claim_key", data.claimKey);
    return { ok: true };
  });

export const setReady = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; claimKey: string; ready: boolean }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    await supabase
      .from("mock_room_seats")
      .update({ ready: data.ready })
      .eq("room_id", data.roomId)
      .eq("claim_key", data.claimKey);
    return { ok: true };
  });

export const setAutopick = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; claimKey: string; autopick: boolean }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    await supabase
      .from("mock_room_seats")
      .update({ autopick: data.autopick })
      .eq("room_id", data.roomId)
      .eq("claim_key", data.claimKey);
    return { ok: true };
  });

export const updateRoomSettings = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      roomId: string;
      hostKey: string;
      secondsPerPick: number;
      aiSpeedMs: number;
      rounds: number;
      name: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const state = await loadState(data.roomId);
    if (!state) throw new Error("That room is gone.");
    if (state.room.host_key !== data.hostKey) throw new Error("Only the host can change settings.");
    if (state.room.status !== "lobby") throw new Error("Settings lock once the draft starts.");
    await supabase
      .from("mock_rooms")
      .update({
        name: (data.name ?? "").trim().slice(0, 60) || state.room.name,
        seconds_per_pick: Math.min(300, Math.max(10, data.secondsPerPick)),
        ai_speed_ms: Math.min(8000, Math.max(300, data.aiSpeedMs)),
        rounds: Math.min(24, Math.max(4, data.rounds)),
      })
      .eq("id", data.roomId);
    return { ok: true };
  });

export const startRoom = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; hostKey: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const state = await loadState(data.roomId);
    if (!state) throw new Error("That room is gone.");
    if (state.room.host_key !== data.hostKey) throw new Error("Only the host can start the draft.");
    const humans = state.seats.filter((s) => !s.is_ai);
    if (humans.some((s) => !s.ready)) throw new Error("Everyone has to ready up first.");
    await supabase
      .from("mock_rooms")
      .update({
        status: "drafting",
        // 0 forces the engine to set a proper clock for whoever is on the board first.
        current_overall: 0,
        pick_deadline: new Date(Date.now() + 3000).toISOString(),
      })
      .eq("id", data.roomId);
    return { ok: true };
  });

export const makeRoomPick = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; claimKey: string; playerName: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    return withoutSecrets((await humanPick(data.roomId, data.claimKey, data.playerName)) as RoomState | null);
  });

export const closeRoom = createServerFn({ method: "POST" })
  .inputValidator((data: { roomId: string; hostKey: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const supabase = await db();
    const state = await loadState(data.roomId);
    if (!state) return { ok: true };
    if (state.room.host_key !== data.hostKey) throw new Error("Only the host can close the room.");
    await supabase.from("mock_rooms").delete().eq("id", data.roomId);
    return { ok: true };
  });
