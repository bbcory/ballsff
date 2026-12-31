/** Gameday, Play: two sides, three ways to play, one button. */
import { useEffect, useState, type ReactNode } from "react";
import { BookOpen, ChevronRight, Dumbbell, Settings2, Shuffle, SlidersHorizontal, Timer, Trees } from "lucide-react";
import { LEVELS as BALL_LEVELS, SidesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { LEVELS as HOOP_LEVELS, useHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import { useApp } from "@/components/rebuild/app/use-app";
import { powerOf, TEAM_POWER } from "@/lib/gameday/power";
import { POINTS_PER, ratingMove, START, type RankedSport } from "@/lib/gameday/ranked";
import type { HomeView } from "@/lib/gameday/core.server";
import { haptic } from "@/lib/haptics";
import type { Gameday } from "./app";
import { Pills } from "@/components/rebuild/app/stage";
import { gameStart } from "@/components/rebuild/start";
import { soloStart } from "@/components/rebuild/start/plain";
import { footballTips, hoopTips } from "@/components/rebuild/gameday/loading-tip";
import { footFriendsOn } from "@/lib/park/net/foot-on";
import { twoFriendsOn } from "@/lib/park/net/two-on";
import { cageTwoOn } from "@/lib/park/net/cage-two";
import { twoOn } from "@/lib/park/football/two/on";
import { dropInvite, invited, INVITE_SHUT } from "@/lib/park/net/invite";
import { cityInvited } from "@/lib/city/friends-invite";
import { CITY_FRIENDS } from "@/lib/park/net/city-friends-switch";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { drillOn } from "@/lib/rebuild/drill";
import { lastShotOn } from "@/lib/rebuild/nba/last-shot";
import { armFirstPlay } from "@/lib/rebuild/first-play";
import { startsSeen } from "@/components/rebuild/start/plan";
import { Duel, nextTeam, PointsBar, Sheet, TeamPicker, teamOf } from "./parts";
import { RankMark } from "./rank-mark";
import "./poster-gameday.css";

export type PlayMode = "cpu" | "casual" | "ranked" | "friend";
export type Start =
  | { kind: "cpu"; sport: RankedSport; team: number; foe: number }
  | { kind: "search"; sport: RankedSport; mode: "casual" | "ranked"; team: number }
  | { kind: "practice"; sport: RankedSport; team: number }
  | { kind: "drill"; sport: RankedSport; team: number }
  | { kind: "how"; sport: RankedSport }
  | { kind: "controls"; sport: RankedSport }
  /** Park, early: only where the arcade look is on (the site admin). */
  | { kind: "park"; sport: RankedSport };

const MODES: { v: PlayMode; label: string }[] = [
  { v: "cpu", label: "Computer" },
  { v: "casual", label: "Online" },
  { v: "ranked", label: "Ranked" },
  { v: "friend", label: "Friend" },
];
const anyFoe = (sport: RankedSport, not: number | undefined) => {
  const all = TEAM_POWER[sport].map((_, i) => i).filter((i) => i !== not);
  return all[Math.floor(Math.random() * all.length)]!;
};
const average = (sport: RankedSport) => TEAM_POWER[sport].reduce((a, b) => a + b, 0) / TEAM_POWER[sport].length;

const SWIPED = "bb-gameday-swiped";

/** Two sides, who you play, one button. Everything fits on the screen; the settings are a tap away. */
export function PlayTab({ g, onFriend, onRank }: { /** Your rank and the standings. */ onRank: () => void; g: Gameday; onFriend: () => void }) {
  const { sport, mode, setMode, home, signedIn, begin: onStart, signIn: onSignIn } = g;
  const [app, setApp] = useApp();
  const team = app.teams[sport];
  const [foes, setFoes] = useState<Partial<Record<RankedSport, number>>>({});
  const [roll] = useState(() => ({ nfl: anyFoe("nfl", app.teams.nfl), nba: anyFoe("nba", app.teams.nba) }));
  const foe = foes[sport] ?? roll[sport];
  const [sheet, setSheet] = useState<"team" | "foe" | "set" | null>(null);
  const [park, setPark] = useState(false);
  useEffect(() => setPark(arcadeOn()), []);
  const [drill, setDrill] = useState(false);
  useEffect(() => setDrill(sport === "nfl" ? drillOn() : lastShotOn()), [sport]);
  // Somebody's very first game (new look): two teams stand there already, one tap plays. Nothing is saved until he plays.
  const [looked, setLooked] = useState(false);
  useEffect(() => setLooked(arcadeOn()), []);
  // (Read again at each draw: back from his first game, he is not new any more.)
  const newcomer = looked && startsSeen() === 0;
  const [picked] = useState(() => ({ nfl: anyFoe("nfl", roll.nfl), nba: anyFoe("nba", roll.nba) }));
  const mine = team ?? (newcomer && mode === "cpu" && picked[sport] !== foe ? picked[sport] : undefined);
  // (Park online's: opened from a friend's invitation, straight to that game's Park. Where it isn't open for him, one line here.)
  const [shut, setShut] = useState(false);
  useEffect(() => {
    // (An invitation to the City: to Park, which walks him onto their street.)
    if (CITY_FRIENDS.on && arcadeOn() && cityInvited()) return onStart({ kind: "park", sport: "nba" });
    const i = invited();
    if (!i) return;
    // (TWO ON TWO together has its own switch: lib/park/net/two-on.ts.)
    if (arcadeOn() && (i.game === "hoops" ? !i.one || cageTwoOn() : (i.two ? twoOn() && twoFriendsOn() : footFriendsOn()))) onStart({ kind: "park", sport: i.game === "foot" ? "nfl" : "nba" });
    else (dropInvite(), setShut(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** What to do once a team is picked. */
  const [then, setThen] = useState<((team: number) => void) | null>(null);
  // Said once, until the first swipe.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    try {
      setHint(!localStorage.getItem(SWIPED));
    } catch {
      /* private mode */
    }
  }, []);
  const swiped = () => {
    if (!hint) return;
    setHint(false);
    try {
      localStorage.setItem(SWIPED, "1");
    } catch {
      /* private mode */
    }
  };
  const need = (go: (team: number) => void) => {
    if (mine !== undefined) {
      if (team === undefined) setApp({ teams: { ...app.teams, [sport]: mine } });
      return go(mine);
    }
    setThen(() => go);
    setSheet("team");
  };
  const rank = home?.ranks[sport];
  const start = () => {
    if (mode === "friend") return onFriend();
    if (mode !== "cpu" && !signedIn) return onSignIn();
    need((t) => {
      if (mode !== "cpu") return onStart({ kind: "search", sport, mode, team: t });
      const f = foe === t ? anyFoe(sport, t) : foe, side = (i: number, who: string) => ({ ...teamOf(sport, i)!, name: teamOf(sport, i)!.nick, line: `${who}, ${powerOf(sport, i)} overall` });
      // (His very first game: the first play waits for him.)
      armFirstPlay(newcomer);
      gameStart({ sport, a: side(f, "Computer"), b: side(t, "You"), tips: sport === "nfl" ? footballTips({ job: null, two: false }) : hoopTips({ men: 5, park: false, swipes: false }) }, () => onStart({ kind: "cpu", sport, team: t, foe: f }));
    });
  };
  const cta = mode === "friend" ? "Invite or join a friend" : mode === "cpu" ? (sport === "nba" ? "Tip off" : "Kick off") : !signedIn ? "Sign in to play" : mode === "casual" ? "Find a game" : rank?.rank ? "Find a ranked game" : "Play a placement game";
  const blocked = (mode === "casual" || mode === "ranked") && signedIn && !home?.canMake;

  return (
    <>
      <h1 className="sr-only">Gameday</h1>
      <Duel
        sport={sport}
        me={{
          team: mine,
          who: mine === undefined ? "Pick your team" : undefined,
          line: mine === undefined ? "Yours in every mode" : `You, ${powerOf(sport, mine)} overall`,
          onClick: () => setSheet("team"),
          onSwipe: (by) => {
            swiped();
            setApp({ teams: { ...app.teams, [sport]: nextTeam(sport, mine, by) } });
          },
        }}
        foe={
          mode === "cpu"
            ? {
                team: foe,
                line: `Computer, ${powerOf(sport, foe)} overall`,
                onClick: () => setSheet("foe"),
                onSwipe: (by) => {
                  swiped();
                  setFoes({ ...foes, [sport]: nextTeam(sport, foe, by, mine) });
                },
              }
            : { team: null, who: mode === "friend" ? "Your friend" : "Opponent", line: mode === "friend" ? "They pick their team" : mode === "ranked" && rank?.rank ? `Someone near ${rank.rank.name}` : mode === "ranked" ? "Someone near your level" : "Whoever is next" }
        }
        mid={
          mode === "cpu" && (
            <button type="button" aria-label="Random opponent" onClick={() => (haptic("light"), setFoes({ ...foes, [sport]: anyFoe(sport, mine) }))} className="rx-mid">
              <Shuffle className="h-5 w-5" />
            </button>
          )
        }
      />

      <div className="rx-play-foot">
        {shut && <p role="status" className="rx-line">{INVITE_SHUT}</p>}
        {hint && <p className="rx-swipe-hint -mt-1 text-center text-[12px] text-muted-foreground">Swipe a {sport === "nfl" ? "helmet" : "ball"} to change teams, or tap it for all of them.</p>}
        <Pills label="Who you play" big value={mode} options={MODES} onPick={(m) => (haptic("light"), setMode(m))} />
        {/* (New look: the line is made again as the sheet shuts, so it reads what was just picked.) */}
        {mode === "cpu" && (sport === "nfl" ? <BallLine key={String(arcadeOn() && sheet === "set")} onOpen={() => setSheet("set")} /> : <HoopLine key={String(arcadeOn() && sheet === "set")} onOpen={() => setSheet("set")} />)}
        {mode === "casual" && <p className="rx-line">{sport === "nfl" ? "Three drives each" : "Four 4-minute quarters"}, both phones at once. It doesn't touch your rank.</p>}
        {mode === "friend" && <p className="rx-line">Someone you know, both phones at once. Send an invite or use their code.</p>}
        {mode === "ranked" && <RankedNote sport={sport} team={team} home={home} onOpen={onRank} />}
        {newcomer && mode === "cpu" && mine !== undefined ? (
          <div className="flex gap-2">
            <button type="button" onClick={start} className="rx-cta">
              {cta}
            </button>
            <button type="button" onClick={() => setSheet("team")} className="min-h-11 shrink-0 rounded-2xl border border-border bg-surface px-4 text-[15px] font-bold">
              Change teams
            </button>
          </div>
        ) : (
          <button type="button" disabled={blocked} onClick={start} className="rx-cta">
            {cta}
          </button>
        )}
        {park && (
          <button type="button" onClick={() => onStart({ kind: "park", sport })} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl border border-border bg-surface text-[15px] font-bold">
            <Trees className="h-[1.1rem] w-[1.1rem] text-primary" aria-hidden />
            {/* ("Only you" stops being true the day football's door for friends opens: both come with the one switch.) */}
            Park: {sport === "nba" ? "3 on 3" : "5 on 5"} {footFriendsOn() ? "(early)" : "(early, only you)"}
          </button>
        )}
        {blocked ? (
          <p className="text-center text-[13px] text-muted-foreground">{home ? "Online play isn't open to everyone yet. You can still join a friend's game with their code." : "Connecting"}</p>
        ) : (
          <div className="rx-quiet" data-four={drill ? "" : undefined}>
            {(
              [
                [Dumbbell, "Practice", () => need((t) => gameStart(soloStart(sport, { ...teamOf(sport, t)!, name: teamOf(sport, t)!.nick }, "Practice"), () => onStart({ kind: "practice", sport, team: t })))],
                ...(drill ? [[Timer, sport === "nfl" ? "Two-minute drill" : "Last shot", () => need((t: number) => gameStart(soloStart(sport, { ...teamOf(sport, t)!, name: teamOf(sport, t)!.nick }, sport === "nfl" ? "Two-minute drill" : "Last shot"), () => onStart({ kind: "drill", sport, team: t })))] as const] : []),
                [BookOpen, "How to play", () => onStart({ kind: "how", sport })],
                [Settings2, "Controls", () => onStart({ kind: "controls", sport })],
              ] as const
            ).map(([Icon, name, go]) => (
              <button key={name} type="button" onClick={go}>
                <Icon className="h-[1.05rem] w-[1.05rem]" aria-hidden />
                {name}
              </button>
            ))}
          </div>
        )}
      </div>

      {sheet === "set" && (
        <Sheet title="This game" onClose={() => setSheet(null)}>
          {sport === "nfl" ? <BallSetup /> : <HoopSetup />}
        </Sheet>
      )}
      {(sheet === "team" || sheet === "foe") && (
        <Sheet title={sheet === "team" ? "Your team" : "Play against"} onClose={() => (setSheet(null), setThen(null))}>
          <TeamPicker
            sport={sport}
            value={sheet === "team" ? mine : foe}
            skip={sheet === "foe" ? mine : undefined}
            onPick={(i) => {
              setSheet(null);
              if (sheet === "foe") return setFoes({ ...foes, [sport]: i });
              setApp({ teams: { ...app.teams, [sport]: i } });
              const go = then;
              setThen(null);
              go?.(i);
            }}
          />
        </Sheet>
      )}
    </>
  );
}

/** What the game is set to, in a line. Tap to change it. */
function SetLine({ children, onOpen }: { children: ReactNode; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="rx-setline">
      <SlidersHorizontal className="h-[1.1rem] w-[1.1rem] shrink-0 opacity-60" aria-hidden />
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <span className="shrink-0 text-primary">Change</span>
    </button>
  );
}
function BallLine({ onOpen }: { onOpen: () => void }) {
  const [p] = useJumpPrefs();
  const level = BALL_LEVELS.find((l) => l.v === (p.level ?? "pro"))?.label ?? "Pro";
  return <SetLine onOpen={onOpen}>{level}, {p.sides === "offense" ? "offense only" : p.sides === "defense" ? "defense only" : "offense and defense"}</SetLine>;
}
function HoopLine({ onOpen }: { onOpen: () => void }) {
  const [p] = useHoopPrefs();
  return <SetLine onOpen={onOpen}>{HOOP_LEVELS.find((l) => l.v === p.level)?.label ?? "Pro"}, {p.quarter}-minute quarters</SetLine>;
}
function BallSetup() {
  const [p, set] = useJumpPrefs();
  return (
    <div className="grid gap-2">
      <h3 className="rx-set-h">Difficulty</h3>
      <Pills label="Difficulty" value={p.level ?? "pro"} options={BALL_LEVELS} onPick={(level) => set({ level })} />
      <h3 className="rx-set-h mt-3">What you play</h3>
      <SidesPicker value={p.sides} onChange={(sides) => set({ sides })} />
    </div>
  );
}
function HoopSetup() {
  const [p, set] = useHoopPrefs();
  return (
    <div className="grid gap-2">
      <h3 className="rx-set-h">Difficulty</h3>
      <Pills label="Difficulty" value={p.level} options={HOOP_LEVELS} onPick={(level) => set({ level })} />
      <h3 className="rx-set-h mt-3">Quarter length</h3>
      <Pills label="Quarter length" value={p.quarter} options={([3, 4, 5] as const).map((v) => ({ v, label: `${v} minutes` }))} onPick={(quarter) => set({ quarter })} />
    </div>
  );
}

function RankedNote({ sport, team, home, onOpen }: { onOpen: () => void; sport: RankedSport; team: number | undefined; home: HomeView | null }) {
  const r = home?.ranks[sport];
  const nick = teamOf(sport, team)?.nick;
  // What this team is worth: against someone at your own rank with a middling team.
  const me = { rating: r?.rating ?? START, power: team === undefined ? average(sport) : powerOf(sport, team) };
  const them = { rating: me.rating, power: average(sport) };
  const [up, down] = [ratingMove(me, them, 1, false), ratingMove(me, them, 0, false)].map((n) => Math.abs(n) * POINTS_PER);
  return (
    <button type="button" onClick={onOpen} aria-label="Your rank and the standings" className="flex w-full items-center gap-3 text-left">
      <RankMark rank={r?.rank ?? null} size={66} />
      <div className="min-w-0 flex-1">
        {r?.rank ? (
          <>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-[1.35rem] leading-none">{r.rank.name}</span>
              <span className="text-[13px] font-semibold tabular-nums text-muted-foreground">{r.rank.points}{r.rank.tier === "elite" ? " points" : " / 100"}</span>
            </div>
            <div className="mt-2">
              <PointsBar rating={r.rating} />
            </div>
            <p className="mt-2 text-[13px] leading-snug text-muted-foreground">
              {nick ? `With the ${nick}, a win is about +${up} and a loss about -${down}.` : "Weaker teams win more points and lose fewer."}
            </p>
          </>
        ) : (
          <p className="text-[14px] leading-snug text-muted-foreground">
            {r ? `${r.left === r.need ? `Win or lose, ${r.need} placement games` : `${r.left} more placement ${r.left === 1 ? "game" : "games"}`} set your rank.` : "Five placement games set your rank."} Any team is allowed. Winning with a weaker one earns more.
          </p>
        )}
      </div>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
    </button>
  );
}
