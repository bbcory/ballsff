/**
 * Sorts a league's trades into the order a manager cares about (pure, tested):
 * what needs YOU first, then what you're waiting on, then the rest of the league,
 * then finished deals, with declined/cancelled ones kept apart from completed ones.
 */
export interface DealLike {
  id: string;
  status: string;
  createdAt: string;
  /** When it finished (completed, declined, vetoed). Finished deals sort by this. */
  resolvedAt?: string | null | undefined;
  parties: { teamId: string; isProposer: boolean; acceptedAt: string | null }[];
}

export type DealGroupKey = "answer" | "ruling" | "waiting" | "review" | "league" | "done" | "closed";

export interface DealGroup<T> { key: DealGroupKey; title: string; hint: string; deals: T[] }

const META: Record<DealGroupKey, { title: string; hint: string }> = {
  answer: { title: "Needs your answer", hint: "Offers sent to you. Longest-waiting first." },
  ruling: { title: "Accepted · your call", hint: "Goes through on its own at the time shown unless it's vetoed." },
  waiting: { title: "Waiting on them", hint: "Your offers the other side hasn't answered." },
  review: { title: "Accepted", hint: "Goes through at the time shown unless the commissioner vetoes it." },
  league: { title: "Around the league", hint: "Offers between other teams. What's in them stays private unless they accept." },
  done: { title: "Completed", hint: "Trades that went through, newest first." },
  closed: { title: "Declined & cancelled", hint: "Rejected, cancelled, expired or vetoed." },
};
const ORDER: DealGroupKey[] = ["answer", "ruling", "waiting", "review", "league", "done", "closed"];

export function dealGroupOf(t: DealLike, me: string | null, opts: { isCommish: boolean; leagueVote: boolean }): DealGroupKey {
  const mine = t.parties.find((p) => p.teamId === me);
  if (t.status === "pending") {
    if (mine && !mine.isProposer && !mine.acceptedAt) return "answer";
    return mine ? "waiting" : "league";
  }
  if (t.status === "in_review" || t.status === "executing") return !mine && (opts.isCommish || opts.leagueVote) ? "ruling" : "review";
  return t.status === "executed" ? "done" : "closed";
}

export function groupDeals<T extends DealLike>(trades: T[], me: string | null, opts: { isCommish: boolean; leagueVote: boolean }, keepSettled = 8): DealGroup<T>[] {
  const by = new Map<DealGroupKey, T[]>();
  for (const t of trades) {
    const k = dealGroupOf(t, me, opts);
    (by.get(k) ?? (by.set(k, []), by.get(k)!)).push(t);
  }
  const time = (t: T) => new Date(t.createdAt).getTime() || 0;
  // A trade that just went through goes to the top of Completed, even if it was offered days ago.
  const doneAt = (t: T) => new Date(t.resolvedAt ?? t.createdAt).getTime() || 0;
  return ORDER.flatMap((key) => {
    const list = by.get(key);
    if (!list?.length) return [];
    // What's waiting on you: oldest first (it has waited longest). Everything else: newest first.
    list.sort((a, b) => (key === "answer" || key === "ruling" ? time(a) - time(b) : key === "done" || key === "closed" ? doneAt(b) - doneAt(a) : time(b) - time(a)));
    return [{ key, ...META[key], deals: key === "done" || key === "closed" ? list.slice(0, keepSettled) : list }];
  });
}

/**
 * Offers stay private to the teams in them (Cory, Nov 24, 2026): other managers only see that
 * one was sent, never what's in it, while it's open or after it was declined/cancelled. Once
 * every team accepts (in review, completed, vetoed) the league sees the whole deal: it may have
 * to vote on it, and finished trades are public.
 */
const PRIVATE_STATUSES = new Set(["pending", "rejected", "declined", "cancelled", "canceled", "expired", "countered"]);
export function offerIsPrivate(status: string, partyTeamIds: string[], myTeamIds: string[]): boolean {
  if (!PRIVATE_STATUSES.has(status)) return false;
  return !partyTeamIds.some((id) => myTeamIds.includes(id));
}
