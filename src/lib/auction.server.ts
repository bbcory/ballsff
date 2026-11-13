/**
 * Auction draft engine (NFL leagues). Reuses the snake draft's tables:
 * - draft_picks_v2 rows are each team's roster spots (rounds per team); a sale
 *   fills the winner's first empty spot and records the price.
 * - drafts.current_team_id is whoever nominates; drafts.pick_expires_at is the
 *   running clock (nomination or bidding), so the existing draft-clock job and
 *   open draft rooms drive auctions through sweepExpiredPick.
 * - draft_auctions holds the player on the block and the high bid.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { auctionBudgets, bidProblem, clampBidSeconds, MIN_BID, NOMINATION_SECONDS, nextNominator, type AuctionTeamState } from "./auction";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

interface Lot { draft_id: string; league_id: string; budget: number; bid_seconds: number; lot_no: number; player_id: string | null; high_bid: number | null; high_team_id: string | null }

async function loadAuction(conn: SupabaseClient, leagueId: string) {
  const { data: draft } = await conn.from("drafts").select("*").eq("league_id", leagueId).maybeSingle();
  if (!draft || draft.type !== "auction") return null;
  const { data: lot } = await conn.from("draft_auctions").select("*").eq("draft_id", draft.id).maybeSingle();
  if (!lot) return null;
  return { draft, lot: lot as Lot };
}

async function teamOrder(conn: SupabaseClient, leagueId: string) {
  const { data } = await conn.from("teams_v2").select("id, draft_slot").eq("league_id", leagueId).order("draft_slot");
  return (data ?? []).filter((t) => t.draft_slot !== null).map((t) => t.id as string);
}

async function budgets(conn: SupabaseClient, draftId: string, order: string[], budget: number) {
  const { data } = await conn.from("draft_picks_v2").select("team_id, player_id, price").eq("draft_id", draftId);
  return auctionBudgets(order, (data ?? []).map((p) => ({ teamId: p.team_id as string, playerId: p.player_id as string | null, price: p.price as number | null })), budget);
}

/** Position limits: same caps and "you still need a K/DEF" rule as snake drafts. */
async function positionProblem(leagueId: string, teamId: string, open: number, playerId: string): Promise<string | null> {
  const conn = await db();
  const [{ data: player }, { data: spots }] = await Promise.all([
    conn.from("nfl_players").select("position").eq("id", playerId).maybeSingle(),
    conn.from("roster_spots").select("nfl_players(position)").eq("league_id", leagueId).eq("team_id", teamId),
  ]);
  if (!player) return "Unknown player.";
  const counts: Record<string, number> = {};
  for (const s of (spots ?? []) as unknown as { nfl_players: { position: string } | null }[]) {
    const pos = s.nfl_players?.position ?? "";
    counts[pos] = (counts[pos] ?? 0) + 1;
  }
  const { draftRulesFor, forcedPosition } = await import("./engine.server");
  const { data: draft } = await conn.from("drafts").select("rounds, kind").eq("league_id", leagueId).maybeSingle();
  const rules = await draftRulesFor(leagueId, (draft ?? {}) as { rounds?: number; kind?: string });
  if ((counts[player.position] ?? 0) >= (rules.caps[player.position] ?? 99)) return `Roster limit reached at ${player.position}.`;
  const forced = forcedPosition(counts, open, rules.required);
  if (forced && player.position !== forced) return `You still need a ${forced === "DEF" ? "defense" : "kicker"} — that has to come first.`;
  return null;
}

export async function startAuctionDraft(leagueId: string, rounds: number, bidSeconds: number, budget: number) {
  const { startDraft } = await import("./engine.server");
  const draft = await startDraft(leagueId, rounds, clampBidSeconds(bidSeconds));
  const conn = await db();
  const b = Math.min(1000, Math.max(Math.max(10, rounds), Math.round(budget) || 200));
  await conn
    .from("drafts")
    .update({ type: "auction", current_overall_pick: 1, pick_expires_at: new Date(Date.now() + NOMINATION_SECONDS * 1000).toISOString() })
    .eq("id", draft.id);
  await conn.from("draft_auctions").insert({ draft_id: draft.id, league_id: leagueId, budget: b, bid_seconds: clampBidSeconds(bidSeconds), lot_no: 1 });
  return draft;
}

export async function nominate(leagueId: string, teamId: string, playerId: string, opening: number) {
  const conn = await db();
  const a = await loadAuction(conn, leagueId);
  if (!a || a.draft.status !== "live") throw new Error("The auction isn't running.");
  if (a.draft.current_team_id !== teamId) throw new Error("It's not your turn to nominate.");
  if (a.lot.player_id) throw new Error("A player is already on the block.");
  const { data: taken } = await conn.from("roster_spots").select("id").eq("league_id", leagueId).eq("player_id", playerId).maybeSingle();
  if (taken) throw new Error("That player is already on a roster.");
  const order = await teamOrder(conn, leagueId);
  const team = (await budgets(conn, a.draft.id, order, a.lot.budget)).find((t) => t.teamId === teamId);
  const amount = Math.round(opening) || MIN_BID;
  const problem = bidProblem({ amount, highBid: MIN_BID - 1, isHighBidder: false, team }) ?? (await positionProblem(leagueId, teamId, team?.open ?? 0, playerId));
  if (problem) throw new Error(problem);
  const { data: won } = await conn
    .from("draft_auctions")
    .update({ player_id: playerId, high_bid: amount, high_team_id: teamId, updated_at: new Date().toISOString() })
    .eq("draft_id", a.draft.id)
    .eq("lot_no", a.lot.lot_no)
    .is("player_id", null)
    .select("draft_id");
  if (!won?.length) throw new Error("Someone just nominated. Refresh the room.");
  await conn.from("drafts").update({ pick_expires_at: new Date(Date.now() + a.lot.bid_seconds * 1000).toISOString() }).eq("id", a.draft.id);
  return { ok: true };
}

export async function placeBid(leagueId: string, teamId: string, amount: number) {
  const conn = await db();
  const a = await loadAuction(conn, leagueId);
  if (!a || a.draft.status !== "live") throw new Error("The auction isn't running.");
  if (!a.lot.player_id) throw new Error("Nobody is on the block yet.");
  if (a.draft.pick_expires_at && Date.parse(a.draft.pick_expires_at) <= Date.now()) throw new Error("Bidding on this player has closed.");
  const order = await teamOrder(conn, leagueId);
  const team = (await budgets(conn, a.draft.id, order, a.lot.budget)).find((t) => t.teamId === teamId);
  const high = a.lot.high_bid ?? 0;
  const problem = bidProblem({ amount, highBid: high, isHighBidder: a.lot.high_team_id === teamId, team }) ?? (await positionProblem(leagueId, teamId, team?.open ?? 0, a.lot.player_id));
  if (problem) throw new Error(problem);
  // Only lands if nobody bid this much or more in the meantime.
  const { data: won } = await conn
    .from("draft_auctions")
    .update({ high_bid: amount, high_team_id: teamId, updated_at: new Date().toISOString() })
    .eq("draft_id", a.draft.id)
    .eq("lot_no", a.lot.lot_no)
    .eq("player_id", a.lot.player_id)
    .lt("high_bid", amount)
    .select("draft_id");
  if (!won?.length) throw new Error("Someone bid at least that much first. Bid again.");
  // Every new bid gives the room the full bid clock again.
  await conn.from("drafts").update({ pick_expires_at: new Date(Date.now() + a.lot.bid_seconds * 1000).toISOString() }).eq("id", a.draft.id).eq("status", "live");
  return { ok: true };
}

/** Best legal player the nominating team can open at $1 (their queue first). */
async function autoNominee(conn: SupabaseClient, leagueId: string, teamId: string, open: number) {
  const { getAvailableBoard } = await import("./engine.server");
  const [board, { data: queued }] = await Promise.all([
    getAvailableBoard(leagueId, 150),
    conn.from("draft_queues").select("player_id, rank").eq("team_id", teamId).order("rank"),
  ]);
  const byId = new Map(board.map((p) => [p.id, p]));
  const candidates = [...(queued ?? []).map((q) => byId.get(q.player_id as string)).filter(Boolean), ...board] as { id: string }[];
  for (const p of candidates.slice(0, 40)) if (!(await positionProblem(leagueId, teamId, open, p.id))) return p.id;
  return null;
}

/** Called when the clock runs out (via sweepExpiredPick): sell the player, or nominate for an idle team. */
export async function sweepAuction(leagueId: string): Promise<{ autopicked: boolean }> {
  const conn = await db();
  const a = await loadAuction(conn, leagueId);
  if (!a || a.draft.status !== "live" || !a.draft.pick_expires_at) return { autopicked: false };
  if (Date.parse(a.draft.pick_expires_at) > Date.now()) return { autopicked: false };
  // Claim the expired clock so only one caller acts on it.
  const { data: claimed } = await conn
    .from("drafts")
    .update({ pick_expires_at: null })
    .eq("id", a.draft.id)
    .eq("status", "live")
    .eq("pick_expires_at", a.draft.pick_expires_at)
    .select("id");
  if (!claimed?.length) return { autopicked: false };
  const giveBack = () =>
    conn.from("drafts").update({ pick_expires_at: new Date(Date.now() + 5_000).toISOString() }).eq("id", a.draft.id).is("pick_expires_at", null);

  try {
    const order = await teamOrder(conn, leagueId);
    if (!a.lot.player_id) {
      // Nominating team ran out of time: open the best available player at $1 for them.
      const teamId = a.draft.current_team_id as string | null;
      const team = (await budgets(conn, a.draft.id, order, a.lot.budget)).find((t) => t.teamId === teamId);
      const pick = teamId && team && team.open > 0 ? await autoNominee(conn, leagueId, teamId, team.open) : null;
      if (!teamId || !pick) {
        await nextLot(conn, leagueId, a.draft.id, a.lot, order);
        return { autopicked: false };
      }
      await conn.from("draft_auctions").update({ player_id: pick, high_bid: MIN_BID, high_team_id: teamId, updated_at: new Date().toISOString() }).eq("draft_id", a.draft.id).eq("lot_no", a.lot.lot_no).is("player_id", null);
      await conn.from("drafts").update({ pick_expires_at: new Date(Date.now() + a.lot.bid_seconds * 1000).toISOString() }).eq("id", a.draft.id).is("pick_expires_at", null);
      return { autopicked: true };
    }
    await sell(conn, leagueId, a.draft.id, a.lot);
    await nextLot(conn, leagueId, a.draft.id, a.lot, order);
    return { autopicked: true };
  } catch (error) {
    await giveBack();
    console.error("auction sweep failed", leagueId, error);
    return { autopicked: false };
  }
}

async function sell(conn: SupabaseClient, leagueId: string, draftId: string, lot: Lot) {
  if (!lot.player_id || !lot.high_team_id) return;
  const { data: spot } = await conn
    .from("draft_picks_v2")
    .select("id")
    .eq("draft_id", draftId)
    .eq("team_id", lot.high_team_id)
    .is("player_id", null)
    .order("overall_pick")
    .limit(1)
    .maybeSingle();
  if (!spot) return;
  const { data: filled } = await conn
    .from("draft_picks_v2")
    .update({ player_id: lot.player_id, price: lot.high_bid ?? MIN_BID, picked_at: new Date().toISOString(), is_autopick: false })
    .eq("id", spot.id)
    .is("player_id", null)
    .select("id");
  if (!filled?.length) throw new Error("spot already filled");
  const { error } = await conn.from("roster_spots").insert({ league_id: leagueId, team_id: lot.high_team_id, player_id: lot.player_id, acquisition: "draft" });
  if (error) {
    await conn.from("draft_picks_v2").update({ player_id: null, price: null, picked_at: null }).eq("id", spot.id);
    throw new Error(error.message);
  }
}

/** Clear the block and hand the nomination to the next team with room, or finish the draft. */
async function nextLot(conn: SupabaseClient, leagueId: string, draftId: string, lot: Lot, order: string[]) {
  const states = await budgets(conn, draftId, order, lot.budget);
  const openBy = new Map(states.map((s) => [s.teamId, s.open]));
  const { data: d } = await conn.from("drafts").select("current_team_id, current_overall_pick").eq("id", draftId).maybeSingle();
  const next = nextNominator(order, (d?.current_team_id as string | null) ?? null, openBy);
  await conn.from("draft_auctions").update({ lot_no: lot.lot_no + 1, player_id: null, high_bid: null, high_team_id: null, updated_at: new Date().toISOString() }).eq("draft_id", draftId).eq("lot_no", lot.lot_no);
  if (!next) {
    // Every roster is full: the snake engine's finish step completes the draft.
    const { advanceDraft } = await import("./engine.server");
    await advanceDraft(leagueId);
    return;
  }
  await conn
    .from("drafts")
    .update({ current_team_id: next, current_overall_pick: Number(d?.current_overall_pick ?? 1) + 1, pick_expires_at: new Date(Date.now() + NOMINATION_SECONDS * 1000).toISOString(), updated_at: new Date().toISOString() })
    .eq("id", draftId);
}

export interface AuctionView {
  budget: number;
  bidSeconds: number;
  lotNo: number;
  player: { id: string; name: string; position: string; nflTeam: string | null; headshot: string | null } | null;
  highBid: number | null;
  highTeamId: string | null;
  teams: AuctionTeamState[];
}

/** What the draft room shows for an auction. */
export async function auctionView(leagueId: string): Promise<AuctionView | null> {
  const conn = await db();
  const a = await loadAuction(conn, leagueId);
  if (!a) return null;
  const order = await teamOrder(conn, leagueId);
  const [teams, player] = await Promise.all([
    budgets(conn, a.draft.id, order, a.lot.budget),
    a.lot.player_id ? conn.from("nfl_players").select("id, full_name, position, nfl_team, headshot_url").eq("id", a.lot.player_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const p = player.data as { id: string; full_name: string; position: string; nfl_team: string | null; headshot_url: string | null } | null;
  return {
    budget: a.lot.budget,
    bidSeconds: a.lot.bid_seconds,
    lotNo: a.lot.lot_no,
    player: p ? { id: p.id, name: p.full_name, position: p.position, nflTeam: p.nfl_team, headshot: p.headshot_url } : null,
    highBid: a.lot.high_bid,
    highTeamId: a.lot.high_team_id,
    teams,
  };
}
