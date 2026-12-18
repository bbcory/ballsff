/**
 * Admin → Waiver claims (Dec 18, 2026, Cory): every pending claim in every league with bids, plus the last
 * four days of results. Opens as a sheet from the admin overview (a new route would need the generated
 * route list, which only Lovable writes).
 */
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";

import { useAuth } from "@/lib/auth";
import { getAdminClaims } from "@/lib/admin-claims.functions";
import type { AdminClaim } from "@/lib/admin-claims";
import { timeAgo } from "@/components/admin/admin-shell";
import { LoadingLine } from "@/components/loading";

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—";

function untilLabel(iso: string | null) {
  if (!iso) return "Processes on the next run";
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return "Processing now";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.round((ms % 3_600_000) / 60_000);
  return `Clears ${when(iso)} · in ${h ? `${h}h ` : ""}${m}m`;
}

export function ClaimsPanel() {
  const { ready, isSiteAdmin } = useAuth();
  const fetchClaims = useServerFn(getAdminClaims);
  const q = useQuery({
    queryKey: ["admin", "claims"],
    queryFn: () => fetchClaims(),
    enabled: ready && isSiteAdmin,
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
  const [tab, setTab] = useState<"pending" | "recent">("pending");

  // Pending: by league, then by player (soonest to clear first), highest bid first in each player's group.
  const pendingByLeague = useMemo(() => {
    const out = new Map<string, { name: string; players: Map<string, AdminClaim[]> }>();
    const list = [...(q.data?.pending ?? [])].sort(
      (a, b) => (a.clearsAt ? Date.parse(a.clearsAt) : Infinity) - (b.clearsAt ? Date.parse(b.clearsAt) : Infinity) || (b.bid ?? -1) - (a.bid ?? -1),
    );
    for (const c of list) {
      const l = out.get(c.leagueId) ?? { name: c.leagueName, players: new Map() };
      const arr = l.players.get(c.playerId) ?? [];
      arr.push(c);
      l.players.set(c.playerId, arr);
      out.set(c.leagueId, l);
    }
    return [...out.entries()];
  }, [q.data]);

  const pendingCount = q.data?.pending.length ?? 0;
  const recent = q.data?.recent ?? [];

  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-2/50 p-1">
        {(["pending", "recent"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className={`min-h-9 rounded-md text-xs font-semibold ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {t === "pending" ? `Waiting (${pendingCount})` : `Last 4 days (${recent.length})`}
          </button>
        ))}
      </div>

      {q.isPending ? (
        <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Loading claims…</LoadingLine>
      ) : q.isError ? (
        <div className="panel p-4 text-center text-sm">
          <p className="text-muted-foreground">{q.error instanceof Error ? q.error.message : "Claims didn't load."}</p>
          <button type="button" onClick={() => void q.refetch()} className="mt-2 min-h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary">Try again</button>
        </div>
      ) : tab === "pending" ? (
        pendingByLeague.length === 0 ? (
          <p className="panel p-6 text-center text-sm text-muted-foreground">No claims waiting right now.</p>
        ) : (
          <div className="space-y-4">
            {pendingByLeague.map(([leagueId, l]) => (
              <section key={leagueId} className="panel overflow-hidden">
                <h2 className="border-b border-border bg-surface-2 px-3 py-2 text-[12px] font-bold uppercase tracking-wide text-primary">{l.name}</h2>
                {[...l.players.entries()].map(([playerId, claims]) => {
                  const first = claims[0]!;
                  return (
                    <div key={playerId} className="border-b border-border/60 px-3 py-2.5 last:border-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="min-w-0 truncate text-[14px] font-bold">
                          {first.playerName}
                          <span className="ml-1.5 text-[11px] font-semibold text-muted-foreground">{[first.playerPos, first.playerTeam].filter(Boolean).join(" · ")}</span>
                        </p>
                        <span className="shrink-0 text-[11px] font-semibold text-muted-foreground">{claims.length} claim{claims.length === 1 ? "" : "s"}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">{untilLabel(first.clearsAt)}</p>
                      <ul className="mt-1.5 space-y-1">
                        {claims.map((c, i) => (
                          <li key={c.id} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 py-1.5 ${i === 0 ? "bg-primary/10" : "bg-surface-2/40"}`}>
                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-semibold">{c.teamName}</span>
                              <span className="block truncate text-[11px] text-muted-foreground">
                                {c.manager ? `${c.manager} · ` : ""}{c.dropName ? `drops ${c.dropName}` : "no drop"} · put in {timeAgo(c.createdAt)}{c.rank ? ` · #${c.rank} on their list` : ""}
                              </span>
                            </span>
                            <span className={`num shrink-0 text-[15px] font-bold tabular-nums ${i === 0 ? "text-primary" : ""}`}>{c.bid === null ? "Priority" : `$${c.bid}`}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        )
      ) : recent.length === 0 ? (
        <p className="panel p-6 text-center text-sm text-muted-foreground">No claims processed in the last 4 days.</p>
      ) : (
        <ul className="panel divide-y divide-border/60 overflow-hidden">
          {recent.map((c) => (
            <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-[13px] font-semibold">
                  {c.playerName} <span className="font-normal text-muted-foreground">→ {c.teamName}</span>
                </span>
                <span className="block truncate text-[11px] text-muted-foreground">
                  {c.leagueName} · {when(c.processedAt ?? c.createdAt)}{c.note ? ` · ${c.note}` : ""}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className={`text-[10px] font-bold uppercase ${c.status === "won" ? "text-success" : c.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}>{c.status}</span>
                <span className="num text-[13px] font-semibold tabular-nums">{c.bid === null ? "" : `$${c.bid}`}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
