import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Home, Trophy } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { AppHome, type Go } from "@/components/rebuild/app/home";
import { Surface } from "@/components/rebuild/app/art";
import { useApp } from "@/components/rebuild/app/use-app";
import { Walkthrough } from "@/components/rebuild/app/walkthrough";
import { Chips, RebuildShell } from "@/components/rebuild/kit";
import { useRebuildAccess } from "@/lib/rebuild-flag";
import { SPORT_KEYS, SPORTS, type SportKey } from "@/lib/rebuild/app";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import type { Team } from "@/lib/rebuild/types";
import { GAMEDAY_TABS, GamedayApp, type GamedayTab } from "@/components/gameday/app";

// The front page has to open at once, so each sport and tab downloads only when it's opened.
const DOORS = {
  nfl: lazy(() => import("@/components/rebuild/nfl-door").then((m) => ({ default: m.NflDoor }))),
  nba: lazy(() => import("@/components/rebuild/nba/nba-door").then((m) => ({ default: m.NbaDoor }))),
  mlb: lazy(() => import("@/components/rebuild/mlb/mlb-door").then((m) => ({ default: m.MlbDoor }))),
  nhl: lazy(() => import("@/components/rebuild/nhl/nhl-door").then((m) => ({ default: m.NhlDoor }))),
};
const AppMore = lazy(() => import("@/components/rebuild/app/more").then((m) => ({ default: m.AppMore })));

type At = "home" | "franchise" | "gameday" | "more";
interface Search {
  at?: At | undefined;
  /** Gameday's own tab. */
  g?: GamedayTab | undefined;
  sport?: SportKey | undefined;
  /** Straight into starting a franchise with your team. */
  begin?: boolean | undefined;
}
const TABS: [Exclude<At, "gameday">, string, typeof Home][] = [
  ["home", "Home", Home],
  ["franchise", "Franchise", Trophy],
  ["more", "More", Ellipsis],
];

/** Rebuild is an app inside the app: its own bar, its own tabs, all four sports. */
export const Route = createFileRoute("/rebuild/")({
  head: () => ({
    meta: [
      { title: `Rebuild | ${APP_NAME}` },
      { name: "description", content: "Take over a real team in football, basketball, baseball or hockey. Trade, sign, draft and win it all." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): Search => ({
    // "jump" and "do=game" are what Gameday was called in links from before.
    ...(s["at"] === "gameday" || s["at"] === "jump" || s["do"] === "game" ? { at: "gameday" as const } : TABS.some(([k]) => k === s["at"]) ? { at: s["at"] as At } : {}),
    ...(GAMEDAY_TABS.some(([k]) => k === s["g"]) ? { g: s["g"] as GamedayTab } : {}),
    ...(SPORT_KEYS.includes(s["sport"] as SportKey) ? { sport: s["sport"] as SportKey } : {}),
    ...(s["begin"] === true || s["begin"] === 1 ? { begin: true } : {}),
  }),
  component: RebuildApp,
});

function RebuildApp() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { allowed } = useRebuildAccess();
  const [app, setApp] = useApp();
  const [replay, setReplay] = useState(false);
  // Storage is only readable once we're on the phone; until then nothing pops up.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  const at: At = search.at ?? "home";
  const sport = search.sport ?? app.sport;
  // The page wears your team in the sport you're looking at.
  const mine = app.teams[sport];
  const team = mine === undefined ? undefined : APP_TEAMS[sport][mine];
  const go: Go = (to) => {
    if (to.sport && to.sport !== app.sport) setApp({ sport: to.sport });
    void navigate({ to: "/rebuild", search: { ...(to.at === "home" ? {} : { at: to.at }), ...(to.sport ? { sport: to.sport } : {}), ...(to.begin ? { begin: true } : {}) } });
    window.scrollTo({ top: 0 });
  };
  // Someone who came for Gameday isn't walked through running a franchise.
  const welcome = here && allowed && at !== "gameday" && (replay || !app.seen);
  const nav = (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[var(--safe-bottom,0px)] backdrop-blur-md">
      <div className="mx-auto flex max-w-xl desk:max-w-4xl">
        {TABS.map(([k, label, Icon]) => (
          <button key={k} type="button" aria-current={at === k ? "page" : undefined} onClick={() => (at === k ? window.scrollTo({ top: 0, behavior: "smooth" }) : go({ at: k }))} className={`flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${at === k ? "text-[var(--tm-ink)]" : "text-muted-foreground"}`}>
            <Icon className="h-5 w-5" aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
  if (at === "gameday" && allowed)
    return (
      <GamedayApp
        tab={search.g ?? "play"}
        sport={search.sport}
        onTab={(g) => void navigate({ to: "/rebuild", search: { at: "gameday", ...(search.sport ? { sport: search.sport } : {}), ...(g === "play" ? {} : { g }) } })}
        onSport={(k) => void navigate({ to: "/rebuild", search: { at: "gameday", sport: k, ...(search.g ? { g: search.g } : {}) }, replace: true })}
      />
    );
  return (
    <>
      <RebuildShell title="Rebuild" home bottom={nav} team={team as unknown as Team | undefined}>
        {at === "home" && <AppHome go={go} />}
        <Suspense fallback={<div className="mt-3 h-24 animate-pulse bg-surface" />}>
        {at === "franchise" && <FranchiseTab sport={sport} go={go} begin={!!search.begin} />}
        {at === "more" && <AppMore replay={() => setReplay(true)} />}
        </Suspense>
      </RebuildShell>
      {welcome && (
        <Walkthrough
          onDone={(how, k) => {
            setReplay(false);
            if (how === "franchise") go({ at: "franchise", sport: k, begin: true });
            else if (how === "jump") go({ at: "gameday", sport: k });
            else go({ at: "home" });
          }}
        />
      )}
    </>
  );
}

/** A sport's name over its playing surface: the top of the Franchise tab. */
function SportHead({ sport, note }: { sport: SportKey; note: string }) {
  return (
    <div className="ra-tile mb-4 mt-3 flex h-24 flex-col justify-end p-3">
      <Surface sport={sport} className="ra-surface" />
      <h1 className="relative font-display text-4xl leading-none">{SPORTS[sport].name}</h1>
      <p className="relative mt-1 text-[13px] text-muted-foreground">{note}</p>
    </div>
  );
}

function FranchiseTab({ sport, go, begin }: { sport: SportKey; go: Go; begin: boolean }) {
  const [app] = useApp();
  const Door = DOORS[sport];
  return (
    <>
      <Chips value={sport} onChange={(k) => go({ at: "franchise", sport: k })} options={SPORT_KEYS.map((k) => ({ v: k, label: SPORTS[k].name }))} />
      <SportHead sport={sport} note={SPORTS[sport].pitch} />
      <Door key={`${sport}${begin}`} begin={begin ? { team: app.teams[sport] } : undefined} />
    </>
  );
}
