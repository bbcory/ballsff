import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { AdminShell, Stat } from "@/components/admin/admin-shell";
import { cn } from "@/lib/utils";
import { rankGapsQuery } from "@/lib/admin-trade-lab.functions";
import { gapSummary } from "@/lib/trade-lab";

export const Route = createFileRoute("/_league/admin_/rank-gaps")({
  head: () => ({
    meta: [
      { title: "Rankings Gap Report — BB Sports Admin" },
      { name: "description", content: "How your player rankings compare with our model, Sleeper, ESPN and consensus." },
      { property: "og:title", content: "Rankings Gap Report — BB Sports Admin" },
      { property: "og:description", content: "Your rankings vs model, Sleeper, ESPN and consensus." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RankGapsPage,
});

function RankGapsPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading } = useQuery({ ...rankGapsQuery, enabled: ready && isSiteAdmin });
  const [pos, setPos] = useState("ALL");
  const [minGap, setMinGap] = useState(0);
  const rows = useMemo(() => (data?.rows ?? []).filter((r) => (pos === "ALL" || r.position === pos) && Math.abs(r.gap ?? 0) >= minGap), [data, pos, minGap]);
  const summary = useMemo(() => gapSummary(data?.rows ?? []), [data]);
  const positions = ["ALL", ...new Set((data?.rows ?? []).map((r) => r.position))];
  const higher = [...rows].filter((r) => (r.gap ?? 0) > 0).sort((a, b) => b.gap! - a.gap!).slice(0, 5);
  const lower = [...rows].filter((r) => (r.gap ?? 0) < 0).sort((a, b) => a.gap! - b.gap!).slice(0, 5);

  return (
    <AdminShell title="Rankings Gap Report" description="Only players you've ranked. Positive gap = you're higher than consensus.">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <div className="h-60 animate-pulse rounded-lg bg-surface-2" />}
      {data && !data.rows.length && <p className="panel p-4 text-sm text-muted-foreground">Your rankings board is empty.</p>}
      {data && data.rows.length > 0 && (
        <>
          <section className="panel space-y-2 p-3">
            <p className="text-sm font-bold">Summary {data.week ? `· week ${data.week}` : ""}</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {summary.map((s) => <Stat key={s.position} label={`${s.position} avg gap`} value={s.avgGap ?? "—"} />)}
              {data.accuracy !== null && <Stat label="Accuracy vs actual" value={data.accuracy} />}
            </div>
            <p className="text-[11px] text-muted-foreground">Agreement with consensus: {summary.map((s) => `${s.position} ${s.agreement ?? "—"}`).join(" · ")} (1 = identical order).</p>
          </section>

          <div className="grid gap-3 md:grid-cols-2">
            {[{ t: "You're higher", list: higher, tone: "text-success" }, { t: "You're lower", list: lower, tone: "text-destructive" }].map((g) => (
              <section key={g.t} className="panel p-3 text-xs">
                <p className="mb-1 text-sm font-bold">{g.t}</p>
                {g.list.map((r) => <p key={r.playerId} className="flex justify-between"><span>{r.name} <span className="text-muted-foreground">{r.position}{r.yours} vs {r.consensus}</span></span><span className={cn("num font-bold", g.tone)}>{r.gap! > 0 ? "+" : ""}{r.gap}</span></p>)}
                {!g.list.length && <p className="text-muted-foreground">None.</p>}
              </section>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {positions.map((p) => <button key={p} onClick={() => setPos(p)} className={cn("rounded-md border px-2.5 py-1 text-xs font-semibold", pos === p ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-1 text-muted-foreground")}>{p}</button>)}
            <label className="ml-auto flex items-center gap-1 text-xs">Min gap <input type="number" min={0} value={minGap} onChange={(e) => setMinGap(Number(e.target.value) || 0)} className="w-14 rounded border border-border bg-surface-2 px-1 py-0.5" /></label>
          </div>

          <section className="panel overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-[10px] uppercase text-muted-foreground">
                <tr>{["Player", "You", "Model", "Sleeper", "ESPN", "Market", "Cons.", "Gap"].map((h) => <th key={h} className="px-2 py-2 text-left">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((r) => (
                  <tr key={r.playerId}>
                    <td className="px-2 py-1.5 font-semibold">{r.name} <span className="text-muted-foreground">{r.position} {r.team}</span></td>
                    {[r.yours, r.model, r.sleeper, r.espn, r.market, r.consensus].map((v, i) => <td key={i} className="num px-2">{v ?? "—"}</td>)}
                    <td className={cn("num px-2 font-bold", (r.gap ?? 0) > 3 ? "text-success" : (r.gap ?? 0) < -3 ? "text-destructive" : "")}>{r.gap === null ? "—" : `${r.gap > 0 ? "+" : ""}${r.gap}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </AdminShell>
  );
}
