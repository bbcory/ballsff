/**
 * Jump In — the heads-up display around the field: the score bug, the practice
 * bar, and the little play diagrams on the call sheet.
 */
import { usePause } from "./sideways";
import type { ReactNode } from "react";
import { Settings, X } from "lucide-react";
import { ALIGN, FIELD_W, MID, OL_X, type Play, type Route, type Slot } from "@/lib/rebuild/play/design";
import type { Team } from "@/lib/rebuild/types";
import { readableOn } from "../kit";

const ordWord = (d: number) => (d === 1 ? "1ST" : d === 2 ? "2ND" : d === 3 ? "3RD" : "4TH");
const spotWord = (yl: number) => (yl === 50 ? "50" : yl < 50 ? `OWN ${yl}` : `OPP ${100 - yl}`);
const clockText = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;

function TeamBlock({ team, score, right }: { team: Team | undefined; score: number; right?: boolean }) {
  const bg = team?.c ?? "#333333";
  return (
    <div className={`flex min-w-0 flex-1 items-stretch ${right ? "flex-row-reverse" : ""}`}>
      <div className="flex w-12 shrink-0 items-center justify-center font-display text-base leading-none" style={{ background: bg, color: readableOn(bg), boxShadow: `inset 0 -3px 0 ${team?.c2 ?? "#000000"}` }}>
        {team?.ab}
      </div>
      <div className="flex flex-1 items-center justify-center font-display text-2xl leading-none tabular-nums">{score}</div>
    </div>
  );
}

const GLASS = "pointer-events-auto border border-white/15 bg-background/70 backdrop-blur-md";

/**
 * Broadcast-style score bug that floats on the field: teams and score, quarter
 * and clock, then chips for down and distance, the spot and timeouts.
 */
export function ScoreBug({
  home,
  away,
  score,
  q,
  clock,
  down,
  togo,
  yl,
  timeouts,
  note,
  center,
  onClose,
  onSettings,
}: {
  home: Team | undefined;
  away: Team | undefined;
  /** [home, away] */
  score: [number, number];
  q: number;
  clock: number;
  down?: number | undefined;
  togo?: number | undefined;
  yl?: number | undefined;
  timeouts?: number | undefined;
  /** Shown in place of the down when there isn't one ("Final", "Kickoff"). */
  note?: string | undefined;
  /** Shown in the middle in place of the quarter and clock (online matches have drives, not a clock). */
  center?: string | undefined;
  onClose: () => void;
  /** Opens the controls settings. */
  onSettings?: (() => void) | undefined;
}) {
  const askLeave = usePause(onClose);
  return (
    <div className="mx-auto w-full max-w-[600px] px-2 pt-[calc(0.35rem+var(--safe-top,0px))]">
      <div className={`flex h-9 items-stretch overflow-hidden rounded-xl ${GLASS}`}>
        <TeamBlock team={away} score={score[1]} />
        <div className="flex w-[78px] shrink-0 items-center justify-center gap-1.5 border-x border-white/10 leading-none">
          {center ? (
            <span className="px-1 text-center text-[10px] font-bold uppercase leading-tight tracking-wide text-muted-foreground">{center}</span>
          ) : (
            <>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{q >= 5 ? "OT" : `Q${q}`}</span>
              <span className="font-display text-base tabular-nums">{clockText(Math.max(0, Math.round(clock)))}</span>
            </>
          )}
        </div>
        <TeamBlock team={home} score={score[0]} right />
        {onSettings && (
          <button type="button" onClick={onSettings} aria-label="Controls" className="flex w-9 shrink-0 items-center justify-center border-l border-white/10 text-muted-foreground">
            <Settings className="h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={askLeave} aria-label="Pause" className="flex w-9 shrink-0 items-center justify-center border-l border-white/10 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-1 flex items-center gap-1.5">
        {down != null && togo != null ? (
          <span className="rounded-md bg-primary px-2 py-1 font-display text-sm leading-none text-primary-foreground shadow">
            {ordWord(down)} &amp; {togo}
          </span>
        ) : (
          note && <span className={`rounded-md px-2 py-1 text-[11px] font-semibold leading-none ${GLASS}`}>{note}</span>
        )}
        {yl != null && <span className={`rounded-md px-2 py-1 text-[11px] font-bold leading-none tracking-wide ${GLASS}`}>{spotWord(yl)}</span>}
        <span className="flex-1" />
        {timeouts != null && (
          <span className={`flex items-center gap-1 rounded-md px-2 py-1.5 ${GLASS}`} aria-label={`${timeouts} timeouts`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`h-1.5 w-3.5 rounded-sm ${i < timeouts ? "bg-primary" : "bg-white/15"}`} />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

/** The bar that floats over the practice field: who you're facing, where the ball is, and your running line. */
export function PracticeBar({ me, them, yl, line, onFoe, onClose, onSettings }: { me: Team | undefined; them: Team | undefined; yl: number; line: ReactNode; onFoe: () => void; onClose: () => void; onSettings?: (() => void) | undefined }) {
  const askLeave = usePause(onClose);
  const bg = me?.c ?? "#333333";
  const fg = them?.c ?? "#333333";
  return (
    <div className="px-2 pt-[calc(0.35rem+var(--safe-top,0px))]">
      <div className={`flex h-9 items-stretch overflow-hidden rounded-xl ${GLASS}`}>
        <div className="flex w-12 shrink-0 items-center justify-center font-display text-base leading-none" style={{ background: bg, color: readableOn(bg) }}>
          {me?.ab}
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 leading-none">
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Practice</span>
          <span className="font-display text-base">{spotWord(yl)}</span>
        </div>
        <button type="button" onClick={onFoe} className="flex w-[72px] shrink-0 items-center justify-center gap-1 leading-none" style={{ background: fg, color: readableOn(fg) }}>
          <span className="text-[9px] font-bold uppercase opacity-80">vs</span>
          <span className="font-display text-base">{them?.ab}</span>
        </button>
        {onSettings && (
          <button type="button" onClick={onSettings} aria-label="Controls" className="flex w-9 shrink-0 items-center justify-center border-l border-white/10 text-muted-foreground">
            <Settings className="h-4 w-4" />
          </button>
        )}
        <button type="button" onClick={askLeave} aria-label="Pause" className="flex w-9 shrink-0 items-center justify-center border-l border-white/10 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-1 flex">
        <span className={`rounded-md px-2 py-1 text-[11px] font-semibold leading-none tabular-nums ${GLASS}`}>{line}</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- play diagrams

const SLOTS: Slot[] = ["WR1", "WR2", "SLOT", "TE", "RB"];

/** Field points of a route, the same way the sim lays it out (offsets flip toward the middle of the field). */
function routePts(from: [number, number], route: Route): [number, number][] {
  const inward = from[0] < MID ? 1 : -1;
  const pts: [number, number][] = [from, ...route.pts.map(([i, u]) => [Math.max(1, Math.min(FIELD_W - 1, from[0] + i * inward)), from[1] + u] as [number, number])];
  if (route.end === "go" && pts.length >= 2) {
    const a = pts[pts.length - 2] as [number, number];
    const b = pts[pts.length - 1] as [number, number];
    const m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    pts.push([b[0] + ((b[0] - a[0]) / m) * 2, b[1] + ((b[1] - a[1]) / m) * 2]);
  }
  return pts;
}

/** A small chalkboard drawing of a play: who goes where. */
export function PlayDiagram({ play, className = "" }: { play: Play; className?: string }) {
  // The window drawn: the whole width, from 8 yards behind the line to 20 past it.
  const X = (x: number) => x;
  const Y = (y: number) => 20 - Math.max(-8, Math.min(20, y));
  const d = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join(" ");
  const motion = play.motion;
  const startOf = (s: Slot): [number, number] => (motion && motion.slot === s ? motion.to : ALIGN[s]);
  const run = play.run;
  return (
    <svg viewBox="0 0 40 28" className={className} aria-hidden>
      <line x1="0" x2="40" y1={Y(0)} y2={Y(0)} className="stroke-border" strokeWidth="0.5" />
      {OL_X.map((x) => (
        <circle key={x} cx={X(x)} cy={Y(-0.6)} r="0.9" className="fill-muted-foreground" />
      ))}
      <circle cx={X(ALIGN.QB[0])} cy={Y(ALIGN.QB[1])} r="1" className="fill-muted-foreground" />
      {motion && <path d={d([ALIGN[motion.slot], motion.to])} fill="none" className="stroke-muted-foreground" strokeWidth="0.7" strokeDasharray="1 1.2" />}
      {SLOTS.map((s) => {
        const route = play.routes[s];
        const from = startOf(s);
        const isRunner = run?.carrier === s;
        const first = play.read === s || isRunner;
        const pts = isRunner && run ? ([from, ...(run.via ? [run.via] : []), run.mesh, run.aim, [run.aim[0], run.aim[1] + 5]] as [number, number][]) : route ? routePts(from, route) : null;
        return (
          <g key={s}>
            {pts && <path d={d(pts)} fill="none" className={first ? "stroke-primary" : "stroke-foreground"} strokeOpacity={first ? 1 : 0.7} strokeWidth={first ? 1.3 : 0.9} strokeLinecap="round" strokeLinejoin="round" />}
            {pts && route?.end !== "sit" && pts.length > 1 && <circle cx={X((pts[pts.length - 1] as [number, number])[0])} cy={Y((pts[pts.length - 1] as [number, number])[1])} r="1" className={first ? "fill-primary" : "fill-foreground"} />}
            <circle cx={X(ALIGN[s][0])} cy={Y(ALIGN[s][1])} r="1.1" className={first ? "fill-primary" : pts ? "fill-foreground" : "fill-muted-foreground"} />
          </g>
        );
      })}
    </svg>
  );
}
