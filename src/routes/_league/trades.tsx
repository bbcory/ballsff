import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import {
  leagueBundleQuery,
  leagueRostersQuery,
  leagueTradesQuery,
  leagueTransactionsQuery,
} from "@/lib/engine-queries";
import { proposeLeagueTrade, respondLeagueTrade, voteLeagueTrade } from "@/lib/engine.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { TradeNewsArchive } from "@/components/league/trade-news-archive";
import { logAction } from "@/lib/activity";
import { dynastyOverviewQuery } from "@/lib/dynasty-queries";
import { pickLabel } from "@/lib/dynasty";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_league/trades")({
  head: () => ({
    meta: [
      { title: "Trade Center — BB Sports" },
      {
        name: "description",
        content:
          "Offer players to any team in your league, accept or reject offers, and let the commissioner approve or veto.",
      },
      { property: "og:title", content: "Trade Center — BB Sports" },
      { property: "og:description", content: "Propose, review and approve league trades." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TradesPage,
});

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

function TradesPage() {
  const { activeLeagueId: leagueId } = useActiveLeague();
  const qc = useQueryClient();
  const bundle = useQuery(leagueBundleQuery(leagueId));
  const rosters = useQuery(leagueRostersQuery(leagueId));
  const trades = useQuery(leagueTradesQuery(leagueId));
  const log = useQuery(leagueTransactionsQuery(leagueId));
  const dynasty = useQuery(dynastyOverviewQuery(leagueId));

  const propose = useServerFn(proposeLeagueTrade);
  const respond = useServerFn(respondLeagueTrade);
  const vote = useServerFn(voteLeagueTrade);

  const teams = useMemo(() => bundle.data?.teams ?? [], [bundle.data]);
  const rows = useMemo(() => rosters.data?.rows ?? [], [rosters.data]);
  const myTeamId = bundle.data?.myTeamId ?? null;
  const role = bundle.data?.role ?? "member";
  const isCommish = role === "commissioner" || role === "co_commissioner";

  const [open, setOpen] = useState(false);
  const [otherTeam, setOtherTeam] = useState<string>("");
  const [send, setSend] = useState<string[]>([]);
  const [receive, setReceive] = useState<string[]>([]);
  const [sendPicks, setSendPicks] = useState<string[]>([]);
  const [receivePicks, setReceivePicks] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!otherTeam && teams.length > 0) {
      const first = teams.find((t) => t.id !== myTeamId);
      if (first) setOtherTeam(first.id);
    }
  }, [teams, myTeamId, otherTeam]);

  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Team";
  const teamAbbr = (id: string | null) => teams.find((t) => t.id === id)?.abbr ?? "—";
  const picksOf = (id: string | null) =>
    (dynasty.data?.enabled ? dynasty.data.picks : []).filter((p) => p.currentTeamId === id && !p.used);
  const rosterOf = (id: string | null) =>
    rows.filter((r) => r.teamId === id).sort((a, b) => a.rank - b.rank);

  async function refresh() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["engine", "trades", leagueId] }),
      qc.invalidateQueries({ queryKey: ["engine", "rosters", leagueId] }),
      qc.invalidateQueries({ queryKey: ["engine", "transactions", leagueId] }),
    ]);
  }

  async function submit() {
    if (!leagueId || !myTeamId) return;
    setBusy(true);
    try {
      await propose({
        data: {
          leagueId,
          fromTeamId: myTeamId,
          toTeamId: otherTeam,
          sendPlayerIds: send,
          receivePlayerIds: receive,
          sendPickIds: sendPicks,
          receivePickIds: receivePicks,
          note,
        },
      });
      logAction("Trade proposed");
      toast.success("Offer sent");
      setSend([]);
      setReceive([]);
      setSendPicks([]);
      setReceivePicks([]);
      setNote("");
      setOpen(false);
      await refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send that offer.");
    } finally {
      setBusy(false);
    }
  }

  async function act(tradeId: string, action: "accept" | "reject" | "cancel" | "approve" | "veto") {
    if (!leagueId) return;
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

  const tradeWindow = trades.data?.window ?? null;

  async function castVote(tradeId: string, choice: "veto" | "allow") {
    if (!leagueId) return;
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

  const all = trades.data?.trades ?? [];
  const live = all.filter((t) => t.status === "pending" || t.status === "in_review");
  const done = all.filter((t) => t.status !== "pending" && t.status !== "in_review");

  if (!leagueId) {
    return (
      <>
        <PageHeader eyebrow="Trade center" title="Trades" />
        <p className="panel px-6 py-12 text-center text-sm text-muted-foreground">Pick a league first.</p>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Trade center"
        title="Trades"
        description="Offer players to another team. Once both sides agree, rosters move automatically."
        action={<div className="flex gap-2"><Button size="sm" variant="outline" asChild><Link to="/trade-calc">Calculator</Link></Button>{myTeamId ? <Button size="sm" onClick={() => setOpen((v) => !v)}><Plus className="mr-1.5 h-3.5 w-3.5" /> {open ? "Close" : "Offer"}</Button> : null}</div>}
      />

      {tradeWindow && (
        <p className="mb-4 rounded-xl border border-border bg-surface-2 px-4 py-3 text-xs text-muted-foreground">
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

      {open && myTeamId && (
        <section className="panel mb-6 p-5">
          <div className="mb-4 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Trade with
            </label>
            <Select
              value={otherTeam}
              onValueChange={(v) => {
                setOtherTeam(v);
                setReceive([]);
                setReceivePicks([]);
              }}
            >
              <SelectTrigger className="h-11 bg-surface-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {teams
                  .filter((t) => t.id !== myTeamId)
                  .map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {[
              { title: "You send", teamId: myTeamId, ids: send, setIds: setSend, pickIds: sendPicks, setPickIds: setSendPicks },
              {
                title: `${teamName(otherTeam)} sends`,
                teamId: otherTeam,
                ids: receive,
                setIds: setReceive,
                pickIds: receivePicks,
                setPickIds: setReceivePicks,
              },
            ].map((side) => (
              <div key={side.title} className="rounded-xl border border-border bg-surface-2 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {side.title}
                </p>
                <div className="max-h-64 space-y-1 overflow-y-auto pr-1">
                  {rosterOf(side.teamId).length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted-foreground">No players yet.</p>
                  ) : (
                    rosterOf(side.teamId).map((p) => (
                      <label
                        key={p.playerId}
                        className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 transition-colors hover:bg-card"
                      >
                        <Checkbox
                          checked={side.ids.includes(p.playerId)}
                          onCheckedChange={() =>
                            side.setIds(
                              side.ids.includes(p.playerId)
                                ? side.ids.filter((id) => id !== p.playerId)
                                : [...side.ids, p.playerId],
                            )
                          }
                        />
                        <span className="min-w-0 flex-1 truncate text-sm">{p.name}</span>
                        <span className="num shrink-0 text-[11px] uppercase tracking-widest text-muted-foreground">
                          {p.position} · {p.nflTeam}
                        </span>
                      </label>
                    ))
                  )}
                </div>
                {picksOf(side.teamId).length > 0 && (
                  <div className="mt-3 border-t border-border pt-3">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Draft picks
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {picksOf(side.teamId).map((p) => {
                        const on = side.pickIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              side.setPickIds(
                                on ? side.pickIds.filter((id) => id !== p.id) : [...side.pickIds, p.id],
                              )
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              on ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-card text-muted-foreground"
                            }`}
                          >
                            {pickLabel(p)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Note (optional)"
            className="mt-4 h-11 bg-surface-2"
          />
          <Button
            className="mt-4 w-full sm:w-auto"
            disabled={
              busy ||
              !otherTeam ||
              (send.length === 0 && receive.length === 0 && sendPicks.length === 0 && receivePicks.length === 0)
            }
            onClick={submit}
          >
            Send offer
          </Button>
        </section>
      )}

      <section className="mb-6">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Open offers · {live.length}
        </h2>
        {live.length === 0 ? (
          <p className="panel px-5 py-10 text-center text-sm text-muted-foreground">No open offers.</p>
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

      <div className="mb-6">
        <TradeNewsArchive mode="all" limit={6} />
      </div>

      <section className="mb-6">
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Trade history · {done.length}
        </h2>
        {done.length === 0 ? (
          <p className="panel px-5 py-10 text-center text-sm text-muted-foreground">No completed trades yet.</p>
        ) : (
          <div className="space-y-3">
            {done.map((t) => (
              <TradeCard key={t.id} trade={t} teamName={teamName} teamAbbr={teamAbbr} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-widest text-muted-foreground">
          Transaction log
        </h2>
        {(log.data?.rows ?? []).length === 0 ? (
          <p className="panel px-5 py-10 text-center text-sm text-muted-foreground">Nothing has moved yet.</p>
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
    </>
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

function TradeCard({
  trade,
  teamName,
  teamAbbr,
  children,
}: {
  trade: TradeRow;
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  children?: React.ReactNode;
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
