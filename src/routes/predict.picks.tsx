import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { accuracyQuery, myPicksQuery } from "@/lib/predict-queries";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/predict/picks")({
  head: () => ({
    meta: [
      { title: `My Picks | ${APP_NAME}` },
      { name: "description", content: "Every pick you've locked in, how it graded and where your accuracy sits." },
      { property: "og:title", content: `My Picks | ${APP_NAME}` },
      { property: "og:description", content: "Your record, your streaks, your Sharp Score." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MyPicksPage,
});

const FILTERS = [
  { key: "open" as const, label: "Open" },
  { key: "graded" as const, label: "Graded" },
  { key: "all" as const, label: "All" },
];

function resultTone(result: string) {
  if (result === "win") return "text-emerald-400";
  if (result === "loss") return "text-rose-400";
  return "text-muted-foreground";
}

function MyPicksPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState<"open" | "graded" | "all">("open");
  const picks = useQuery({ ...myPicksQuery(filter), enabled: Boolean(user) });
  const acc = useQuery({ ...accuracyQuery(), enabled: Boolean(user) });

  if (!user) {
    return (
      <PredictShell title="My picks">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  const a = acc.data;

  return (
    <PredictShell title="My picks" subtitle="Last 30 days of grading">
      <div className="space-y-3">
        {a && (
          <div className="rounded-xl border border-border/70 bg-surface-2 p-3">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <p className="text-[11px] uppercase text-muted-foreground">Sharp Score</p>
                <p className="font-display text-2xl leading-none">{a.building ? "Building" : a.sharp}</p>
                {a.building && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {8 - a.all.graded} more graded picks and this turns on.
                  </p>
                )}
              </div>
              <div className="text-right text-[12px]">
                <p>
                  Free <span className="font-semibold">{a.free.wins}-{a.free.graded - a.free.wins}</span> · {a.free.pct}%
                </p>
                <p>
                  Play <span className="font-semibold">{a.play.wins}-{a.play.graded - a.play.wins}</span> · {a.play.pct}%
                </p>
                <p className={a.net >= 0 ? "text-emerald-400" : "text-rose-400"}>
                  {a.net >= 0 ? "+" : ""}
                  {a.net.toLocaleString()} pts
                </p>
              </div>
            </div>
            {a.recent.length > 0 && (
              <div className="mt-2 flex gap-1">
                {a.recent.map((r, i) => (
                  <span
                    key={i}
                    className={`h-1.5 flex-1 rounded-full ${r === "win" ? "bg-emerald-500" : "bg-rose-500/70"}`}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`h-8 flex-1 rounded-md text-[12px] font-semibold uppercase ${
                filter === f.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {picks.isLoading && <LoadingLine className="py-8 text-center text-[12px] text-muted-foreground">Loading…</LoadingLine>}
        {!picks.isLoading && !(picks.data ?? []).length && (
          <p className="py-8 text-center text-[12px] text-muted-foreground">Nothing here yet. Go make a call.</p>
        )}

        {(picks.data ?? []).map((p) => (
          <div key={p.id} className="rounded-xl border border-border/70 bg-surface-2 p-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{p.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">{p.subtitle}</p>
                <p className="mt-1 text-[12px]">
                  {p.sideLabel}
                  <span className="text-muted-foreground">
                    {" "}
                    · {p.mode === "free" ? "Free pick" : `${p.stake} pts at ${p.multiplier.toFixed(2)}x`}
                  </span>
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={`text-[13px] font-semibold uppercase ${resultTone(p.result)}`}>
                  {p.status === "open" ? "Open" : p.result || "—"}
                </p>
                {p.status === "graded" && (
                  <p className={`text-[12px] ${p.pts >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                    {p.pts >= 0 ? "+" : ""}
                    {p.pts}
                  </p>
                )}
                {p.status === "open" && p.mode === "play" && (
                  <p className="text-[11px] text-muted-foreground">to {p.potential}</p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </PredictShell>
  );
}
