/**
 * Career · Basketball — what is on the screen while he sits: why he came out, the score with the clock running fast, the game
 * as it goes by in short lines, how the man in for him is doing, and when he goes back in. Everything comes from the engine's
 * own play list (lib/career/nba/engine/shifts.ts `Bench`). In the arcade look the bench itself is drawn behind this
 * (bench-show.ts); without it the same thing lies over the court standing still.
 * A tap anywhere goes straight to the check-in.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import type { Bench, BenchLine } from "@/lib/career/nba/engine/shifts";
import { usePause, isPaused } from "@/components/rebuild/gameday/sideways";
import { small } from "@/components/rebuild/gameday/small";

const Q = ["1st", "2nd", "3rd", "4th"];
export const qShort = (per: number) => (per >= 4 ? "OT" : Q[per]!);
export const clock = (s: number) => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, "0")}`;

/** Seconds of game from the start of the night to this moment. */
const at = (w: { per: number; left: number }, plen: number) => (w.per >= 4 ? 4 * plen + (w.per - 4) * 300 + 300 - w.left : w.per * plen + plen - w.left);
/** How long the scene takes: six seconds for a short sit, twelve for the longest. */
export const benchSeconds = (b: Bench, plen: number) => {
  const end = b.to ?? { per: Math.max(3, b.lines.at(-1)?.per ?? 3), left: 0 };
  return Math.max(6, Math.min(12, 5 + (at(end, plen) - at(b.from, plen)) / 60));
};
/** The baskets that went in, and the ones his bench jumps up for, by when they come in the scene. */
export function benchPlays(b: Bench, plen: number, side: 0 | 1): { plays: { team: 0 | 1; pts: number; u: number }[]; cheers: number[] } {
  const end = b.to ?? { per: Math.max(3, b.lines.at(-1)?.per ?? 3), left: 0 };
  const [a, z] = [at(b.from, plen), at(end, plen)];
  const u = (l: BenchLine) => (at(l, plen) - a) / Math.max(1, z - a);
  return {
    plays: b.lines.filter((l) => l.pts >= 2).map((l) => ({ team: (l.good > 0 ? side : 1 - side) as 0 | 1, pts: l.pts, u: u(l) })),
    cheers: b.lines.filter((l) => l.big && l.good > 0).map(u),
  };
}
/** Where the game is `u` (0…1) of the way through: the clock, the score, and how many lines have gone by. */
export function benchAt(b: Bench, plen: number, u: number) {
  const end = b.to ?? { per: Math.max(3, b.lines.at(-1)?.per ?? 3), left: 0 };
  const [a, z] = [at(b.from, plen), at(end, plen)];
  const now = a + (z - a) * Math.min(1, Math.max(0, u));
  let n = 0;
  while (n < b.lines.length && at(b.lines[n]!, plen) <= now + 0.5) n++;
  const per = now >= 4 * plen ? 4 + Math.min(end.per >= 4 ? end.per - 4 : 0, Math.floor((now - 4 * plen) / 300)) : Math.min(3, Math.floor(now / plen));
  const left = per >= 4 ? 300 - (now - 4 * plen - (per - 4) * 300) : plen - (now - per * plen);
  const last = b.lines[n - 1];
  return { n, per, left: u >= 1 ? end.left : left, score: (u >= 1 ? b.after : last ? [last.us, last.them] : b.before) as [number, number] };
}

export function BenchOver({ bench, plen, us, them, me, live, onGo, onSim, onLeave, tick }: {
  bench: Bench;
  plen: number;
  us: string;
  them: string;
  me: { name: string; line: string; next: string };
  /** The 3D bench is behind this, so it leaves the middle of the picture open. */
  live: boolean | null;
  onGo: () => void;
  onSim: () => void;
  onLeave: () => void;
  /** How far along it is, for whoever draws behind it. */
  tick?: (u: number) => void;
}) {
  const T = benchSeconds(bench, plen);
  const [u, setU] = useState(0);
  const pause = usePause(onLeave);
  const t = useRef(0);
  const liveRef = useRef(live);
  liveRef.current = live;
  const tickRef = useRef(tick);
  tickRef.current = tick;
  useEffect(() => {
    let id = 0;
    let was = performance.now();
    const go = (now: number) => {
      if (!isPaused() && liveRef.current !== null) t.current += Math.min(0.1, Math.max(0, (now - was) / 1000));
      was = now;
      const v = Math.min(1, t.current / T);
      tickRef.current?.(v);
      setU(v);
      if (v < 1) id = requestAnimationFrame(go);
    };
    id = requestAnimationFrame(go);
    return () => cancelAnimationFrame(id);
  }, [T]);
  const now = useMemo(() => benchAt(bench, plen, u), [bench, plen, u]);
  const done = u >= 1;
  const skip = () => {
    if (done) return;
    haptic("light");
    t.current = T;
  };
  const shown = bench.lines.slice(Math.max(0, now.n - 4), now.n);
  const first = Math.max(0, now.n - 4);
  const lead = now.score[0] - now.score[1];
  const relief = bench.relief;
  const fresh = !bench.why && bench.from.per === 0 && bench.from.left === plen;
  // His numbers count up as his plays go by, and end on what he really had.
  const pts = done ? (relief?.pts ?? 0) : Math.min(relief?.pts ?? 0, countPts(bench.lines, now.n));
  return (
    <div className="absolute inset-0 z-20 select-none" onPointerDown={skip} role="group" aria-label="On the bench">
      {live === false && <div className="absolute inset-0 bg-background/80" />}
      <div className="absolute inset-x-0 top-0 flex flex-col items-center pt-2">
        <div className="flex items-stretch overflow-hidden rounded-lg border border-border bg-background/90">
          <Team ab={us} v={now.score[0]} lead={lead >= 0} />
          <div className="flex w-[92px] flex-col items-center justify-center border-x border-border px-2">
            <span className={`${small("text-[11px]")} font-bold leading-none text-muted-foreground`}>{done && !bench.to ? "Final" : qShort(now.per)}</span>
            {!(done && !bench.to) && <span className="font-display text-[1.7rem] leading-none tabular-nums">{clock(Math.max(0, now.left))}</span>}
          </div>
          <Team ab={them} v={now.score[1]} lead={lead <= 0} />
        </div>
      </div>
      <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={pause} className="absolute left-3 top-3 h-10 rounded-full border border-border bg-background/80 px-3.5 text-[13px] font-semibold">
        Pause
      </button>

      <div className="absolute bottom-3 left-3 w-[min(46%,390px)]">
        <ul className="grid gap-1" aria-live="off">
          {shown.map((l, k) => (
            <li key={first + k} className={`flex items-baseline gap-2 rounded-md bg-background/85 px-2.5 py-1 text-[13px] leading-snug ${k === shown.length - 1 ? "font-bold" : "text-foreground/75"}`}>
              <span className={`w-8 shrink-0 ${small("text-[11px]")} font-semibold tabular-nums text-muted-foreground`}>{clock(l.left)}</span>
              <span className={`min-w-0 flex-1 ${l.good > 0 ? "text-success" : l.good < 0 ? "text-destructive" : ""}`}>{l.text}</span>
              <span className="shrink-0 text-[12px] font-semibold tabular-nums">
                {l.us}–{l.them}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="absolute bottom-3 right-3 grid w-[min(44%,350px)] gap-1.5">
        <div className="rounded-lg border border-border bg-background/90 p-3">
          <div className="text-[14px] font-bold leading-snug">{bench.why?.text ?? (fresh ? "You start tonight on the bench." : "Your shift was played for you.")}</div>
          {relief && (
            <div className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
              <b className="text-foreground">{relief.name}</b> is in for you: {pts} pts
              {done && `, ${relief.reb} reb, ${relief.ast} ast. You're ${relief.diff > 0 ? `up ${relief.diff}` : relief.diff < 0 ? `down ${-relief.diff}` : "even"} with him out there.`}
            </div>
          )}
          <div className="mt-1.5 text-[13px] font-semibold leading-snug">{me.line}</div>
          <div className="mt-2 font-display text-[1.35rem] leading-none">{bench.to ? `${fresh ? "You go in" : "You go back in"} at ${clock(bench.to.left)}, ${qShort(bench.to.per)}` : "You don't go back in tonight"}</div>
          {done && bench.to && <div className="mt-1 text-[12px] leading-snug text-muted-foreground">{me.next}</div>}
        </div>
        {done ? (
          <div className="flex gap-2" onPointerDown={(e) => e.stopPropagation()}>
            {bench.to && (
              <button type="button" onClick={onSim} className="h-12 rounded-lg border border-border bg-background/90 px-3 text-[13px] font-semibold">
                Sim my shift
              </button>
            )}
            <button type="button" onClick={onGo} className="h-12 flex-1 rounded-lg bg-primary text-[15px] font-bold text-primary-foreground">
              {bench.to ? "Check in" : "See your night"}
            </button>
          </div>
        ) : (
          <div className="text-right text-[12px] font-semibold text-foreground/80">{bench.to ? "Tap to skip to your check-in" : "Tap to skip"}</div>
        )}
      </div>
    </div>
  );
}

const countPts = (lines: BenchLine[], n: number) => {
  let sum = 0;
  for (let k = 0; k < n; k++) {
    const l = lines[k]!;
    if (l.his) sum += l.pts;
  }
  return sum;
};

function Team({ ab, v, lead }: { ab: string; v: number; lead: boolean }) {
  return (
    <div className="flex w-[104px] flex-col items-center px-2 py-1.5">
      <span className={`max-w-full truncate ${small("text-[11px]")} font-bold leading-none text-muted-foreground`}>{ab}</span>
      <span className={`font-display text-[2.6rem] leading-none tabular-nums ${lead ? "" : "text-foreground/60"}`}>{v}</span>
    </div>
  );
}
