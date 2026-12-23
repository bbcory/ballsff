import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Home, Trophy } from "lucide-react";
import { APP_NAME } from "@/lib/app-config";
import { AppHome, type Go } from "@/components/rebuild/app/home";
import { Pills, SectionNav, Stage, TeamObject } from "@/components/rebuild/app/stage";
import { useApp } from "@/components/rebuild/app/use-app";
import { Walkthrough } from "@/components/rebuild/app/walkthrough";
import { RebuildShell } from "@/components/rebuild/kit";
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
const TABS: [At, string, typeof Home][] = [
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
  const nav = <SectionNav label="Rebuild" value={at} items={TABS} onPick={(k) => go({ at: k })} />;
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
        <Suspense fallback={<div className="mt-3 h-24 animate-pulse rounded-2xl bg-surface" />}>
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

function FranchiseTab({ sport, go, begin }: { sport: SportKey; go: Go; begin: boolean }) {
  const [app] = useApp();
  const Door = DOORS[sport];
  const mine = app.teams[sport];
  const team = mine === undefined ? undefined : APP_TEAMS[sport][mine];
  return (
    <>
      <Stage kind="franchise" a={team?.c} className="mb-4">
        <Pills label="Sport" value={sport} options={SPORT_KEYS.map((k) => ({ v: k, label: SPORTS[k].name }))} onPick={(k) => go({ at: "franchise", sport: k })} />
        <div className="relative mt-1 flex h-40 items-center">
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[2.7rem] leading-[0.9]">{SPORTS[sport].name}</h1>
            <p className="mt-1.5 text-[14px] leading-snug text-muted-foreground">{SPORTS[sport].pitch}</p>
          </div>
          <TeamObject key={sport} sport={sport} ab={team?.ab} left size={176} className="-mr-3 shrink-0" />
        </div>
      </Stage>
      <Door key={`${sport}${begin}`} begin={begin ? { team: app.teams[sport] } : undefined} />
    </>
  );
}
