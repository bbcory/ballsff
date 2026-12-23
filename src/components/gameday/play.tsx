/** Gameday, Play: two sides, three ways to play, one button. */
import { useEffect, useState } from "react";
import { BookOpen, ChevronRight, Dumbbell, Settings2, Shuffle } from "lucide-react";
import { LEVELS as BALL_LEVELS, SidesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { LEVELS as HOOP_LEVELS, useHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import { useApp } from "@/components/rebuild/app/use-app";
import { powerOf, TEAM_POWER } from "@/lib/gameday/power";
import { POINTS_PER, ratingMove, START, type RankedSport } from "@/lib/gameday/ranked";
import type { HomeView } from "@/lib/gameday/core.server";
import { Pills, Word } from "@/components/rebuild/app/stage";
import { Duel, PointsBar, Sheet, SportSwitch, TeamPicker, teamOf } from "./parts";
import { RankMark } from "./rank-mark";

export type PlayMode = "cpu" | "casual" | "ranked";
export type Start =
  | { kind: "cpu"; sport: RankedSport; team: number; foe: number }
  | { kind: "search"; sport: RankedSport; mode: "casual" | "ranked"; team: number }
  | { kind: "practice"; sport: RankedSport; team: number }
  | { kind: "how"; sport: RankedSport }
  | { kind: "controls"; sport: RankedSport };

const MODES: { v: PlayMode; label: string }[] = [
  { v: "cpu", label: "Computer" },
  { v: "casual", label: "Online" },
  { v: "ranked", label: "Ranked" },
];
let built = false;
const anyFoe = (sport: RankedSport, not: number | undefined) => {
  const all = TEAM_POWER[sport].map((_, i) => i).filter((i) => i !== not);
  return all[Math.floor(Math.random() * all.length)]!;
};
const average = (sport: RankedSport) => TEAM_POWER[sport].reduce((a, b) => a + b, 0) / TEAM_POWER[sport].length;

export function PlayTab({ sport, setSport, mode, setMode, home, signedIn, onStart, onSignIn }: { sport: RankedSport; setSport: (s: RankedSport) => void; mode: PlayMode; setMode: (m: PlayMode) => void; home: HomeView | null; signedIn: boolean; onStart: (s: Start) => void; onSignIn: () => void }) {
  const [app, setApp] = useApp();
  const team = app.teams[sport];
  // The letters are set down once a visit.
  const [build] = useState(() => !built);
  useEffect(() => void (built = true), []);
  const [foes, setFoes] = useState<Partial<Record<RankedSport, number>>>({});
  const [roll] = useState(() => ({ nfl: anyFoe("nfl", app.teams.nfl), nba: anyFoe("nba", app.teams.nba) }));
  const foe = foes[sport] ?? roll[sport];
  const [sheet, setSheet] = useState<"team" | "foe" | null>(null);
  /** What to do once a team is picked. */
  const [then, setThen] = useState<((team: number) => void) | null>(null);
  const need = (go: (team: number) => void) => {
    if (team !== undefined) return go(team);
    setThen(() => go);
    setSheet("team");
  };
  const rank = home?.ranks[sport];
  const start = () => {
    if (mode !== "cpu" && !signedIn) return onSignIn();
    need((t) => onStart(mode === "cpu" ? { kind: "cpu", sport, team: t, foe: foe === t ? anyFoe(sport, t) : foe } : { kind: "search", sport, mode, team: t }));
  };
  const cta = mode === "cpu" ? (sport === "nba" ? "Tip off" : "Kick off") : !signedIn ? "Sign in to play" : mode === "casual" ? "Find a game" : rank?.rank ? "Find a ranked game" : "Play a placement game";
  const blocked = mode !== "cpu" && signedIn && !home?.canMake;

  return (
    <>
      <Duel
        sport={sport}
        head={
          <h1>
            <Word text="Gameday" build={build} />
          </h1>
        }
        me={{ team, who: team === undefined ? "Pick your team" : undefined, line: team === undefined ? "Yours in every mode" : `You, ${powerOf(sport, team)} overall`, onClick: () => setSheet("team") }}
        foe={
          mode === "cpu"
            ? { team: foe, line: `Computer, ${powerOf(sport, foe)} overall`, onClick: () => setSheet("foe") }
            : { team: null, who: "Opponent", line: mode === "ranked" && rank?.rank ? `Someone near ${rank.rank.name}` : mode === "ranked" ? "Someone near your level" : "Whoever is next" }
        }
        mid={
          mode === "cpu" && (
            <button type="button" aria-label="Random opponent" onClick={() => setFoes({ ...foes, [sport]: anyFoe(sport, team) })} className="rx-mid">
              <Shuffle className="h-5 w-5" />
            </button>
          )
        }
      />

      <div className="mt-4 flex items-center justify-between gap-3">
        <SportSwitch sport={sport} onPick={setSport} />
        {mode === "ranked" && home?.season && <span className="text-[13px] font-semibold text-muted-foreground">{home.season.daysLeft} days left</span>}
      </div>
      <div className="mt-1.5">
        <Pills label="Who you play" big value={mode} options={MODES} onPick={setMode} />
      </div>

      <div className="min-h-[7.4rem] py-3.5">
        {mode === "cpu" && (sport === "nfl" ? <BallSetup /> : <HoopSetup />)}
        {mode === "casual" && <p className="px-1 text-[15px] leading-snug text-muted-foreground"><span className="text-foreground">A real person, both phones at once.</span> {sport === "nfl" ? "Three drives each." : "Four 4-minute quarters."} It doesn't touch your rank.</p>}
        {mode === "ranked" && <RankedNote sport={sport} team={team} home={home} />}
      </div>

      <button type="button" disabled={blocked} onClick={start} className="rx-cta">
        {cta}
      </button>
      {blocked && <p className="mt-2 text-center text-[13px] text-muted-foreground">{home ? "Online play isn't open to everyone yet. You can still join a friend's game with their code." : "Connecting…"}</p>}

      <ul className="rx-panel rx-rows mt-6">
        {(
          [
            [Dumbbell, sport === "nfl" ? "Practice field" : "Practice court", "Nothing counts", () => need((t) => onStart({ kind: "practice", sport, team: t }))],
            [BookOpen, "How to play", sport === "nfl" ? "Throwing, running, defense, kicks" : "Shooting, passing, defense", () => onStart({ kind: "how", sport })],
            [Settings2, "Controls", "Camera, sound, difficulty", () => onStart({ kind: "controls", sport })],
          ] as const
        ).map(([Icon, name, note, go]) => (
          <li key={name}>
            <button type="button" onClick={go} className="rx-row">
              <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              <span className="shrink-0 text-[15px] font-semibold">{name}</span>
              <span className="min-w-0 flex-1 truncate text-right text-[13px] text-muted-foreground">{note}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </button>
          </li>
        ))}
      </ul>

      {sheet && (
        <Sheet title={sheet === "team" ? "Your team" : "Play against"} onClose={() => (setSheet(null), setThen(null))}>
          <TeamPicker
            sport={sport}
            value={sheet === "team" ? team : foe}
            skip={sheet === "foe" ? team : undefined}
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

function BallSetup() {
  const [p, set] = useJumpPrefs();
  return (
    <div className="grid gap-2">
      <Pills label="Difficulty" value={p.level ?? "pro"} options={BALL_LEVELS} onPick={(level) => set({ level })} />
      <SidesPicker value={p.sides} onChange={(sides) => set({ sides })} />
    </div>
  );
}
function HoopSetup() {
  const [p, set] = useHoopPrefs();
  return (
    <div className="grid gap-2">
      <Pills label="Difficulty" value={p.level} options={HOOP_LEVELS} onPick={(level) => set({ level })} />
      <Pills label="Quarter length" value={p.quarter} options={([3, 4, 5] as const).map((v) => ({ v, label: `${v}-min quarters` }))} onPick={(quarter) => set({ quarter })} />
    </div>
  );
}

function RankedNote({ sport, team, home }: { sport: RankedSport; team: number | undefined; home: HomeView | null }) {
  const r = home?.ranks[sport];
  const nick = teamOf(sport, team)?.nick;
  // What this team is worth: against someone at your own rank with a middling team.
  const me = { rating: r?.rating ?? START, power: team === undefined ? average(sport) : powerOf(sport, team) };
  const them = { rating: me.rating, power: average(sport) };
  const [up, down] = [ratingMove(me, them, 1, false), ratingMove(me, them, 0, false)].map((n) => Math.abs(n) * POINTS_PER);
  return (
    <div className="flex items-center gap-4">
      <RankMark rank={r?.rank ?? null} size={84} className="-my-2 -ml-1" />
      <div className="min-w-0 flex-1">
        {r?.rank ? (
          <>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl leading-none">{r.rank.name}</span>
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
          <p className="text-[15px] leading-snug">
            {r ? `${r.left === r.need ? `Win or lose, ${r.need} placement games` : `${r.left} more placement ${r.left === 1 ? "game" : "games"}`} set your rank.` : "Five placement games set your rank."} Any team is allowed. Winning with a weaker one earns more.
          </p>
        )}
      </div>
    </div>
  );
}
