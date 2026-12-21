import type { ReactNode } from "react";
import { rememberHere } from "@/lib/growth";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Flame, Target, Trophy } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { smartBack } from "@/lib/nav-history";
import { AppTopBar } from "@/components/app-top-bar";
import { LoadingLine } from "@/components/loading";
import { PickResult } from "@/components/live/live-picks";
import { picksHubQuery } from "@/lib/live-picks.functions";
import { DAILY_PICKS, KIND_LABEL, NEXT_SCORE_PER_GAME, PICK_POINTS, STREAK_BONUS, STREAK_STEP, recordLine } from "@/lib/live-picks";

export const Route = createFileRoute("/picks")({
  head: () => ({
    meta: [
      { title: `Live Picks | ${APP_NAME}` },
      { name: "description", content: "Free calls on live games — who wins, who scores next, who scores more the rest of the way. Your record, streaks and the rules." },
    ],
  }),
  component: PicksPage,
});

function PicksPage() {
  const router = useRouter();
  const { user } = useAuth();
  const q = useQuery({ ...picksHubQuery, enabled: Boolean(user) });
  const d = q.data && q.data.ready ? q.data : null;

  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-20">
        <AppTopBar title="Live Picks" subtitle="Free calls on live games" onBack={() => smartBack(router, () => void router.navigate({ to: "/live", search: { sport: "nfl", date: undefined } as never }))} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto w-full max-w-3xl desk:max-w-5xl flex-1 space-y-3 px-3 pb-[max(2rem,var(--safe-bottom))] pt-3">
        {!user ? (
          <p className="panel p-6 text-center text-sm text-muted-foreground"><Link to="/login" onClick={rememberHere} className="font-semibold text-primary">Sign in</Link> to make free calls on live games.</p>
        ) : q.isLoading ? (
          <LoadingLine className="panel p-6 text-center text-sm text-muted-foreground">Loading your picks…</LoadingLine>
        ) : !d ? (
          <p className="panel p-6 text-center text-sm text-muted-foreground">Live Picks is getting set up. Check back soon.</p>
        ) : (
          <>
            <section className="panel relative overflow-hidden p-4">
              <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-primary/15 blur-2xl" />
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Your record</p>
              <p className="mt-1 font-display text-3xl tabular-nums">{recordLine(d.won, d.lost)}</p>
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                <Stat icon={<Flame className="h-3.5 w-3.5 text-warning" />} label="Streak" value={String(d.streak)} />
                <Stat icon={<Trophy className="h-3.5 w-3.5 text-primary" />} label="Best" value={String(d.best)} />
                <Stat icon={<Target className="h-3.5 w-3.5 text-primary" />} label="BB earned" value={d.points.toLocaleString()} />
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">{d.usedToday}/{d.limit} calls today · next streak bonus at {Math.ceil((d.streak + 1) / STREAK_STEP) * STREAK_STEP} in a row</p>
            </section>

            <section className="panel p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">By call</h2>
              <div className="space-y-1.5">
                {d.byKind.map((k) => (
                  <div key={k.kind} className="flex items-center justify-between text-[13px]">
                    <span>{k.label}</span>
                    <span className="tabular-nums text-muted-foreground">{recordLine(k.won, k.lost)}</span>
                  </div>
                ))}
              </div>
            </section>

            {d.open.length ? (
              <section className="panel p-3">
                <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Open calls</h2>
                <div className="space-y-1">
                  {d.open.map((p) => (
                    <Link key={p.id} to="/live/$gameId" params={{ gameId: p.gameId }} search={{ sport: p.sport, ...(p.competition ? { competition: p.competition } : {}) } as never} className="block">
                      <PickResult p={p} />
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="panel p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Recent</h2>
              {d.recent.length ? (
                <div className="space-y-1">{d.recent.map((p) => <PickResult key={p.id} p={p} />)}</div>
              ) : (
                <p className="text-[12px] text-muted-foreground">No settled calls yet. Open any live game in <Link to="/live" search={{ sport: "nfl" } as never} className="font-semibold text-primary">Scores</Link> to make one.</p>
              )}
            </section>
          </>
        )}
        <Rules />
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-2/60 px-2 py-1.5">
      <p className="flex items-center justify-center gap-1 font-display text-xl leading-none tabular-nums">{icon}{value}</p>
      <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}

function Rules() {
  return (
    <section className="panel space-y-2 p-3 text-[12px] leading-relaxed text-muted-foreground">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-foreground">How it works</h2>
      <ul className="list-disc space-y-1 pl-4">
        <li><b className="text-foreground">{KIND_LABEL.winner}</b> (+{PICK_POINTS.winner}): before the game or during the first period. Settles at the final; a tie has no result.</li>
        <li><b className="text-foreground">{KIND_LABEL.next_score}</b> (+{PICK_POINTS.next_score}): football, hockey, baseball and soccer, while the game is live. Settles on the next score. Up to {NEXT_SCORE_PER_GAME} per game. A score that shows up within a minute of your call, or both teams scoring at once, has no result.</li>
        <li><b className="text-foreground">{KIND_LABEL.rest_of_way}</b> (+{PICK_POINTS.rest_of_way}): counts only points from the moment you call it. Open until the final period starts. Even = no result.</li>
        <li>Every {STREAK_STEP} correct calls in a row adds {STREAK_BONUS} BB Points. Calls with no result don't break a streak.</li>
        <li>{DAILY_PICKS} calls a day. One open call of each kind per game.</li>
      </ul>
      <h2 className="pt-1 text-[11px] font-bold uppercase tracking-[0.18em] text-foreground">Free to play</h2>
      <p>Live Picks is free. There's no entry, nothing to buy and nothing to lose. Correct calls earn BB Points, which have no cash value and can't be exchanged for money. Apple and Google are not sponsors of Live Picks and are not involved with it in any way.</p>
    </section>
  );
}
