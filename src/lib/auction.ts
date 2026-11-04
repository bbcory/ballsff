/**
 * Auction drafts (pure). Every team gets the same budget and the same number
 * of roster spots (the draft's rounds). Teams take turns nominating a player;
 * anyone with room can outbid; the high bid when the clock runs out wins.
 * A team always keeps $1 for each spot it still has to fill.
 */

export const DEFAULT_AUCTION_BUDGET = 200;
export const MIN_BID = 1;
/** Time to nominate before the server nominates for you. */
export const NOMINATION_SECONDS = 45;

export function clampBidSeconds(seconds: number) {
  return Math.min(60, Math.max(10, Math.round(seconds) || 20));
}

/** Most a team can bid now: keep $1 for every other empty spot. */
export function maxBid(left: number, openSpots: number): number {
  if (openSpots <= 0) return 0;
  return Math.max(0, left - (openSpots - 1) * MIN_BID);
}

export interface AuctionTeamState {
  teamId: string;
  spent: number;
  left: number;
  open: number;
  maxBid: number;
}

/** Budget left, open spots and max bid for each team from the pick board. */
export function auctionBudgets(
  teamIds: string[],
  picks: { teamId: string; playerId: string | null; price: number | null }[],
  budget: number,
): AuctionTeamState[] {
  return teamIds.map((teamId) => {
    const mine = picks.filter((p) => p.teamId === teamId);
    const spent = mine.reduce((s, p) => s + (p.playerId ? p.price ?? 0 : 0), 0);
    const open = mine.filter((p) => !p.playerId).length;
    const left = budget - spent;
    return { teamId, spent, left, open, maxBid: maxBid(left, open) };
  });
}

/** Next team (in draft order, after `current`) that still has a spot to fill; null when everyone is full. */
export function nextNominator(order: string[], current: string | null, openByTeam: Map<string, number>): string | null {
  if (!order.length) return null;
  const start = current ? order.indexOf(current) : -1;
  for (let step = 1; step <= order.length; step++) {
    const id = order[(start + step + order.length) % order.length]!;
    if ((openByTeam.get(id) ?? 0) > 0) return id;
  }
  return null;
}

/** Why a bid isn't allowed, or null when it is. */
export function bidProblem(o: { amount: number; highBid: number; isHighBidder: boolean; team: AuctionTeamState | undefined }): string | null {
  if (!o.team || o.team.open <= 0) return "Your roster is full.";
  if (o.isHighBidder) return "You already have the high bid.";
  if (!Number.isInteger(o.amount) || o.amount <= o.highBid) return `Bid more than $${o.highBid}.`;
  if (o.amount > o.team.maxBid) return `Your max bid is $${o.team.maxBid} (you need $1 for each empty spot).`;
  return null;
}
