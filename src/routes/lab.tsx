import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { FlaskConical } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { PlayerSheetProvider } from "@/lib/player-sheet";
import { LabProvider, useLab } from "@/components/lab/lab-context";
import { LabShell } from "@/components/lab/lab-ui";
import { AppError } from "@/components/app-error";
import { GuestRankings } from "@/components/creator/guest-rankings";

export const Route = createFileRoute("/lab")({
  head: () => ({
    meta: [
      { title: "Lab — Fantasy advice | BB Sports" },
      { name: "description", content: "Trade calculator, start/sit, waivers, rankings and playoff schedules for your fantasy team." },
      { property: "og:title", content: "Lab — Fantasy advice | BB Sports" },
      { property: "og:description", content: "Trade calculator, start/sit, waivers, rankings and playoff schedules for your fantasy team." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LabLayout,
  errorComponent: ({ error, reset }) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <AppError error={error} reset={reset} boundary="lab_layout" />
    </div>
  ),
});

function LabSplash() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background">
      <span className="bb-splash-mark flex h-16 w-16 items-center justify-center rounded-2xl border border-lab/40 bg-lab/10">
        <FlaskConical className="h-8 w-8 text-lab" />
      </span>
      <p className="font-display text-xl uppercase tracking-[0.3em] text-foreground">Lab</p>
      <div className="bb-splash-bar h-1 w-32 overflow-hidden rounded-full bg-surface-2">
        <div className="bb-splash-bar-fill h-full w-1/3 rounded-full bg-lab" />
      </div>
    </div>
  );
}

/** Lab is its own section: own splash, sign-in wall, frame and tabs. */
function LabLayout() {
  const { ready, user } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Wait for sign-in to finish (auth caps its own wait), so a signed-in user on a
  // slow start never sees the sign-in wall flash up.
  if (!ready) return <LabSplash />;
  if (!user) {
    if (path === '/lab/rankings') return <GuestRankings />;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4">
        <section className="w-full max-w-sm rounded-2xl border border-border bg-surface-1 p-6 text-center">
          <FlaskConical className="mx-auto h-10 w-10 text-lab" />
          <h1 className="mt-3 font-display text-2xl uppercase">Sign in to use the Lab</h1>
          <p className="mt-1 text-sm text-muted-foreground">Trade checks, start/sit and pickups for your team.</p>
          <Button asChild className="mt-5 h-11 w-full">
            <Link to="/login" onClick={() => sessionStorage.setItem("bb-after-login", path)}>Sign in</Link>
          </Button>
          <Link to="/explore" search={{}} className="mt-3 block text-sm font-semibold text-lab">Try it without signing in</Link>
        </section>
      </div>
    );
  }
  return (
    <LabProvider>
      <LabPlayerCards />
    </LabProvider>
  );
}

function LabPlayerCards() {
  const { leagueKey, byId } = useLab();
  const navigate = useNavigate();
  const leagueId = leagueKey?.startsWith("app:") ? leagueKey.slice(4) : null;
  // In the Lab a football player opens his full Lab page; anyone else (daily sports) keeps the pop-up card.
  const route = (id: string) => {
    if (!byId.has(id)) return false;
    void navigate({ to: "/lab/player/$id", params: { id } });
    return true;
  };
  return <PlayerSheetProvider leagueId={leagueId} route={route}><LabShell><Outlet /></LabShell></PlayerSheetProvider>;
}
