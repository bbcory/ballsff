import { stillOnWaivers } from "@/lib/waiver-rules";
import { useState } from "react";
import { storedActiveLeagueId } from "@/lib/my-team-cache";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, ChevronUp } from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useActiveLeague } from "@/lib/active-league";
import { invalidateRosterMove, leagueWaiversQuery } from "@/lib/engine-queries";
import { ClaimSheet, clearsLabel, type ClaimTarget } from "@/components/league/claim-sheet";
import { cancelWaiverClaim, processWaiversNow, reorderWaiverClaims } from "@/lib/engine.functions";
import { useOpenPlayer } from "@/lib/player-sheet";
import { knockoutBoardQuery } from "@/lib/knockout-queries";
import { LootDrop } from "@/components/league/knockout-panels";

export const Route = createFileRoute("/_league/waivers")({
  // Ask for the claims list as soon as the tab is touched, not after the screen has mounted.
  loader: ({ context }) => {
    // A preload only warms data; it must never be able to break the screen (Dec 14, 2026).
    try {
      if (typeof window === "undefined") return;
      const leagueId = storedActiveLeagueId();
      if (leagueId) void context.queryClient.prefetchQuery(leagueWaiversQuery(leagueId));
    } catch {
      /* the screen loads its own data as usual */
    }
  },
  head: () => ({
    meta: [
      { title: "Waivers — BB Sports" },
      { name: "description", content: "See who is on waivers in your league, track pending claims and their results." },
      { property: "og:title", content: "Waivers — BB Sports" },
      { property: "og:description", content: "Players on waivers and pending claims for your fantasy league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WaiversPage,
});

function KnockoutLoot() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const q = useQuery({ ...knockoutBoardQuery(activeLeagueId), enabled: Boolean(activeLeagueId && activeLeague?.isKnockout) });
  if (!activeLeague?.isKnockout || !q.data?.enabled) return null;
  return <LootDrop board={q.data} />;
}

function WaiversPage() {
  const { activeLeagueId, isCommish } = useActiveLeague();
  const qc = useQueryClient();
  const openPlayer = useOpenPlayer();
  const waivers = useQuery(leagueWaiversQuery(activeLeagueId));
  const [claimTarget, setClaimTarget] = useState<ClaimTarget | null>(null);

  const refresh = () => invalidateRosterMove(qc, activeLeagueId);

  const cancel = useMutation({
    mutationFn: (claimId: string) => cancelWaiverClaim({ data: { claimId } }),
    onSuccess: () => {
      toast.success("Claim cancelled.");
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const process = useMutation({
    mutationFn: () => processWaiversNow({ data: { leagueId: activeLeagueId! } }),
    onSuccess: (r) => {
      toast.success(`${r.awarded} claim${r.awarded === 1 ? "" : "s"} awarded.`);
      refresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // (A time that has passed is no waiver: a saved copy of this screen can be from before the clear.)
  const onWaivers = (waivers.data?.onWaivers ?? []).filter((w) => stillOnWaivers(w.clearsAt, Date.now()));
  const claims = waivers.data?.claims ?? [];
  const pending = claims.filter((c) => c.status === "pending");
  const settled = claims.filter((c) => c.status !== "pending");

  const reorder = useMutation({
    mutationFn: (claimIds: string[]) => reorderWaiverClaims({ data: { leagueId: activeLeagueId!, claimIds } }),
    onSuccess: refresh,
    onError: (e: Error) => toast.error(e.message),
  });
  const move = (index: number, by: -1 | 1) => {
    const ids = pending.map((c) => c.id);
    const target = index + by;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
    reorder.mutate(ids);
  };

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Transactions"
        title="Waivers"
        description="Dropped players sit on waivers before anyone can add them. Claims are settled by priority or budget when the waiver period ends."
        action={
          isCommish ? (
            <Button size="sm" variant="outline" disabled={process.isPending} onClick={() => process.mutate()}>
              Process waivers
            </Button>
          ) : null
        }
      />
      <KnockoutLoot />

      <section className="panel p-3">
        <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">On waivers</h2>
        {onWaivers.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nobody is on waivers right now.</p>
        ) : (
          <ul className="divide-y divide-border">
            {onWaivers.map((w) => (
              <li key={w.playerId} className="flex items-center justify-between gap-2 py-2">
                <button type="button" onClick={() => openPlayer(w.playerId)} className="min-w-0 text-left">
                  <p className="truncate text-sm font-semibold">{w.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {w.position} · {w.nflTeam}
                  </p>
                </button>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">Clears {clearsLabel(w.clearsAt)}</span>
                  {waivers.data?.myTeam && waivers.data.type !== "none" && (
                    pending.some((c) => c.playerId === w.playerId)
                      ? <span className="text-[10px] font-bold uppercase text-primary">Claimed</span>
                      : <Button size="sm" className="h-8" onClick={() => setClaimTarget({ id: w.playerId, name: w.name, position: w.position, team: w.nflTeam, waiverUntil: w.clearsAt })}>Claim</Button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pending claims</h2>
          {waivers.data && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold">
              {waivers.data.type === "faab"
                ? `$${waivers.data.myTeam?.faab ?? 0} FAAB left`
                : waivers.data.type === "none"
                  ? "Free agency"
                  : `Priority ${waivers.data.myTeam?.priority ?? "—"}`}
            </span>
          )}
        </div>
        {pending.length === 0 ? (
          <p className="text-sm text-muted-foreground">No claims in yet. Tap Claim on a player above, or find one in <Link to="/players" className="font-semibold text-primary">Players</Link> (waiver players show a W tag).</p>
        ) : (
          <>
            {pending.length > 1 && (
              <p className="mb-1 text-[11px] text-muted-foreground">
                Ranked in the order you want them. Your top claim is settled first, so a lower one never uses your budget or your drop before it.
              </p>
            )}
            <ul className="divide-y divide-border">
              {pending.map((c, i) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {pending.length > 1 && (
                      <span className="w-5 shrink-0 text-center text-sm font-bold tabular-nums text-muted-foreground">{i + 1}</span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{c.playerName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        <span className="font-bold uppercase text-primary">Pending</span> · {c.teamName}
                        {c.bid > 0 ? ` · $${c.bid}` : ""}
                        {c.movesNote ? ` · ${c.movesNote}` : c.dropPlayerName ? ` · drops ${c.dropPlayerName}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {pending.length > 1 && (
                      <>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Move ${c.playerName} up`}
                          disabled={i === 0 || reorder.isPending}
                          onClick={() => move(i, -1)}
                        >
                          <ChevronUp />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Move ${c.playerName} down`}
                          disabled={i === pending.length - 1 || reorder.isPending}
                          onClick={() => move(i, 1)}
                        >
                          <ChevronDown />
                        </Button>
                      </>
                    )}
                    <Button size="sm" variant="outline" disabled={cancel.isPending} onClick={() => cancel.mutate(c.id)}>
                      Cancel
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {settled.length > 0 && (
        <section className="panel p-3">
          <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Results</h2>
          <ul className="divide-y divide-border">
            {settled.map((c) => (
              <li key={c.id} className="py-2 text-sm">
                <span className="font-semibold">{c.teamName}</span>{" "}
                <span className={c.status === "won" ? "text-success" : "text-muted-foreground"}>
                  {c.status === "won" ? "won" : c.status === "lost" ? "missed out on" : "failed on"}
                </span>{" "}
                {c.playerName}
                {c.note ? <span className="block text-[11px] text-muted-foreground">{c.note}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      )}
      <ClaimSheet leagueId={activeLeagueId} player={claimTarget} onOpenChange={(o) => { if (!o) setClaimTarget(null); }} />
    </div>
  );
}
