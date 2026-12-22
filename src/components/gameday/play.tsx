/** Gameday, Play: two sides, three ways to play, one button. */
import { useState } from "react";
import { BookOpen, ChevronRight, Dumbbell, Settings2, Shuffle } from "lucide-react";
import { LEVELS as BALL_LEVELS, SidesPicker, useJumpPrefs } from "@/components/rebuild/gameday/prefs";
import { LEVELS as HOOP_LEVELS, useHoopPrefs } from "@/components/rebuild/nba/gameday/prefs";
import { useApp } from "@/components/rebuild/app/use-app";
import { powerOf, TEAM_POWER } from "@/lib/gameday/power";
import { POINTS_PER, ratingMove, START, type RankedSport } from "@/lib/gameday/ranked";
import type { HomeView } from "@/lib/gameday/core.server";
import { Pennant } from "./pennant";
import { PointsBar, Sheet, Side, SportSwitch, TeamPicker, teamOf } from "./parts";

export type PlayMode = "cpu" | "casual" | "ranked";
export type Start =
  | { kind: "cpu"; sport: RankedSport; team: number; foe: number }
  | { kind: "search"; sport: RankedSport; mode: "casual" | "ranked"; team: number }
  | { kind: "practice"; sport: RankedSport; team: number }
  | { kind: "how"; sport: RankedSport }
  | { kind: "controls"; sport: RankedSport };

const MODES: [PlayMode, string][] = [
  ["cpu", "Computer"],
  ["casual", "Online"],
  ["ranked", "Ranked"],
];
const anyFoe = (sport: RankedSport, not: number | undefined) => {
  const all = TEAM_POWER[sport].map((_, i) => i).filter((i) => i !== not);
  return all[Math.floor(Math.random() * all.length)]!;
};
const average = (sport: RankedSport) => TEAM_POWER[sport].reduce((a, b) => a + b, 0) / TEAM_POWER[sport].length;

export function PlayTab({ sport, setSport, mode, setMode, home, signedIn, onStart, onSignIn }: { sport: RankedSport; setSport: (s: RankedSport) => void; mode: PlayMode; setMode: (m: PlayMode) => void; home: HomeView | null; signedIn: boolean; onStart: (s: Start) => void; onSignIn: () => void }) {
  const [app, setApp] = useApp();
  const team = app.teams[sport];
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
      <h1 className="gmd-word">Gameday</h1>
      <SportSwitch sport={sport} onPick={setSport} />

      <div className="gmd-face mt-3">
        {mode === "cpu" ? (
          <Side sport={sport} team={foe} top line={`Computer, ${powerOf(sport, foe)} overall`} onClick={() => setSheet("foe")} />
        ) : (
          <Side sport={sport} team={null} top line={mode === "ranked" && rank?.rank ? `Someone near ${rank.rank.name}` : "Whoever is next"} />
        )}
        <Side sport={sport} team={team} line={team === undefined ? "Used in every mode" : `You, ${powerOf(sport, team)} overall`} onClick={() => setSheet("team")} />
        {mode === "cpu" && (
          <button type="button" aria-label="Random opponent" onClick={() => setFoes({ ...foes, [sport]: anyFoe(sport, team) })} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center bg-background/45 text-foreground">
            <Shuffle className="h-5 w-5" />
          </button>
        )}
      </div>

      <div role="group" aria-label="Who you play" className="mt-3 grid grid-cols-3 border-b-2 border-border">
        {MODES.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={k === mode} onClick={() => setMode(k)} className={`-mb-0.5 h-12 border-b-4 font-display text-xl ${k === mode ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}>
            {label}
          </button>
        ))}
      </div>

      <div className="min-h-[7.6rem] py-3">
        {mode === "cpu" && (sport === "nfl" ? <BallSetup /> : <HoopSetup />)}
        {mode === "casual" && <p className="text-[15px] leading-snug">A real person, both phones at once. {sport === "nfl" ? "Three drives each." : "Four 4-minute quarters."} It doesn't touch your rank.</p>}
        {mode === "ranked" && <RankedNote sport={sport} team={team} home={home} />}
      </div>

      <button type="button" disabled={blocked} onClick={start} className="gmd-cta">
        {cta}
      </button>
      {blocked && <p className="mt-2 text-center text-[13px] text-muted-foreground">{home ? "Online play isn't open to everyone yet. You can still join a friend's game with their code." : "Connecting…"}</p>}

      <ul className="mt-6 divide-y divide-border border-y border-border">
        {(
          [
            [Dumbbell, sport === "nfl" ? "Practice field" : "Practice court", "Nothing counts", () => need((t) => onStart({ kind: "practice", sport, team: t }))],
            [BookOpen, "How to play", sport === "nfl" ? "Throwing, running, defense, kicks" : "Shooting, passing, defense", () => onStart({ kind: "how", sport })],
            [Settings2, "Controls", "Camera, sound, difficulty", () => onStart({ kind: "controls", sport })],
          ] as const
        ).map(([Icon, name, note, go]) => (
          <li key={name}>
            <button type="button" onClick={go} className="flex min-h-14 w-full items-center gap-3 text-left">
              <Icon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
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

function Seg<T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1.5">
      {options.map((o) => (
        <button key={String(o.v)} type="button" aria-pressed={o.v === value} onClick={() => onPick(o.v)} className={`h-11 text-sm font-semibold ${o.v === value ? "bg-foreground text-background" : "bg-surface-2 text-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
function BallSetup() {
  const [p, set] = useJumpPrefs();
  return (
    <div className="grid gap-2">
      <Seg label="Difficulty" value={p.level ?? "pro"} options={BALL_LEVELS} onPick={(level) => set({ level })} />
      <SidesPicker value={p.sides} onChange={(sides) => set({ sides })} />
    </div>
  );
}
function HoopSetup() {
  const [p, set] = useHoopPrefs();
  return (
    <div className="grid gap-2">
      <Seg label="Difficulty" value={p.level} options={HOOP_LEVELS} onPick={(level) => set({ level })} />
      <Seg label="Quarter length" value={p.quarter} options={([3, 4, 5] as const).map((v) => ({ v, label: `${v}-minute quarters` }))} onPick={(quarter) => set({ quarter })} />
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
      <Pennant rank={r?.rank ?? null} size={54} className="shrink-0" />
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
