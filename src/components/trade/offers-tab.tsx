import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Check, Repeat2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { PlayerHead } from "@/components/draft/shared";
import { valueGradeTone } from "@/components/trade/value-grade";
import { tradeValueGrade } from "@/lib/trade-scale";
import { useTradeOfferDisplay } from "@/lib/trade-offer-display";
import { ShareButton } from "@/components/chat/share-button";
import { invalidateRosterMove, leagueTradesQuery, leagueTransactionsQuery } from "@/lib/engine-queries";
import { useRosterRefreshOnTrade } from "@/lib/use-roster-refresh-on-trade";
import { respondLeagueTrade, voteLeagueTrade } from "@/lib/engine.functions";
import { logAction } from "@/lib/activity";
import type { TradeHubData } from "@/lib/trade-block-types";
import { groupDeals } from "@/lib/trade-groups";
import { closesLabel, leftLabel } from "@/lib/trade-deadline";
import { clearsLabel } from "@/components/league/claim-sheet";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  in_review: "Accepted",
  executing: "Processing",
  executed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  vetoed: "Vetoed",
  expired: "Expired",
};

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "executed"
      ? "border-success/50 bg-success/15 text-success"
      : status === "pending" || status === "in_review" || status === "executing"
        ? "border-primary/50 bg-primary/15 text-primary"
        : "border-border bg-surface-2 text-muted-foreground";
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${tone}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

interface TradeRow {
  id: string;
  fromTeamId: string;
  toTeamId: string;
  status: string;
  note: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  reviewUntil?: string | null;
  /** An offer between other teams: the server sent no contents. */
  hidden?: boolean;
  parties: { teamId: string; isProposer: boolean; acceptedAt: string | null }[];
  items: { id: string; playerId: string | null; pickId?: string | null; fromTeamId: string; toTeamId: string; name: string; position: string; nflTeam: string; pickValue?: number | null }[];
}

export type CounterDraft = { otherTeam: string; send: string[]; receive: string[]; sendPicks: string[]; receivePicks: string[] };

/** Open offers, completed trades and the transaction log. */
export function OffersTab({ leagueId, hub, onNew, onCounter }: { leagueId: string; hub: TradeHubData; onNew?: () => void; onCounter?: (draft: CounterDraft) => void }) {
  const qc = useQueryClient();
  const trades = useQuery(leagueTradesQuery(leagueId));
  useRosterRefreshOnTrade(leagueId, trades.data?.trades);
  const log = useQuery(leagueTransactionsQuery(leagueId));
  const respond = useServerFn(respondLeagueTrade);
  const vote = useServerFn(voteLeagueTrade);
  const [busy, setBusy] = useState(false);

  const myTeamId = hub.myTeamId;
  const isCommish = hub.isCommish;
  const teamName = (id: string | null) => hub.teams.find((t) => t.id === id)?.name ?? "Team";
  const teamAbbr = (id: string | null) => {
    const t = hub.teams.find((x) => x.id === id);
    if (!t) return "—";
    return /[a-z]/i.test(t.abbr) ? t.abbr : t.name;
  };
  const tradeWindow = trades.data?.window ?? null;
  const byPlayer = useMemo(() => new Map(hub.players.map((p) => [p.playerId, p])), [hub.players]);
  const maxValue = useMemo(() => Math.max(1, ...hub.players.map((p) => p.value)), [hub.players]);

  const all = trades.data?.trades ?? [];
  const needsMe = (t: TradeRow) => t.status === "pending" && t.parties.some((p) => p.teamId === myTeamId && !p.isProposer && !p.acceptedAt);
  // Sorted by what needs you (lib/trade-groups.ts): your answer, your ruling, waiting on them,
  // in review, around the league, completed, then declined & cancelled (folded).
  // Received / Sent / All: whose offers to show. Received = sent to you; Sent = you proposed.
  const [view, setView] = useState<"all" | "received" | "sent">("all");
  const proposer = (t: TradeRow) => t.parties.find((p) => p.isProposer)?.teamId ?? t.fromTeamId;
  const mineTrade = (t: TradeRow) => Boolean(myTeamId) && t.parties.some((p) => p.teamId === myTeamId);
  const received = all.filter((t) => mineTrade(t) && proposer(t) !== myTeamId);
  const sent = all.filter((t) => mineTrade(t) && proposer(t) === myTeamId);
  const shown = view === "received" ? received : view === "sent" ? sent : all;
  const openOf = (list: TradeRow[]) => list.filter((t) => t.status === "pending" || t.status === "in_review" || t.status === "executing").length;
  const groups = groupDeals(shown, myTeamId, { isCommish, leagueVote: tradeWindow?.review === "league_vote" });
  const openGroups = groups.filter((g) => g.key !== "done" && g.key !== "closed");
  const openCount = openGroups.reduce((n, g) => n + g.deals.length, 0);

  async function refresh(executed = false) {
    // The deal list first (it's what you're looking at); rosters and the rest follow without holding it up.
    if (executed) void invalidateRosterMove(qc, leagueId);
    else {
      void qc.invalidateQueries({ queryKey: ["engine", "transactions", leagueId] });
      void qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] });
    }
    await qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] });
  }

  /** Put the server's answer on the deal right away, before the list reloads. */
  function setStatusNow(tradeId: string, status: string | undefined, action: string) {
    const next = status ?? (action === "reject" ? "rejected" : action === "cancel" ? "cancelled" : action === "veto" ? "vetoed" : undefined);
    qc.setQueryData(["engine", "trades", leagueId], (old: { trades: TradeRow[] } | undefined) => {
      if (!old) return old;
      return {
        ...old,
        trades: old.trades.map((t) => {
          if (t.id !== tradeId) return t;
          const parties = action === "accept" ? t.parties.map((p) => (p.teamId === myTeamId && !p.acceptedAt ? { ...p, acceptedAt: new Date().toISOString() } : p)) : t.parties;
          return { ...t, status: next ?? t.status, parties, resolvedAt: next && next !== "pending" && next !== "in_review" ? new Date().toISOString() : t.resolvedAt };
        }),
      };
    });
  }

  async function act(tradeId: string, action: "accept" | "reject" | "cancel" | "approve" | "veto") {
    const trade = all.find((t) => t.id === tradeId);
    if (action === "accept" && trade) {
      const get = trade.items.filter((i) => i.toTeamId === myTeamId).map((i) => i.name);
      const give = trade.items.filter((i) => i.fromTeamId === myTeamId).map((i) => i.name);
      const othersPending = trade.parties.some((p) => p.teamId !== myTeamId && !p.acceptedAt);
      const review = tradeWindow?.review === "commissioner" ? ` It goes through after ${tradeWindow.reviewHours}h unless the commissioner vetoes it.` : tradeWindow?.review === "league_vote" ? ` It then sits in review for ${tradeWindow.reviewHours}h.` : " Rosters update right away.";
      const ok = await askConfirm({
        title: "Accept this trade?",
        description: `You send ${give.join(", ") || "nothing"}. You get ${get.join(", ") || "nothing"}.${othersPending ? " The other teams still need to accept." : review}`,
        confirmLabel: "Accept trade",
      });
      if (!ok) return;
    }
    if ((action === "veto" || action === "reject") && trade) {
      const ok = await askConfirm({
        title: action === "veto" ? "Veto this trade?" : "Reject this offer?",
        description: action === "veto" ? "Every team in the deal is told it was vetoed." : trade.parties.length > 2 ? "The whole offer is off for every team in it, and they are told you turned it down." : "The other team is told you turned it down.",
        confirmLabel: action === "veto" ? "Veto" : "Reject",
        destructive: true,
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      const res = await respond({ data: { leagueId, tradeId, action } });
      setStatusNow(tradeId, (res as { status?: string }).status, action);
      logAction(`Trade ${action}`);
      toast.success(
        res.status === "executed"
          ? "Trade completed — rosters updated"
          : res.status === "in_review"
            ? (res as { waitingOnGames?: boolean }).waitingOnGames
              ? Date.parse((res as { reviewUntil?: string }).reviewUntil ?? "") <= Date.now()
                ? "A player in it played this week and Monday night isn't marked final yet. It goes through on its own as soon as the new week starts."
                : `A player in it already played this week, so it goes through when the new week starts (${clearsLabel((res as { reviewUntil?: string }).reviewUntil)})`
              : `Accepted. It goes through ${clearsLabel((res as { reviewUntil?: string }).reviewUntil)} unless the commissioner vetoes it`
            : res.status === "pending"
              ? "You're in — waiting on the other teams"
              : `Trade ${res.status}`,
      );
      setBusy(false);
      await refresh((res as { status?: string }).status === "executed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  async function castVote(tradeId: string, choice: "veto" | "allow") {
    setBusy(true);
    try {
      const res = await vote({ data: { leagueId, tradeId, vote: choice } });
      logAction("Trade vote");
      toast.success(
        res.status === "vetoed"
          ? "Trade overturned by league vote."
          : `Vote counted — ${res.vetoes} of ${res.needed} vetoes.`,
      );
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That did not work.");
    } finally {
      setBusy(false);
    }
  }

  const openCard = (t: TradeRow) => {
              if (t.hidden) return <HiddenOffer key={t.id} trade={t} teamName={teamName} />;
              const iSent = proposer(t) === myTeamId;
              const iReceived = needsMe(t);
              const inDeal = t.parties.some((p) => p.teamId === myTeamId);
              const commishInDeal = isCommish && inDeal;
              const twoTeam = t.parties.length <= 2;
              const counter = () => {
                const other = t.parties.find((p) => p.teamId !== myTeamId)?.teamId ?? (t.fromTeamId === myTeamId ? t.toTeamId : t.fromTeamId);
                onCounter?.({
                  otherTeam: other,
                  send: t.items.filter((i) => i.fromTeamId === myTeamId && i.playerId).map((i) => i.playerId!),
                  receive: t.items.filter((i) => i.toTeamId === myTeamId && i.playerId).map((i) => i.playerId!),
                  sendPicks: t.items.filter((i) => i.fromTeamId === myTeamId && i.pickId).map((i) => i.pickId!),
                  receivePicks: t.items.filter((i) => i.toTeamId === myTeamId && i.pickId).map((i) => i.pickId!),
                });
              };
              return (
                <TradeCard key={t.id} leagueId={leagueId} trade={t} teamName={teamName} teamAbbr={teamAbbr} myTeamId={myTeamId} highlight={iReceived} byPlayer={byPlayer} maxValue={maxValue}>
                  <div className="flex flex-wrap gap-2">
                    {t.status === "pending" && iReceived && (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => act(t.id, "accept")}>
                          <Check className="mr-1 h-3.5 w-3.5" /> Accept
                        </Button>
                        {onCounter && twoTeam && (
                          <Button size="sm" variant="outline" disabled={busy} onClick={counter}>
                            <Repeat2 className="mr-1 h-3.5 w-3.5" /> Counter
                          </Button>
                        )}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "reject")}>
                          <X className="mr-1 h-3.5 w-3.5" /> Reject
                        </Button>
                      </>
                    )}
                    {t.status === "pending" && inDeal && !iSent && !iReceived && (
                      <span className="self-center text-[11px] text-muted-foreground">You accepted. It goes ahead when every team has.</span>
                    )}
                    {t.status === "pending" && iSent && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "cancel")}>
                        Cancel offer
                      </Button>
                    )}
                    {t.status === "in_review" && tradeWindow?.review === "league_vote" && !inDeal && (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => castVote(t.id, "veto")}>
                          Vote to veto
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => castVote(t.id, "allow")}>
                          Allow
                        </Button>
                      </>
                    )}
                    {/* Accepted trades go through on their own; the commissioner can push one through now or veto it.
                        A commissioner in the deal is refused by the server only when the league has another commissioner. */}
                    {isCommish && (t.status === "in_review" || !commishInDeal) && (
                      <>
                        {t.status === "in_review" && (
                          <Button size="sm" disabled={busy} onClick={() => act(t.id, "approve")}>
                            Process now
                          </Button>
                        )}
                        {t.status === "executing" && (
                          <span className="self-center text-[11px] text-muted-foreground">Finishing up. Rosters update in a few seconds.</span>
                        )}
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "veto")}>
                          Veto
                        </Button>
                      </>
                    )}
                  </div>
                </TradeCard>
              );
  };

  return (
    <div className="space-y-5">
      {tradeWindow && (
        <p className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-[12px] text-muted-foreground">
          {tradeWindow.deadlineWeek
            ? tradeWindow.open
              ? `Trading is open through Week ${tradeWindow.deadlineWeek}${tradeWindow.closesAt && Date.parse(tradeWindow.closesAt) > Date.now() ? ` (closes ${closesLabel(tradeWindow.closesAt)})` : ""}.`
              : tradeWindow.eliminatedOpen
                ? `The trade deadline passed in Week ${tradeWindow.deadlineWeek}. Teams whose season is over (missed the playoffs or knocked out) can still trade with each other.`
                : `The trade deadline passed in Week ${tradeWindow.deadlineWeek}.`
            : "No trade deadline in this league."}
          {(tradeWindow.offerHours ?? 0) > 0 && ` An offer nobody answers closes on its own after ${tradeWindow.offerHours % 24 === 0 ? `${tradeWindow.offerHours / 24} ${tradeWindow.offerHours === 24 ? "day" : "days"}` : `${tradeWindow.offerHours} hours`}.`}
          {tradeWindow.review === "commissioner" && ` Accepted trades go through after ${tradeWindow.reviewHours}h unless the commissioner vetoes them (or pushes them through sooner).`}
          {tradeWindow.review !== "none" && " If a player in one already played that week, it waits until played players clear waivers."}
          {tradeWindow.review === "league_vote" &&
            ` Accepted trades sit in review for ${tradeWindow.reviewHours}h — ${tradeWindow.votesToVeto} vetoes overturn one.`}
        </p>
      )}

      {myTeamId ? (
        <div role="tablist" aria-label="Which trades" className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-surface-2/50 p-1">
          {([["received", "Received", received], ["sent", "Sent", sent], ["all", "All", all]] as const).map(([key, label, list]) => {
            const open = openOf(list as TradeRow[]);
            return (
              <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[12px] font-semibold ${view === key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {label}
                {open > 0 ? <span className={`min-w-4 rounded-full px-1 text-[10px] font-bold tabular-nums ${view === key ? "bg-primary-foreground/20" : "bg-primary/15 text-primary"}`}>{open}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
      {trades.isError ? (
        <div className="panel border-destructive/40 px-4 py-4 text-center">
          <p className="text-sm text-destructive">Couldn't load trades: {(trades.error as Error)?.message || "unknown error"}</p>
          <Button size="sm" variant="outline" className="mt-2" onClick={() => void trades.refetch()}>Try again</Button>
        </div>
      ) : trades.isPending ? (
        <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">Loading trades…</p>
      ) : openCount === 0 ? (
        <div className="panel px-4 py-8 text-center">
          <p className="text-sm text-muted-foreground">{view === "received" ? "No open offers sent to you." : view === "sent" ? "You have no open offers out." : "No open deals."} Build one, or let the Trade Finder suggest a fit.</p>
          {onNew && <Button size="sm" className="mt-3" onClick={onNew}>Build a trade</Button>}
        </div>
      ) : null}

      {groups.map((g) => {
        const urgent = g.key === "answer" || g.key === "ruling";
        const head = (
          <>
            <span className={urgent ? "text-primary" : undefined}>{g.title} · {g.deals.length}</span>
            <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground/80">{g.hint}</span>
          </>
        );
        const cards = (
          <div className="space-y-3">
            {g.deals.map((t) => (t.hidden
              ? <HiddenOffer key={t.id} trade={t} teamName={teamName} />
              : g.key === "done" || g.key === "closed"
              ? <TradeCard key={t.id} leagueId={leagueId} trade={t} teamName={teamName} teamAbbr={teamAbbr} myTeamId={myTeamId} byPlayer={byPlayer} maxValue={maxValue} />
              : openCard(t)))}
          </div>
        );
        // Declined and cancelled offers stay out of the way until asked for.
        if (g.key === "closed") {
          return (
            <details key={g.key} className="group">
              <summary className="mb-2 flex min-h-10 cursor-pointer list-none items-center text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                <span className="mr-1.5 transition-transform group-open:rotate-90">›</span>{head}
              </summary>
              {cards}
            </details>
          );
        }
        return (
          <section key={g.key}>
            <h2 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{head}</h2>
            {cards}
          </section>
        );
      })}

      <section>
        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Transaction log
        </h2>
        {(log.data?.rows ?? []).length === 0 ? (
          <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No adds, drops or trades yet this season.</p>
        ) : (
          <ul className="panel divide-y divide-border">
            {(log.data?.rows ?? []).map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0 flex-1 text-sm">{r.summary}</span>
                <span className="num shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                  {new Date(r.createdAt).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Someone else's offer: who sent it to whom and when, never what's in it. */
function HiddenOffer({ trade, teamName }: { trade: TradeRow; teamName: (id: string | null) => string }) {
  const others = trade.parties.filter((p) => p.teamId !== trade.fromTeamId).map((p) => teamName(p.teamId));
  const to = others.length ? others.join(", ") : teamName(trade.toTeamId);
  return (
    <div className="panel flex items-center gap-3 px-3 py-2.5">
      <ArrowLeftRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      <p className="min-w-0 flex-1 text-[13px]">
        <span className="font-semibold">{teamName(trade.fromTeamId)}</span>
        <span className="text-muted-foreground"> sent </span>
        <span className="font-semibold">{to}</span>
        <span className="text-muted-foreground"> an offer</span>
      </p>
      <span className="flex shrink-0 items-center gap-1.5">
        <StatusPill status={trade.status} />
        <span className="text-[11px] text-muted-foreground">{new Date(trade.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}</span>
      </span>
    </div>
  );
}

/** "Tue, Nov 24 at 9:42 PM (3h ago)". */
function sentAt(iso: string) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60_000));
  const ago = mins < 1 ? "just now" : mins < 60 ? `${mins}m ago` : mins < 48 * 60 ? `${Math.round(mins / 60)}h ago` : `${Math.round(mins / 1440)}d ago`;
  return `${d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} (${ago})`;
}

function TradeCard({
  trade,
  teamName,
  teamAbbr,
  children,
  highlight = false,
  byPlayer,
  maxValue,
  leagueId,
  myTeamId,
}: {
  leagueId?: string | undefined;
  /** The viewer's team, so the card can lead with "You get / You send". */
  myTeamId?: string | null | undefined;
  trade: TradeRow;
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  children?: ReactNode;
  highlight?: boolean;
  byPlayer: Map<string, TradeHubData["players"][number]>;
  maxValue: number;
}) {
  const teamIds = trade.parties.length ? trade.parties.map((p) => p.teamId) : [trade.fromTeamId, trade.toTeamId];
  const multi = teamIds.length > 2;
  const inDeal = Boolean(myTeamId) && teamIds.includes(myTeamId!);
  // Your own team first, then the rest in the deal's order.
  const order = inDeal ? [myTeamId!, ...teamIds.filter((t) => t !== myTeamId)] : teamIds;
  // Each side's haul as one league-relative Value Grade (current values; settled trades show today's values).
  // Players at today's board value; picks at their pick value (same units), so picks count too.
  const itemValue = (i: TradeRow["items"][number]) => (i.playerId ? byPlayer.get(i.playerId)?.value ?? 0 : i.pickValue ?? 0);
  const sideValue = (teamId: string) => trade.items.filter((i) => i.toTeamId === teamId).reduce((t, i) => t + itemValue(i), 0);
  const values = teamIds.map(sideValue);
  const best = Math.max(...values);
  // Site admin can hide the grades (Admin → App features → Trade offers) so the calculator stays the place to judge a deal.
  const display = useTradeOfferDisplay();
  const hasValues = values.some((v) => v > 0);
  const showValues = hasValues && display.sideGrades;
  const shareValues = hasValues && display.shareGrades;
  return (
    <article className={`panel p-4 ${highlight ? "ring-2 ring-primary" : ""}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={multi ? "min-w-0 break-words font-bold leading-tight" : "truncate font-bold"}>{teamIds.map(teamAbbr).join(" ↔ ")}</span>
          {multi && <span className="rounded-full bg-dynasty/15 px-2 py-0.5 text-[10px] font-bold uppercase text-dynasty">{teamIds.length}-team</span>}
          <StatusPill status={trade.status} />
        </div>
        <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
          <ShareButton
            size="sm"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border text-muted-foreground"
            share={() => {
              const statusTag: Record<string, string> = { pending: "Pending", in_review: "Accepted", executing: "Processing", accepted: "Done", completed: "Done", rejected: "Declined", cancelled: "Cancelled", vetoed: "Vetoed", expired: "Expired" };
              return {
                kind: "trade",
                path: "/trades",
                leagueId: leagueId ?? null,
                title: teamIds.map(teamName).join(" ↔ "),
                badge: statusTag[trade.status] ?? null,
                // The trade's note stays private: only who gets what is shared.
                columns: teamIds.map((teamId) => {
                  const v = sideValue(teamId);
                  return {
                    title: `${teamName(teamId)} gets${shareValues && v > 0 ? ` · ${tradeValueGrade(v, maxValue)}` : ""}`,
                    rows: trade.items
                      .filter((i) => i.toTeamId === teamId)
                      .map((i) => {
                        const v = itemValue(i);
                        return {
                          label: i.name,
                          sub: [i.position, i.nflTeam].filter(Boolean).join(" · ") || null,
                          value: shareValues && v > 0 ? String(tradeValueGrade(v, maxValue)) : "",
                        };
                      }),
                  };
                }),
              };
            }}
          />
          {trade.status === "pending" && trade.reviewUntil && Date.parse(trade.reviewUntil) > Date.now()
            ? `Expires in ${leftLabel(Date.parse(trade.reviewUntil) - Date.now())}`
            : trade.status === "executing"
            ? "Processing now"
            : trade.status === "in_review" && trade.reviewUntil
            ? Date.parse(trade.reviewUntil) <= Date.now()
              ? "Going through shortly"
              : `Goes through ${new Date(trade.reviewUntil).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`
            : null}
        </span>
      </div>
      <p className="-mt-1.5 mb-2 text-[11px] text-muted-foreground">
        Sent by <span className="font-semibold text-foreground">{teamName(trade.parties.find((p) => p.isProposer)?.teamId ?? trade.fromTeamId)}</span> · {sentAt(trade.createdAt)}
        {trade.resolvedAt && !["pending", "in_review", "executing"].includes(trade.status) ? ` · ${trade.status === "executed" ? "completed" : "closed"} ${sentAt(trade.resolvedAt)}` : ""}
      </p>
      {highlight && <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-primary">Waiting on your answer</p>}
      {multi && trade.status === "pending" && (() => {
        const waiting = trade.parties.filter((p) => !p.acceptedAt).map((p) => (p.teamId === myTeamId ? "you" : teamName(p.teamId)));
        return <p className="mb-2 text-[12px] text-muted-foreground">{waiting.length ? <>Every team has to accept. Waiting on <span className="font-semibold text-foreground">{waiting.join(", ")}</span>.</> : "Every team has accepted."}</p>;
      })()}
      {/* One block per team, your own first, each with what it gets and what it sends. Names wrap, never cut off. */}
      <div className="space-y-2">
        {order.map((teamId) => {
          const mine = teamId === myTeamId;
          const party = trade.parties.find((p) => p.teamId === teamId);
          // In a two-team deal the other side is the mirror of yours: its name, grade and answer are enough.
          const headerOnly = !multi && inDeal && !mine;
          const gets = trade.items.filter((i) => i.toTeamId === teamId), sends = trade.items.filter((i) => i.fromTeamId === teamId);
          const list = (items: TradeRow["items"], dir: "from" | "to") => items.length === 0 ? <p className="text-[13px] text-muted-foreground">Nothing</p> : (
            <ul className="space-y-1.5">
              {items.map((i) => {
                const hp = i.playerId ? byPlayer.get(i.playerId) : undefined;
                const other = dir === "from" ? i.fromTeamId : i.toTeamId;
                const sub = [i.position, i.playerId ? i.nflTeam : null, multi ? `${dir} ${other === myTeamId ? "you" : teamAbbr(other)}` : null].filter(Boolean).join(" · ");
                return (
                  <li key={i.id} className="flex min-w-0 items-start gap-1.5">
                    {i.playerId ? <PlayerHead name={i.name} headshot={hp?.headshot ?? null} position={i.position} nflTeam={i.nflTeam} size={22} round /> : null}
                    <span className="min-w-0">
                      <span className="block break-words text-[13px] font-semibold leading-tight">{i.name}</span>
                      {sub && <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">{sub}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          );
          return (
            <div key={teamId} className={`rounded-lg border p-2.5 ${mine ? "border-primary/60 bg-primary/5" : "border-border bg-surface-2"}`}>
              <div className={`flex items-start justify-between gap-2 ${headerOnly ? "" : "mb-2"}`}>
                <p className="min-w-0 break-words text-[13px] font-bold leading-tight">{mine ? <><span className="text-primary">You</span> <span className="font-normal text-muted-foreground">· {teamName(teamId)}</span></> : teamName(teamId)}</p>
                <span className="flex shrink-0 items-center gap-1.5">
                  {showValues && (() => {
                    const v = sideValue(teamId);
                    const g = tradeValueGrade(v, maxValue);
                    return v > 0 ? (
                      <span className={`num rounded border px-1 text-[10px] font-black ${valueGradeTone(g)}`} title="Combined Value Grade of what this side gets">
                        {g}{v === best && values.filter((x) => x === best).length === 1 ? " ▲" : ""}
                      </span>
                    ) : null;
                  })()}
                  {trade.status === "pending" && party && (
                    <span className={`text-[10px] font-bold uppercase ${party.acceptedAt ? "text-success" : "text-warning"}`}>
                      {party.acceptedAt ? (party.isProposer ? "Proposed" : "Accepted") : "Deciding"}
                    </span>
                  )}
                </span>
              </div>
              {!headerOnly && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-success">{mine ? "You get" : "Gets"}</p>
                    {list(gets, "from")}
                  </div>
                  <div className="min-w-0 border-l border-border pl-3">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-destructive">{mine ? "You send" : "Sends"}</p>
                    {list(sends, "to")}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {trade.note && <p className="mt-3 text-sm text-muted-foreground">{trade.note}</p>}
      {children && <div className="mt-3 flex justify-end">{children}</div>}
    </article>
  );
}
