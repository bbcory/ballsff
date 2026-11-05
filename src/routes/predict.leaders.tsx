import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { leadersQuery } from "@/lib/predict-queries";
import { myLeaguesQuery } from "@/lib/engine-queries";
import { UserAvatar } from "@/components/league/identity";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/predict/leaders")({
  head: () => ({
    meta: [
      { title: `Predict Leaderboards | ${APP_NAME}` },
      { name: "description", content: "Who's actually calling games right — site-wide, in your league, or friends only." },
      { property: "og:title", content: `Predict Leaderboards | ${APP_NAME}` },
      { property: "og:description", content: "Points won, record and hit rate." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeadersPage,
});

const SCOPES = [
  { key: "site" as const, label: "Everyone" },
  { key: "league" as const, label: "My league" },
  { key: "friends" as const, label: "Friends" },
];

const WINDOWS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 365, label: "Season" },
];

function LeadersPage() {
  const { user } = useAuth();
  const leagues = useQuery({ ...myLeaguesQuery, enabled: Boolean(user) });
  const leagueId = leagues.data?.leagues?.find((l: { isTest?: boolean }) => !l.isTest)?.id ?? null;
  const [scope, setScope] = useState<"site" | "league" | "friends">("site");
  const [days, setDays] = useState(7);

  const rows = useQuery({
    ...leadersQuery(scope, days, scope === "league" ? (leagueId ?? undefined) : undefined),
    enabled: Boolean(user),
  });

  if (!user) {
    return (
      <PredictShell title="Boards">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  return (
    <PredictShell title="Boards" subtitle="Points won over the window">
      <div className="space-y-3">
        <div className="flex gap-1">
          {SCOPES.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setScope(s.key)}
              className={`h-8 flex-1 rounded-md text-[12px] font-semibold uppercase ${
                scope === s.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {WINDOWS.map((w) => (
            <button
              key={w.days}
              type="button"
              onClick={() => setDays(w.days)}
              className={`h-7 flex-1 rounded-md text-[11px] font-semibold ${
                days === w.days ? "bg-surface-3 text-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {w.label}
            </button>
          ))}
        </div>

        {scope === "league" && !leagueId && (
          <p className="py-6 text-center text-[12px] text-muted-foreground">Join a league to see this board.</p>
        )}

        {rows.isLoading && <LoadingLine className="py-8 text-center text-[12px] text-muted-foreground">Loading…</LoadingLine>}
        {!rows.isLoading && !(rows.data ?? []).length && (
          <p className="py-8 text-center text-[12px] text-muted-foreground">
            Nobody has a graded pick in this window yet.
          </p>
        )}

        <div className="space-y-1.5">
          {(rows.data ?? []).map((r, i) => (
            <div
              key={r.userId}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${
                r.me ? "border-primary/60 bg-primary/10" : "border-border/70 bg-surface-2"
              }`}
            >
              <span className="w-5 text-[12px] font-semibold text-muted-foreground">{i + 1}</span>
              <UserAvatar name={r.name} path={r.avatar} size={26} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold">{r.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {r.wins}-{r.graded - r.wins} · {r.pct}%
                </p>
              </div>
              <span className={`text-[13px] font-semibold ${r.points >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {r.points >= 0 ? "+" : ""}
                {r.points.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </PredictShell>
  );
}
