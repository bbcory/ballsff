/**
 * Gameday: play the games yourself, against the computer or a real person, casual or ranked. It lives
 * next to Franchise inside Rebuild and shares its look. The screens are rebuild/app/hub.tsx; this is what runs under them.
 */
import { gameBack, gameStart } from "@/components/rebuild/start";
import { leaveFirstPlay } from "@/lib/rebuild/first-play";
import { soloStart } from "@/components/rebuild/start/plain";
import { teamOf } from "./parts";
import { said } from "@/lib/shown-toasts";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useApp } from "@/components/rebuild/app/use-app";
import type { RoomView } from "@/lib/gameday/core.server";
import { gamedayInvite, gamedayJoin, gamedayMake } from "@/lib/gameday/gameday.functions";
import { RANKED_SPORTS, type RankedSport } from "@/lib/gameday/ranked";
import { rememberHere } from "@/lib/growth";
import { useHome } from "./data";
import type { PlayMode, Start } from "./play";

const Search = lazy(() => import("./live").then((m) => ({ default: m.Search })));
const Room = lazy(() => import("./live").then((m) => ({ default: m.Room })));
const Solo = lazy(() => import("./solo").then((m) => ({ default: m.Solo })));

const isRanked = (s: string | undefined): s is RankedSport => RANKED_SPORTS.includes(s as RankedSport);
const MODE_KEY = "bb-gameday-mode";

/** Everything Gameday needs whichever screen you start from: your ranks, the way in and out of games, and the screens over the top. */
export function useGameday({ sport: want, onSport, onTab }: { sport?: string | undefined; onSport: (s: RankedSport) => void; onTab: (t: "gameday" | "friend") => void }) {
  const [app, setApp] = useApp();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { home, setup, signedIn, failed } = useHome();
  const sport: RankedSport = isRanked(want) ? want : isRanked(app.sport) ? app.sport : "nfl";
  const [mode, setModeRaw] = useState<PlayMode>("cpu");
  useEffect(() => {
    try {
      const m = localStorage.getItem(MODE_KEY);
      if (m === "ranked" || m === "casual" || m === "friend") setModeRaw(m);
    } catch {
      /* private mode */
    }
  }, []);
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
      setError(e instanceof Error ? (said(e.message) as string) : "Something went wrong. Try again.");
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

  /** What you'd want to know before anything else: a game still on, or what isn't working. */
  const notices = (
    <>
        {live && (
          <button type="button" onClick={() => setRoom({ room: live, resumed: live.status === "active" })} className="rx-cta mb-3 !justify-between !px-4 !py-3 text-left">
            <span className="min-w-0">
              <span className="block text-[17px] font-bold leading-tight">{live.status === "active" ? "Your game is still on" : "Your friend's code is still good"}</span>
              <span className="mt-1 block truncate font-sans text-[13px] font-semibold tracking-normal">{live.status === "active" ? `Against ${live.names[1 - live.seat] ?? "Player"}. Get back in before it counts as a loss.` : `Code ${live.code}`}</span>
            </span>
            <span className="shrink-0 text-[15px] font-bold">Go back</span>
          </button>
        )}
        {setup && signedIn && <p className="rx-note mb-3">Online and ranked aren't switched on yet. Playing the computer works now.</p>}
        {failed && <p className="rx-note mb-3" data-tone="bad">Couldn't reach the server, so online is out for now. Playing the computer still works.</p>}
        {error && (
          <p role="alert" className="rx-note mb-3" data-tone="bad">
            {error}
          </p>
        )}
    </>
  );
  const overlays = (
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
        {start && start.kind !== "search" && <Solo start={start} onClose={() => (leaveFirstPlay(), gameBack(() => setStart(null)))} onPractice={() => {
              const team = app.teams[start.sport];
              if (team === undefined) return setStart(null);
              gameStart(soloStart(start.sport, { ...teamOf(start.sport, team)!, name: teamOf(start.sport, team)!.nick }, "Practice"), () => setStart({ kind: "practice", sport: start.sport, team }));
            }} />}
        {room && (
          <Room
            key={room.room.id}
            room={room.room}
            resumed={room.resumed}
            onDone={finish}
            onAgain={(r) => {
              finish();
              const team = r.teams[r.seat] ?? 0;
              if (r.mode === "friend") onTab("friend");
              else setStart({ kind: "search", sport: r.sport, mode: r.mode, team });
            }}
          />
        )}
      </Suspense>
  );
  const join = (c: string, team: number) => void enter(() => gamedayJoin({ data: { code: c, team, can: ["pass"] } }));
  const make = (team: number, invite?: string) =>
    void enter(async () => {
      const r = await gamedayMake({ data: { sport, team, can: ["pass"] } });
      if (invite && r.status === "lobby") await gamedayInvite({ data: { id: r.id, user: invite } });
      return r;
    });
  return { here, home, signedIn, sport, setSport, mode, setMode, busy, error, begin: (s: Start) => (setError(null), setStart(s)), signIn, join, make, notices, overlays };
}
export type Gameday = ReturnType<typeof useGameday>;
