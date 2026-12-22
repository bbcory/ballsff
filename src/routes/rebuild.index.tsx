import { lazy, Suspense, useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Ellipsis, Gamepad2, Home, Trophy } from "lucide-react";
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
import type { RebuildPack } from "@/lib/rebuild/pack";

// The front page has to open at once, so each sport and tab downloads only when it's opened.
const DOORS = {
  nfl: lazy(() => import("@/components/rebuild/nfl-door").then((m) => ({ default: m.NflDoor }))),
  nba: lazy(() => import("@/components/rebuild/nba/nba-door").then((m) => ({ default: m.NbaDoor }))),
  mlb: lazy(() => import("@/components/rebuild/mlb/mlb-door").then((m) => ({ default: m.MlbDoor }))),
  nhl: lazy(() => import("@/components/rebuild/nhl/nhl-door").then((m) => ({ default: m.NhlDoor }))),
};
const StartScreen = lazy(() => import("@/components/rebuild/start-screen").then((m) => ({ default: m.StartScreen })));
const NbaJump = lazy(() => import("@/components/rebuild/nba/nba-jump").then((m) => ({ default: m.NbaJump })));
const AppMore = lazy(() => import("@/components/rebuild/app/more").then((m) => ({ default: m.AppMore })));

type At = "home" | "franchise" | "jump" | "more";
interface Search {
  /** `?do=game` opens a full football game against the computer straight away (the Games front page's button). */
  do?: "game" | undefined;
  at?: At | undefined;
  sport?: SportKey | undefined;
  /** Straight into starting a franchise with your team. */
  begin?: boolean | undefined;
}
const TABS: [At, string, typeof Home][] = [
  ["home", "Home", Home],
  ["franchise", "Franchise", Trophy],
  ["jump", "Jump In", Gamepad2],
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
    ...(s["do"] === "game" ? { do: "game" as const } : {}),
    ...(TABS.some(([k]) => k === s["at"]) ? { at: s["at"] as At } : {}),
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
  const at: At = search.do ? "jump" : (search.at ?? "home");
  const sport = search.sport ?? app.sport;
  // The page wears your team in the sport you're looking at.
  const mine = app.teams[sport];
  const team = mine === undefined ? undefined : APP_TEAMS[sport][mine];
  const go: Go = (to) => {
    if (to.sport && to.sport !== app.sport) setApp({ sport: to.sport });
    void navigate({ to: "/rebuild", search: { ...(to.at === "home" ? {} : { at: to.at }), ...(to.sport ? { sport: to.sport } : {}), ...(to.begin ? { begin: true } : {}) } });
    window.scrollTo({ top: 0 });
  };
  const welcome = here && allowed && !search.do && (replay || !app.seen);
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
  return (
    <>
      <RebuildShell title="Rebuild" home bottom={nav} team={team as unknown as Team | undefined}>
        {at === "home" && <AppHome go={go} />}
        <Suspense fallback={<div className="mt-3 h-24 animate-pulse bg-surface" />}>
        {at === "franchise" && <FranchiseTab sport={sport} go={go} begin={!!search.begin} />}
        {at === "jump" && <JumpTab sport={search.do ? "nfl" : sport} go={go} open={search.do} />}
        {at === "more" && <AppMore replay={() => setReplay(true)} />}
        </Suspense>
      </RebuildShell>
      {welcome && (
        <Walkthrough
          onDone={(how, k, team) => {
            setReplay(false);
            // Football's Jump In keeps its own team: start it on the same one.
            if (k === "nfl" && team !== undefined) jumpTeam(team);
            if (how === "franchise") go({ at: "franchise", sport: k, begin: true });
            else if (how === "jump") go({ at: "jump", sport: k });
            else go({ at: "home" });
          }}
        />
      )}
    </>
  );
}

/** Give Jump In football the same team, keeping whatever else is set there (gameday/prefs.tsx). */
function jumpTeam(team: number) {
  try {
    localStorage.setItem("bb-jumpin-prefs", JSON.stringify({ ...(JSON.parse(localStorage.getItem("bb-jumpin-prefs") ?? "{}") as object), team }));
  } catch {
    /* private mode */
  }
}

/** A sport's name over its playing surface: the top of the Franchise and Jump In tabs. */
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

function JumpTab({ sport: want, go, open }: { sport: SportKey; go: Go; open?: "game" | undefined }) {
  const [app] = useApp();
  const [pack, setPack] = useState<RebuildPack | null>(null);
  const sport = SPORTS[want].jump ? want : "nfl";
  useEffect(() => {
    if (sport === "nfl") void import("@/lib/rebuild/store").then((m) => m.loadPack()).then(setPack).catch(() => undefined);
  }, [sport]);
  return (
    <>
      <Chips value={sport} onChange={(k) => go({ at: "jump", sport: k })} options={SPORT_KEYS.filter((k) => SPORTS[k].jump).map((k) => ({ v: k, label: SPORTS[k].name }))} />
      <SportHead sport={sport} note="Play the games yourself" />
      {sport === "nfl" ? <StartScreen pack={pack} open={open} /> : <NbaJump team={app.teams.nba} />}
    </>
  );
}
