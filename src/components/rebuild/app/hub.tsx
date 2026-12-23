/** Rebuild's front screens under one set of tabs: Home, Franchise, Gameday, Ranked, You. */
import { lazy, Suspense, type ReactNode } from "react";
import { CircleUser, Gamepad2, House, Medal, Trophy } from "lucide-react";
import { useGameday } from "@/components/gameday/app";
import { FriendsTab } from "@/components/gameday/friends";
import { varsOf } from "@/components/gameday/parts";
import { PlayTab } from "@/components/gameday/play";
import { RankedTab } from "@/components/gameday/ranked";
import { YouTab } from "@/components/gameday/you";
import { useAuth } from "@/lib/auth";
import { RANKED_SPORTS, type RankedSport } from "@/lib/gameday/ranked";
import { SPORTS, type SportKey } from "@/lib/rebuild/app";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { Dock, HubHead, Page, SportRail } from "./frame";
import { AppHome, type At, type Go } from "./home";
import { useApp } from "./use-app";

// The front screen has to open at once, so each sport downloads only when it's opened.
const DOORS = {
  nfl: lazy(() => import("@/components/rebuild/nfl-door").then((m) => ({ default: m.NflDoor }))),
  nba: lazy(() => import("@/components/rebuild/nba/nba-door").then((m) => ({ default: m.NbaDoor }))),
  mlb: lazy(() => import("@/components/rebuild/mlb/mlb-door").then((m) => ({ default: m.MlbDoor }))),
  nhl: lazy(() => import("@/components/rebuild/nhl/nhl-door").then((m) => ({ default: m.NhlDoor }))),
};
const Settings = lazy(() => import("./more").then((m) => ({ default: m.Settings })));

const TABS = [
  ["home", "Home", House],
  ["franchise", "Franchise", Trophy],
  ["gameday", "Gameday", Gamepad2],
  ["ranked", "Ranked", Medal],
  ["you", "You", CircleUser],
] as const;

export function RebuildHub({ at, sport, begin, friend, go, setFriend, replay }: { at: At; sport: SportKey; /** Straight into starting a franchise with your team. */ begin: boolean; /** The friend's-game page is open. */ friend: boolean; go: Go; setFriend: (on: boolean) => void; replay: () => void }) {
  const [app] = useApp();
  const { profile } = useAuth();
  const g = useGameday({ sport, onSport: (s) => go({ at, sport: s }), onTab: (t) => (t === "friend" ? setFriend(true) : go({ at: "gameday" })) });
  const ab = (k: SportKey) => {
    const i = app.teams[k];
    return i === undefined ? undefined : APP_TEAMS[k][i]?.ab;
  };
  const Door = DOORS[sport];
  const two = <SportRail small sport={g.sport} keys={RANKED_SPORTS} teams={ab} onPick={(k) => g.setSport(k as RankedSport)} />;
  const fits = at === "home" || at === "gameday";
  let body: ReactNode = null;
  if (g.here) {
    if (at === "home") body = <AppHome go={go} home={g.home} sport={g.sport} onPlay={(team, foe) => g.begin({ kind: "cpu", sport: g.sport, team, foe })} />;
    if (at === "gameday") body = <PlayTab key={g.sport} g={g} onFriend={() => setFriend(true)} />;
    if (at === "ranked")
      body = (
        <RankedTab
          sport={g.sport}
          home={g.home}
          signedIn={g.signedIn}
          onSignIn={g.signIn}
          onPlay={() => {
            g.setMode("ranked");
            const t = app.teams[g.sport];
            // With no team yet, Gameday is where you pick one.
            if (t === undefined || !g.home?.canMake) go({ at: "gameday" });
            else g.begin({ kind: "search", sport: g.sport, mode: "ranked", team: t });
          }}
        />
      );
    if (at === "franchise")
      body = (
        <>
          <SportRail sport={sport} teams={ab} onPick={(k) => go({ at: "franchise", sport: k })} />
          <h1 className="sr-only">{SPORTS[sport].name} franchises</h1>
          <div className="h-5" />
          <Suspense fallback={<div className="rx-save animate-pulse" />}>
            <Door key={`${sport}${begin}`} begin={begin ? { team: app.teams[sport] } : undefined} />
          </Suspense>
        </>
      );
    if (at === "you")
      body = (
        <>
          <h1 className="mb-4 mt-2 font-display text-[2.6rem] leading-[0.9]">{(g.signedIn && (profile?.display_name || profile?.username)) || "You"}</h1>
          <YouTab home={g.home} signedIn={g.signedIn} onSignIn={g.signIn} onRank={(s) => go({ at: "ranked", sport: s })} />
          <Suspense fallback={null}>
            <Settings replay={replay} />
          </Suspense>
        </>
      );
  }
  return (
    <div className="rebuild gmd rx-hub" data-at={at} data-fits={fits ? "1" : undefined} style={at === "franchise" ? varsOf(sport, app.teams[sport]) : undefined}>
      <HubHead right={at === "gameday" || at === "ranked" ? two : undefined} />
      <main key={at} className="rx-main">
        {g.notices}
        {body}
      </main>
      <Dock label="Rebuild" value={at} items={TABS} onPick={(k) => go({ at: k })} />
      {friend && (
        <Page title="Play a friend" onBack={() => setFriend(false)}>
          <FriendsTab sport={g.sport} setSport={g.setSport} signedIn={g.signedIn} canMake={!!g.home?.canMake} busy={g.busy} error={g.error} onSignIn={g.signIn} onJoin={g.join} onMake={g.make} />
        </Page>
      )}
      {g.overlays}
    </div>
  );
}
