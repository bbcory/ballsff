/**
 * Gameday: play the games yourself, against the computer or a real person, casual or ranked. It lives
 * next to Franchise inside Rebuild and shares its look (rebuild/app/stage.tsx), but has its own tabs and record.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { CircleUser, Gamepad2, Trophy, Users } from "lucide-react";
import { useApp } from "@/components/rebuild/app/use-app";
import type { RoomView } from "@/lib/gameday/core.server";
import { gamedayInvite, gamedayJoin, gamedayMake } from "@/lib/gameday/gameday.functions";
import { RANKED_SPORTS, type RankedSport } from "@/lib/gameday/ranked";
import { rememberHere } from "@/lib/growth";
import { useHome } from "./data";
import { FriendsTab } from "./friends";
import { SectionNav } from "@/components/rebuild/app/stage";
import { GamedayBar } from "./parts";
import { PlayTab, type PlayMode, type Start } from "./play";
import { RankedTab } from "./ranked";
import { YouTab } from "./you";

const Search = lazy(() => import("./live").then((m) => ({ default: m.Search })));
const Room = lazy(() => import("./live").then((m) => ({ default: m.Room })));
const Solo = lazy(() => import("./solo").then((m) => ({ default: m.Solo })));

export type GamedayTab = "play" | "ranked" | "friends" | "you";
export const GAMEDAY_TABS: [GamedayTab, string, typeof Trophy][] = [
  ["play", "Play", Gamepad2],
  ["ranked", "Ranked", Trophy],
  ["friends", "Friends", Users],
  ["you", "You", CircleUser],
];
const isRanked = (s: string | undefined): s is RankedSport => RANKED_SPORTS.includes(s as RankedSport);
const MODE_KEY = "bb-gameday-mode";

export function GamedayApp({ tab, sport: want, code, guest = false, mode: first, onTab, onSport }: {
  tab: GamedayTab;
  sport?: string | undefined;
  /** A friend's code, from an invite link. */
  code?: string | undefined;
  /** Here on an invite, before Rebuild is open to them: only the friend's game. */
  guest?: boolean;
  mode?: PlayMode | undefined;
  onTab: (t: GamedayTab) => void;
  onSport: (s: RankedSport) => void;
}) {
  const [app, setApp] = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { home, setup, signedIn, failed } = useHome();
  const sport: RankedSport = isRanked(want) ? want : isRanked(app.sport) ? app.sport : "nfl";
  const [mode, setModeRaw] = useState<PlayMode>(first ?? "cpu");
  useEffect(() => {
    if (first) return;
    try {
      const m = localStorage.getItem(MODE_KEY);
      if (m === "ranked" || m === "casual") setModeRaw(m);
    } catch {
      /* private mode */
    }
  }, [first]);
  const setMode = (m: PlayMode) => {
    setModeRaw(m);
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch {
      /* private mode */
    }
  };
  // Your team, level and last way of playing are on the phone, so the page fills in once we're on it.
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  const [start, setStart] = useState<Start | null>(null);
  const [room, setRoom] = useState<{ room: RoomView; resumed: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const setSport = (s: RankedSport) => {
    setApp({ sport: s });
    onSport(s);
  };
  const signIn = () => {
    rememberHere();
    void navigate({ to: "/login" });
  };
  const enter = async (go: () => Promise<RoomView>) => {
    setBusy(true);
    setError(null);
    try {
      setRoom({ room: await go(), resumed: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };
  const finish = () => {
    setRoom(null);
    setStart(null);
    void qc.invalidateQueries({ queryKey: ["gameday"] });
  };
  const cur = home?.room;
  const live = !start && !room && cur && (cur.status === "active" || (cur.status === "lobby" && cur.mode === "friend")) ? cur : null;
  const onlyFriends = guest && !home?.canMake;
  const at = onlyFriends ? "friends" : tab;

  return (
    <div className="rebuild gmd flex min-h-[100dvh] flex-col">
      <div className="sticky top-0 z-40">
        <GamedayBar switcher={!onlyFriends} />
      </div>
      <main className="mx-auto box-border w-full max-w-xl flex-1 px-3 pb-[calc(6rem+var(--safe-bottom,0px))] pt-3">
        {live && (
          <button type="button" onClick={() => setRoom({ room: live, resumed: live.status === "active" })} className="rx-cta mb-4 !justify-between !px-4 !py-3 text-left">
            <span className="min-w-0">
              <span className="block font-display text-2xl leading-none">{live.status === "active" ? "Your game is still on" : "Your friend's code is still good"}</span>
              <span className="mt-1 block truncate font-sans text-[13px] font-semibold tracking-normal">{live.status === "active" ? `Against ${live.names[1 - live.seat] ?? "Player"}. Get back in before it counts as a loss.` : `Code ${live.code}`}</span>
            </span>
            <span className="shrink-0 font-display text-xl">Go back</span>
          </button>
        )}
        {setup && signedIn && <p className="rx-note mb-4">Online and ranked aren't switched on yet. They need the next Publish in Lovable. Playing the computer works now.</p>}
        {failed && <p className="rx-note mb-4" data-tone="bad">Couldn't reach the server, so online is out for now. Playing the computer still works.</p>}
        {error && at !== "friends" && (
          <p role="alert" className="rx-note mb-4" data-tone="bad">
            {error}
          </p>
        )}
        {!here && <div className="h-[60dvh]" />}
        {here && at === "play" && <PlayTab sport={sport} setSport={setSport} mode={mode} setMode={setMode} home={home} signedIn={signedIn} onStart={(s) => (setError(null), setStart(s))} onSignIn={signIn} />}
        {here && at === "ranked" && (
          <RankedTab
            sport={sport}
            setSport={setSport}
            home={home}
            signedIn={signedIn}
            onSignIn={signIn}
            onPlay={() => {
              setMode("ranked");
              const t = app.teams[sport];
              // With no team yet, Play is where you pick one.
              if (t === undefined || !home?.canMake) onTab("play");
              else setStart({ kind: "search", sport, mode: "ranked", team: t });
            }}
          />
        )}
        {here && at === "friends" && (
          <FriendsTab
            key={code ?? ""}
            sport={sport}
            setSport={setSport}
            signedIn={signedIn}
            canMake={!!home?.canMake}
            code={code}
            busy={busy}
            error={error}
            onSignIn={signIn}
            onJoin={(c, team) => void enter(() => gamedayJoin({ data: { code: c, team } }))}
            onMake={(team, invite) =>
              void enter(async () => {
                const r = await gamedayMake({ data: { sport, team } });
                if (invite && r.status === "lobby") await gamedayInvite({ data: { id: r.id, user: invite } });
                return r;
              })
            }
          />
        )}
        {here && at === "you" && <YouTab home={home} signedIn={signedIn} onSignIn={signIn} onRank={(s) => (setSport(s), onTab("ranked"))} />}
      </main>

      {!onlyFriends && (
<SectionNav label="Gameday" value={at} items={GAMEDAY_TABS} onPick={(k) => (onTab(k), window.scrollTo({ top: 0 }))} />
      )}

      <Suspense fallback={start?.kind === "how" || start?.kind === "controls" ? null : <div className="rx-full" />}>
        {start?.kind === "search" && !room && (
          <Search
            sport={start.sport}
            mode={start.mode}
            team={start.team}
            onRoom={(r) => (setStart(null), setRoom({ room: r, resumed: false }))}
            onStop={(e) => {
              setStart(null);
              if (e) setError(e);
            }}
          />
        )}
        {start && start.kind !== "search" && <Solo start={start} onClose={() => setStart(null)} onPractice={() => setStart(app.teams[start.sport] === undefined ? null : { kind: "practice", sport: start.sport, team: app.teams[start.sport]! })} />}
        {room && (
          <Room
            key={room.room.id}
            room={room.room}
            resumed={room.resumed}
            onDone={finish}
            onAgain={(r) => {
              finish();
              const team = r.teams[r.seat] ?? 0;
              if (r.mode === "friend") onTab("friends");
              else setStart({ kind: "search", sport: r.sport, mode: r.mode, team });
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
