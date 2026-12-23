import { lazy, Suspense } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { RebuildShell } from "@/components/rebuild/kit";
import { APP_NAME } from "@/lib/app-config";
import { readSlot } from "@/lib/rebuild/app";

// Each sport is its own download: opening a baseball save never fetches football.
const NflFranchise = lazy(() => import("@/components/rebuild/nfl-franchise").then((m) => ({ default: m.NflFranchise })));
const NbaFranchise = lazy(() => import("@/components/rebuild/nba/nba-franchise").then((m) => ({ default: m.NbaFranchise })));
const NbaFriendsFranchise = lazy(() => import("@/components/rebuild/nba/nba-friends").then((m) => ({ default: m.NbaFriendsFranchise })));
const MlbFranchise = lazy(() => import("@/components/rebuild/mlb/mlb-franchise").then((m) => ({ default: m.MlbFranchise })));
const CareerRoute = lazy(() => import("@/components/career/route").then((m) => ({ default: m.CareerRoute })));
const NhlFranchise = lazy(() => import("@/components/rebuild/nhl/nhl-franchise").then((m) => ({ default: m.NhlFranchise })));

type Tab = "hub" | "team" | "office" | "draft" | "league";
const TABS: Tab[] = ["hub", "team", "office", "draft", "league"];

interface Search {
  tab: Tab;
  view?: string | undefined;
  player?: string | undefined;
  game?: string | undefined;
  deal?: string | undefined;
  /** Calling your game this week. */
  call?: "moments" | "full" | "jump" | undefined;
  /** Watching one of your played games. */
  watch?: string | undefined;
  /** Jump In (playable football, testing): the practice field. */
  jump?: "practice" | undefined;
}

/** Player and game ids that are all digits come back from the address bar as numbers. */
const text = (v: unknown): string | undefined => (typeof v === "string" ? v : typeof v === "number" && Number.isFinite(v) ? String(v) : undefined);

export const Route = createFileRoute("/rebuild/$slot")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    tab: TABS.includes(s["tab"] as Tab) ? (s["tab"] as Tab) : "hub",
    view: typeof s["view"] === "string" ? (s["view"] as string) : undefined,
    player: text(s["player"]),
    game: text(s["game"]),
    deal: text(s["deal"]),
    call: s["call"] === "moments" || s["call"] === "full" || s["call"] === "jump" ? s["call"] : undefined,
    watch: text(s["watch"]),
    jump: s["jump"] === "practice" ? "practice" : undefined,
  }),
  head: () => ({ meta: [{ title: `Rebuild | ${APP_NAME}` }] }),
  component: Franchise,
});

/** Which sport a save belongs to is in its address: "0" football, "n0" basketball, "f-CODE" a basketball league with friends, "m0" baseball, "h0" hockey. */
function Franchise() {
  const { slot: param } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const go = (next: Partial<Search>, replace = false) =>
    void navigate({ to: "/rebuild/$slot", params: { slot: param }, search: (prev): Search => ({ ...prev, ...next, tab: next.tab ?? (TABS.includes(prev.tab as Tab) ? (prev.tab as Tab) : "hub") }), replace });
  // "cf0", "cb2": a player's career, not a franchise.
  if (/^c[fb][0-2]$/.test(param))
    return (
      <Suspense fallback={<div className="min-h-dvh bg-background" />}>
        <CareerRoute param={param} view={search.view} go={(view) => go({ view: view === "home" ? undefined : view }, true)} onExit={() => void navigate({ to: "/rebuild", search: { at: "career" } })} />
      </Suspense>
    );
  const at = readSlot(param);
  return (
    <Suspense
      fallback={
        <RebuildShell title="Rebuild" invited>
          <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>
        </RebuildShell>
      }
    >
      {at.k === "friends" ? (
        <NbaFriendsFranchise key={param} code={at.code} search={search} go={go} />
      ) : at.k === "nba" ? (
        <NbaFranchise slot={at.i} search={search} go={go} />
      ) : at.k === "mlb" ? (
        <MlbFranchise slot={at.i} search={search} go={go} />
      ) : at.k === "nhl" ? (
        <NhlFranchise slot={at.i} search={search} go={go} />
      ) : (
        <NflFranchise slot={param} search={search} go={go} />
      )}
    </Suspense>
  );
}
