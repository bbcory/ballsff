/**
 * Career · Basketball world — a practice drill, a combine event or a private workout, played on the same court and with
 * the same thumbs as a game. What happens in each is lib/career/nba/world/drills.ts; this draws it, passes the buttons
 * through and hands the score back. Leaving early counts for nothing.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useMemo, useRef, useState } from "react";
import { Drill, drillIdOf } from "@/lib/career/nba/world/drills";
import { isPaused, usePause, useSideways } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import type { DrillScreenProps } from "../../slots";
import { small } from "@/components/rebuild/gameday/small";

const STEP = 1 / 60;
/** Seconds what to do stays up before a drill begins by itself (a tap begins it at once). */
const READ = 3.6;
/** And this much longer for whoever still has to turn the phone. */
const TURN = 2.4;
const upright = () => window.innerHeight > window.innerWidth;
// Practice gear: paint for the court, not app theme.
const US: CourtKit = { c: "#2b3240", c2: "#e8e6df", ab: "GYM", city: "Practice", name: "Practice" };
const THEM: CourtKit = { c: "#d8d5cc", c2: "#2b3240", ab: "STAFF", city: "Staff", name: "Staff" };
const verdict = (v: number) => (v >= 88 ? "The best anyone's done it all month." : v >= 74 ? "Sharp. They'll remember that one." : v >= 58 ? "A solid day's work." : v >= 42 ? "Some good, some to clean up." : "A rough one. It happens.");

export function HoopDrill({ id, player, onDone, onQuit }: DrillScreenProps) {
  const kind = drillIdOf(id) ?? "spot";
  // Every try is its own: new bounces, new bodies.
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 31));
  const drill = useMemo(() => new Drill(kind, player, seed, id.endsWith(":tired")), [kind, player, seed, id]);
  const [stage, setStage] = useState<"ready" | "play" | "final">("ready");
  const [n, setN] = useState(0);
  const [say, setSay] = useState(drill.say);
  const [left, setLeft] = useState<number | null>(null);
  const arrow = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const stageRef = useRef(stage);
  /** Arcade: it begins by itself once the floor is there and what to do could be read. */
  const read = useRef(0);
  stageRef.current = stage;

  const shown = useMemo<OnlineGame>(() => {
    const pad: Pad = {
      stick: (dx, dy) => drill.stick(dx, dy),
      shootDown: () => drill.down(),
      shootUp: () => drill.up(),
      pass: (to = -1) => drill.pass(to),
      dribble: (kind, lr) => drill.move(kind, lr),
      callPlay: () => undefined,
      contest: () => drill.down(),
      steal: () => drill.steal(),
      swap: () => undefined,
      take: () => undefined,
      callCover: () => undefined,
    };
    let acc = 0;
    let reps = 0;
    let said = drill.say;
    let secs: number | null = null;
    return {
      sim: drill.sim,
      team: drill.def.side,
      pad,
      kits: [US, THEM],
      quiet: true,
      gym: true,
      note: drill.def.name,
      final: () => drill.sim.final(),
      career: () => ({ ...drill.words(), cards: false }),
      frame(dt, there) {
        if (stageRef.current === "ready" && there && arcadeOn() && !isPaused() && (read.current += Math.min(dt, 0.1)) >= READ + (upright() ? TURN : 0)) {
          stageRef.current = "play";
          setStage("play");
        }
        if (stageRef.current !== "play" || isPaused()) return;
        acc += dt;
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          drill.tick();
        }
        if (acc > STEP) acc = 0;
        if (drill.say !== said) setSay((said = drill.say));
        if (drill.left !== secs) setLeft((secs = drill.left));
        if (drill.done.length !== reps) setN((reps = drill.done.length));
        if (drill.over) {
          setStage("final");
          return;
        }
        // The way to run next, and the jump test's marker: moved by hand so a frame never waits on a render.
        const a = arrow.current;
        if (a) {
          const me = drill.mine();
          const t = drill.target;
          a.style.opacity = t ? "1" : "0";
          if (t) a.style.transform = `rotate(${Math.atan2(t[0] - me.x, me.y - t[1])}rad)`;
        }
        if (bar.current) bar.current.style.opacity = drill.needle === null ? "0" : "1";
        if (needle.current && drill.needle !== null) needle.current.style.left = `${drill.needle * 100}%`;
      },
    };
  }, [drill]);

  const run = drill.kind === "cones" || drill.kind === "lane" || drill.kind === "sprint";
  const over =
    stage === "ready" ? (
      <Ready drill={drill} onStart={() => setStage("play")} onLeave={onQuit} />
    ) : stage === "final" ? (
      <div className="absolute inset-0 z-30 flex items-center justify-center bg-background/85 p-3">
        <div className="w-[min(480px,94%)] border border-border bg-background p-4 text-center">
          <div className="text-[12px] font-semibold text-muted-foreground">{drill.def.name}</div>
          <div className="font-display text-7xl leading-none tabular-nums text-primary">{drill.score()}</div>
          {/* (One shot: what became of it says more than a mark for a day's work.) */}
          <div className="mt-1 text-[14px]">{drill.kind === "last" && drill.say ? `${drill.say.t}.` : verdict(drill.score())}</div>
          <Reps drill={drill} n={n} />
          <button type="button" onClick={() => onDone(drill.score())} className="mt-4 h-12 w-full bg-primary text-sm font-semibold text-primary-foreground">
            Continue
          </button>
        </div>
      </div>
    ) : (
      <>
        {/* Over the game's scoreboard and play name: a drill has neither, only reps. The pause button stays clear. */}
        <div className="pointer-events-none absolute top-1 z-10 flex h-[46px] w-[176px] flex-col justify-center rounded-xl border border-border bg-background px-3" style={{ left: "calc(var(--side-l, 0px) + 94px)" }}>
          <Reps drill={drill} n={n} small />
        </div>
        <div className="pointer-events-none absolute top-1 z-10 flex h-[46px] min-w-[150px] flex-col items-end justify-center rounded-xl border border-border bg-background px-3" style={{ right: "calc(var(--side-r, 0px) + 6px)" }}>
          <div className="text-[13px] font-bold leading-tight">{drill.def.name}</div>
          <div className={`${small("text-[11px]")} tabular-nums text-muted-foreground`}>{Math.min(n + 1, drill.def.reps)} of {drill.def.reps}</div>
        </div>
        {left !== null && (
          <div className="pointer-events-none absolute inset-x-0 top-[58px] text-center">
            <span className={`font-display text-6xl leading-none tabular-nums drop-shadow ${left <= 2 ? "text-destructive" : "text-foreground"}`}>{left}</span>
          </div>
        )}
        {say && (
          <div key={say.n} className="pointer-events-none absolute inset-x-0 bottom-[16%] text-center">
            <span className={`nbp-pop inline-block font-display text-4xl leading-none drop-shadow ${say.good ? "text-success" : "text-foreground"}`}>{say.t}</span>
          </div>
        )}
        {run && (
          <div className="pointer-events-none absolute inset-x-0 top-[62px] flex justify-center">
            <div ref={arrow} className="opacity-0" style={{ width: 44, height: 44 }}>
              <svg viewBox="0 0 44 44" width="44" height="44" className="text-primary drop-shadow" aria-hidden>
                <path d="M22 4 L36 26 L26 23 L26 40 L18 40 L18 23 L8 26 Z" fill="currentColor" />
              </svg>
            </div>
          </div>
        )}
        {drill.kind === "vert" && (
          <div ref={bar} className="pointer-events-none absolute inset-x-0 top-[64px] flex justify-center">
            <div className="relative h-7 w-[min(340px,70%)] border-2 border-foreground/60 bg-background/80">
              <div className="absolute inset-y-0 left-[28%] right-[28%] bg-success/35" />
              <div className="absolute inset-y-0 left-[44%] right-[44%] bg-primary" />
              <div ref={needle} className="absolute -inset-y-1.5 w-1 -translate-x-1/2 bg-foreground" />
            </div>
          </div>
        )}
      </>
    );
  return <NbaPractice onClose={onQuit} online={{ ...shown, over }} />;
}

/** What to do, before it starts. (Its own piece so Leave goes through the locked screen's own menu.) */
function Ready({ drill, onStart, onLeave }: { drill: Drill; onStart: () => void; onLeave: () => void }) {
  const pause = usePause(onLeave);
  const side = useSideways();
  if (arcadeOn())
    return (
      <button type="button" onClick={onStart} className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-background/60 p-6 text-center" style={{ clipPath: "inset(56px 0 0 0)" }}>
        <span className="font-display text-5xl leading-none">{drill.def.name}</span>
        <span className="mt-3 block max-w-[42ch] text-[16px] font-semibold leading-snug">{drill.def.how}</span>
        {side && <span className="mt-3 block text-[15px] font-semibold text-primary">Turn your phone sideways.</span>}
      </button>
    );
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/75 p-3">
      <div className="w-[min(480px,94%)] border border-border bg-background p-4 text-center">
        <div className="font-display text-3xl leading-none">{drill.def.name}</div>
        <p className="mx-auto mt-2 max-w-[42ch] text-[14px] leading-snug text-muted-foreground">{drill.def.how}</p>
        {side && <p className="mx-auto mt-2 text-[14px] font-semibold">{arcadeOn() ? "Turn your phone sideways." : "Turn your phone sideways, top to the left."}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={pause} className="h-12 border border-border px-4 text-sm font-semibold">
            Leave
          </button>
          <button type="button" onClick={onStart} className="h-12 flex-1 bg-primary text-sm font-semibold text-primary-foreground">
            Start
          </button>
        </div>
      </div>
    </div>
  );
}

/** One mark a rep: how good each one was. */
function Reps({ drill, n, small }: { drill: Drill; n: number; small?: boolean }) {
  return (
    <div className={`flex flex-wrap gap-1 ${small ? "" : "mt-3 justify-center"}`} aria-label={`${n} of ${drill.def.reps} done`}>
      {Array.from({ length: drill.def.reps }, (_, i) => {
        const v = drill.done[i];
        return <span key={i} className={`h-2 ${drill.def.reps > 12 ? "w-[7px]" : "w-[10px]"} ${v === undefined ? "bg-muted" : v >= 0.75 ? "bg-primary" : v >= 0.5 ? "bg-success" : "bg-destructive/70"}`} />;
      })}
    </div>
  );
}
