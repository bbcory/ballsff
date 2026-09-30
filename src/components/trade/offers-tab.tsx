import type { ReactNode } from "react";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { TradeNewsArchive } from "@/components/league/trade-news-archive";
import { leagueTradesQuery, leagueTransactionsQuery } from "@/lib/engine-queries";
import { respondLeagueTrade, voteLeagueTrade } from "@/lib/engine.functions";
import { logAction } from "@/lib/activity";
import type { TradeHubData } from "@/lib/trade-block-types";

const STATUS_LABEL: Record<string, string> = {
  pending: "Pending",
  in_review: "In review",
  executed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
  vetoed: "Vetoed",
};

function StatusPill({ status }: { status: string }) {
  const tone =
    status === "executed"
      ? "border-success/50 bg-success/15 text-success"
      : status === "pending" || status === "in_review"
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
  note: string;
  createdAt: string;
  reviewUntil?: string | null;
  items: { id: string; playerId: string | null; toTeamId: string; name: string; position: string; nflTeam: string }[];
}

/** Open offers, completed trades and the transaction log. */
export function OffersTab({ leagueId, hub }: { leagueId: string; hub: TradeHubData }) {
  const qc = useQueryClient();
  const trades = useQuery(leagueTradesQuery(leagueId));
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

  const all = trades.data?.trades ?? [];
  const live = all.filter((t) => t.status === "pending" || t.status === "in_review");
  const done = all.filter((t) => t.status !== "pending" && t.status !== "in_review");

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] }),
      qc.invalidateQueries({ queryKey: ["engine", "rosters", leagueId] }),
      qc.invalidateQueries({ queryKey: ["engine", "transactions", leagueId] }),
      qc.invalidateQueries({ queryKey: ["engine", "trade-hub", leagueId] }),
    ]);
  }

  async function act(tradeId: string, action: "accept" | "reject" | "cancel" | "approve" | "veto") {
    setBusy(true);
    try {
      const res = await respond({ data: { leagueId, tradeId, action } });
      logAction(`Trade ${action}`);
      toast.success(
        res.status === "executed"
          ? "Trade completed — rosters updated"
          : res.status === "in_review"
            ? "Accepted — waiting on commissioner review"
            : `Trade ${res.status}`,
      );
      await refresh();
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

  return (
    <div className="space-y-5">
      {tradeWindow && (
        <p className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-[12px] text-muted-foreground">
          {tradeWindow.deadlineWeek
            ? tradeWindow.open
              ? `Trading is open through Week ${tradeWindow.deadlineWeek}.`
              : `The trade deadline passed in Week ${tradeWindow.deadlineWeek}.`
            : "No trade deadline in this league."}
          {tradeWindow.review === "commissioner" && " Accepted trades wait for commissioner approval."}
          {tradeWindow.review === "league_vote" &&
            ` Accepted trades sit in review for ${tradeWindow.reviewHours}h — ${tradeWindow.votesToVeto} vetoes overturn one.`}
        </p>
      )}

      <section>
        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Open offers · {live.length}
        </h2>
        {live.length === 0 ? (
          <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No open offers. Send one from the block or a team&apos;s roster and it shows up here.</p>
        ) : (
          <div className="space-y-3">
            {live.map((t) => {
              const iSent = t.fromTeamId === myTeamId;
              const iReceived = t.toTeamId === myTeamId;
              return (
                <TradeCard key={t.id} trade={t} teamName={teamName} teamAbbr={teamAbbr}>
                  <div className="flex flex-wrap gap-2">
                    {t.status === "pending" && iReceived && (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => act(t.id, "accept")}>
                          <Check className="mr-1 h-3.5 w-3.5" /> Accept
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "reject")}>
                          <X className="mr-1 h-3.5 w-3.5" /> Reject
                        </Button>
                      </>
                    )}
                    {t.status === "pending" && iSent && (
                      <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "cancel")}>
                        Cancel offer
                      </Button>
                    )}
                    {t.status === "in_review" && tradeWindow?.review === "league_vote" && !iSent && !iReceived && (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => castVote(t.id, "veto")}>
                          Vote to veto
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => castVote(t.id, "allow")}>
                          Allow
                        </Button>
                      </>
                    )}
                    {isCommish && (
                      <>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "approve")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="outline" disabled={busy} onClick={() => act(t.id, "veto")}>
                          Veto
                        </Button>
                      </>
                    )}
                  </div>
                </TradeCard>
              );
            })}
          </div>
        )}
      </section>

      <TradeNewsArchive mode="all" limit={6} />

      <section>
        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          Trade history · {done.length}
        </h2>
        {done.length === 0 ? (
          <p className="panel px-4 py-8 text-center text-sm text-muted-foreground">No completed trades yet. Finished deals land here with their grades.</p>
        ) : (
          <div className="space-y-3">
            {done.map((t) => (
              <TradeCard key={t.id} trade={t} teamName={teamName} teamAbbr={teamAbbr} />
            ))}
          </div>
        )}
      </section>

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

function TradeCard({
  trade,
  teamName,
  teamAbbr,
  children,
}: {
  trade: TradeRow;
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  children?: ReactNode;
}) {
  return (
    <article className="panel p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold">
            {teamAbbr(trade.fromTeamId)} ↔ {teamAbbr(trade.toTeamId)}
          </span>
          <StatusPill status={trade.status} />
        </div>
        <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
          {trade.status === "in_review" && trade.reviewUntil
            ? `Review ends ${new Date(trade.reviewUntil).toLocaleString([], { month: "short", day: "numeric", hour: "numeric" })}`
            : new Date(trade.createdAt).toLocaleDateString()}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {[trade.fromTeamId, trade.toTeamId].map((teamId) => {
          const received = trade.items.filter((i) => i.toTeamId === teamId);
          return (
            <div key={teamId} className="rounded-lg border border-border bg-surface-2 p-3">
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary">
                {teamName(teamId)} gets
              </p>
              {received.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing</p>
              ) : (
                <ul className="space-y-0.5 text-sm">
                  {received.map((i) => (
                    <li key={i.id}>
                      {i.name}{" "}
                      <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
                        {i.position} · {i.nflTeam}
                      </span>
                    </li>
                  ))}
                </ul>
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
