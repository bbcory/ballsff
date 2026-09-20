import { useMemo, useState } from "react";
import { createFileRoute, Link, Outlet, useMatches, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, Timer } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { PredictShell, PredictSignedOut } from "@/components/predict/predict-shell";
import { pointsLabel } from "@/components/predict/bank";
import { miniBoardQuery, miniHubQuery } from "@/lib/mini-queries";
import { MINI_DAILY_LIMIT, MINI_GAME_LIST, MINI_GAME_MAP, type MiniGame } from "@/lib/mini-config";
import { PREDICT_SPORTS } from "@/lib/predict-config";
import { sportConfig, type SportKey } from "@/lib/sports-config";

export const Route = createFileRoute("/predict/mini")({
  head: () => ({
    meta: [
      { title: `Mini Games | ${APP_NAME}` },
      {
        name: "description",
        content: "Five short sports games — Quick Snap, Start/Sit, Drive, Streak and Hot Take. Points on the line, nothing else.",
      },
      { property: "og:title", content: `Mini Games | ${APP_NAME}` },
      { property: "og:description", content: "A sports brain gym. Short sessions, real slates, BB Points." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MiniRoute,
});

/**
 * The play screens (/predict/mini/$game) nest under this route. Pick which one
 * renders here — never with an early return inside a component that has hooks.
 */
function MiniRoute() {
  const matches = useMatches();
  const onGame = matches.some((m) => m.routeId.includes("$game"));
  return onGame ? <Outlet /> : <MiniHub />;
}

function resultChip(r: { status: string; correct: number; total: number; ptsDelta: number }) {
  if (r.status !== "graded") return "Pending";
  return `${r.ptsDelta >= 0 ? "Won +" : "Lost "}${r.ptsDelta}`;
}

function MiniHub() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sport, setSport] = useState<SportKey>("nfl");

  const hub = useQuery({ ...miniHubQuery(), enabled: Boolean(user) });
  const board = useQuery({ ...miniBoardQuery(), enabled: Boolean(user) });


  const data = hub.data;
  const balance = data?.wallet.balance ?? 0;

  const featured = useMemo(() => MINI_GAME_MAP[(data?.featured ?? "quick_snap") as MiniGame], [data?.featured]);

  if (!user) {
    return (
      <PredictShell title="Mini games">
        <PredictSignedOut />
      </PredictShell>
    );
  }

  const go = (game: MiniGame) =>
    navigate({ to: "/predict/mini/$game", params: { game }, search: { sport } });


  return (
    <PredictShell title="Mini games" subtitle="Short games, real slates">
      <div className="space-y-3 pb-4">
        <div className="flex items-center gap-2 rounded-xl border border-border/70 bg-surface-2 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="font-display text-xl leading-none">{pointsLabel(balance)} pts</p>
            {(data?.playStreak ?? 0) > 0 && (
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-orange-300">
                <Flame className="h-3 w-3" /> {data?.playStreak} day play streak
              </p>
            )}
          </div>
          <Link to="/predict" className="text-[12px] font-semibold text-primary">
            Earn pts
          </Link>
        </div>

        <div className="flex gap-1 overflow-x-auto">
          {PREDICT_SPORTS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSport(s)}
              className={`h-8 shrink-0 rounded-md px-3 text-[12px] font-semibold uppercase ${
                sport === s ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {sportConfig(s).label}
            </button>
          ))}
        </div>

        {/* Featured */}
        <div className="rounded-xl border border-primary/40 bg-gradient-to-br from-primary/15 to-surface-2 p-4">
          <p className="text-[10px] uppercase tracking-wide text-primary">Featured today</p>
          <p className="mt-0.5 font-display text-2xl uppercase leading-none">{featured.name}</p>
          <p className="mt-1 text-[12px] text-muted-foreground">{featured.hook}</p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground">
            <Timer className="h-3 w-3" /> {featured.seconds} · Free · {featured.pays}
          </p>
          <button
            type="button"
            onClick={() => go(featured.key)}
            className="mt-3 h-10 w-full rounded-md bg-primary text-[14px] font-semibold text-primary-foreground"
          >
            Play
          </button>
        </div>

        {/* Your games */}
        <div className="rounded-xl border border-border/70 bg-surface-1 p-3">
          <p className="mb-2 text-[11px] uppercase text-muted-foreground">Your games</p>
          {(data?.active ?? []).length === 0 ? (
            <p className="text-[12px] text-muted-foreground">Nothing running. Lock a Snap before the slate starts.</p>
          ) : (
            <div className="space-y-1.5">
              {(data?.active ?? []).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => go(r.game as MiniGame)}
                  className="flex w-full items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-2 text-left text-[12px]"
                >
                  <span className="flex-1 truncate font-semibold">
                    {MINI_GAME_MAP[r.game as MiniGame]?.name ?? r.game}
                  </span>
                  <span className="text-muted-foreground">
                    {r.status === "open" ? "Not locked" : `${r.total} pending`}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* The five */}
        <div className="grid grid-cols-1 gap-2">
          {MINI_GAME_LIST.map((g) => {
            const used = data?.used?.[g.key] ?? 0;
            const maxed = used >= MINI_DAILY_LIMIT;
            const last = (data?.recent ?? []).find((r) => r.game === g.key);
            return (
              <div key={g.key} className="rounded-xl border border-border/70 bg-surface-2 p-3">
                <div className="flex items-center gap-2">
                  <p className="flex-1 font-display text-[16px] uppercase leading-none">{g.name}</p>
                  {g.key === "streak" && (data?.streakCount ?? 0) > 0 && (
                    <span className="flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-0.5 text-[11px] font-semibold text-orange-300">
                      <Flame className="h-3 w-3" /> Day {data?.streakCount}
                    </span>
                  )}
                  {last && (
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        last.ptsDelta >= 0 ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {resultChip(last)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] text-muted-foreground">{g.hook}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Free · {g.pays}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    played {used}/{MINI_DAILY_LIMIT} today
                  </span>
                  <button
                    type="button"
                    disabled={maxed}
                    onClick={() => go(g.key)}
                    className="ml-auto h-8 rounded-md bg-primary px-4 text-[12px] font-semibold text-primary-foreground disabled:bg-surface-3 disabled:text-muted-foreground"
                  >
                    {maxed ? "Done today" : "Play"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Weekly board */}
        <div className="rounded-xl border border-border/70 bg-surface-1 p-3">
          <p className="mb-2 text-[11px] uppercase text-muted-foreground">This week · league mates</p>
          {(board.data ?? []).length === 0 ? (
            <p className="text-[12px] text-muted-foreground">No one's on the board yet this week.</p>
          ) : (
            <div className="space-y-1">
              {(board.data ?? []).map((row, i) => (
                <div
                  key={row.userId}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] ${row.me ? "bg-primary/10" : ""}`}
                >
                  <span className="w-5 text-muted-foreground">{i + 1}</span>
                  <span className="flex-1 truncate">{row.name}</span>
                  <span className="text-[11px] text-muted-foreground">{row.entries} played</span>
                  <span className={row.net >= 0 ? "font-semibold text-emerald-400" : "font-semibold text-rose-400"}>
                    {row.net >= 0 ? "+" : ""}
                    {row.net}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <Link to="/predict/how" className="block text-center text-[12px] text-primary">
          How Mini Games work
        </Link>
        <p className="pb-2 text-center text-[10px] text-muted-foreground">
          BB Points have no cash value and can't be bought or withdrawn.
        </p>
      </div>
    </PredictShell>
  );
}
