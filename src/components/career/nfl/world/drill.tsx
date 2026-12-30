/**
 * Career · Football world — a practice drill or a combine event, played on the phone held upright.
 * The rules and the scoring are pure (lib/career/nfl/world/drills.ts); this only draws the reps and reads taps.
 * Portalled to the page body like the game screens.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { combineEvent, combineReps, drillById, drillScore, repsFor, scoreRep, type Rep } from "@/lib/career/nfl/world/drills";
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { DrillScreenProps } from "../../slots";
import { ArcadeDrill } from "./drill-field";

/** The arcade look: three combine events said as they are played (no gun, five seconds, one window). Off, every word is as it was. */
const COMBINE_ARCADE: Record<string, string> = {
  forty: "Tap Go, then tap as fast as you can to the line.",
  bench: "Tap to press the bar for five seconds.",
  vert: "Jump when the marker reaches the window.",
};

/** The drill or combine event a todo id stands for: the last part of the id. */
export function setupOf(id: string, player: DrillScreenProps["player"]): { name: string; how: string; reps: Rep[] } | null {
  const key = id.split(":").pop() ?? "";
  const seed = player.id.split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  if (id.startsWith("pre:combine:")) {
    const e = combineEvent(key);
    return e ? { name: e.name, how: (arcadeOn() && COMBINE_ARCADE[e.k]) || e.how, reps: combineReps(e, player, seed) } : null;
  }
  const d = drillById(key);
  return d ? { name: d.name, how: d.how, reps: repsFor(d, player, seed, id) } : null;
}

export default function DrillScreen(p: DrillScreenProps) {
  // (The new look has the field, the light and the men: drill-field.tsx. The reps and the score are the same.)
  return arcadeOn() && setupOf(p.id, p.player) ? <ArcadeDrill {...p} /> : <PlainDrill {...p} />;
}

function PlainDrill({ id, player, onDone, onQuit }: DrillScreenProps) {
  const setup = useMemo(() => setupOf(id, player), [id, player]);
  const [i, setI] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [last, setLast] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!setup) {
    const box = (
      <div className="fixed inset-0 z-[1000] flex flex-col items-center justify-center gap-4 bg-background p-6 text-foreground">
        <p className="text-center text-sm text-muted-foreground">This drill isn't ready yet.</p>
        <button type="button" className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground" onClick={() => onDone(50)}>
          Skip it
        </button>
      </div>
    );
    return mounted ? createPortal(box, document.body) : box;
  }
  const rep = setup.reps[i];
  const done = i >= setup.reps.length;
  const total = drillScore(scores);
  const finish = (s: number) => {
    setScores((x) => [...x, s]);
    setLast(s);
    setI((n) => n + 1);
  };
  const box = (
    <div className="fixed inset-0 z-[1000] flex flex-col bg-background text-foreground" style={{ touchAction: "manipulation" }}>
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)]">
        <div className="min-w-0">
          <div className="text-[17px] font-bold leading-tight">{setup.name}</div>
          <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{setup.how}</div>
        </div>
        <button type="button" aria-label="Leave the drill" className="rounded-full p-2 text-muted-foreground hover:bg-muted" onClick={onQuit}>
          <X className="h-5 w-5" />
        </button>
      </header>
      <div className="flex items-center justify-between px-4 py-2 text-[12px] text-muted-foreground">
        <span>
          Rep {Math.min(i + 1, setup.reps.length)} of {setup.reps.length}
        </span>
        {last != null && !done ? <span>Last rep: {Math.round(last * 100)}</span> : <span />}
      </div>
      <main className="flex flex-1 flex-col items-center justify-center px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
        {done ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-5">
            <div className="text-sm text-muted-foreground">Score</div>
            <div className="text-6xl font-black tabular-nums">{total}</div>
            <div className="text-center text-sm text-muted-foreground">{total >= 85 ? "Coaches noticed." : total >= 60 ? "A good day." : total >= 30 ? "Some good reps." : "Tomorrow."}</div>
            <button type="button" className="w-full rounded-xl bg-primary py-4 text-[17px] font-semibold text-primary-foreground" onClick={() => onDone(total)}>
              Done
            </button>
          </div>
        ) : rep ? (
          <RepView key={i} rep={rep} onScore={finish} />
        ) : null}
      </main>
    </div>
  );
  return mounted ? createPortal(box, document.body) : box;
}

/** What a rep tells the screen around it: which button, that its cue shows, how many taps so far. */
export interface Tells { pick?: (c: string | undefined) => void; cue?: () => void; taps?: (n: number) => void }
export function RepView({ rep, onScore, tells }: { rep: Rep; onScore: (s: number) => void; tells?: Tells | undefined }) {
  if (rep.kind === "timing") return <Timing rep={rep} onScore={onScore} />;
  if (rep.kind === "react") return <Cue rep={rep} onScore={onScore} tells={tells} />;
  if (rep.kind === "read") return <Read rep={rep} onScore={onScore} />;
  return <Rhythm rep={rep} onScore={onScore} tells={tells} />;
}

/** A marker sweeps back and forth: tap when it's in the window. */
function Timing({ rep, onScore }: { rep: Extract<Rep, { kind: "timing" }>; onScore: (s: number) => void }) {
  const [x, setX] = useState(0);
  const start = useRef(0);
  const pos = useRef(0);
  useEffect(() => {
    let raf = 0;
    start.current = performance.now();
    const tick = (t: number) => {
      const u = ((t - start.current) % (rep.sweep * 2)) / rep.sweep;
      pos.current = u <= 1 ? u : 2 - u;
      setX(pos.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [rep.sweep]);
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-8">
      <div className="relative h-10 w-full overflow-hidden rounded-full bg-muted">
        <div className="absolute inset-y-0 rounded-full bg-primary/35" style={{ left: `${(rep.at - rep.half) * 100}%`, width: `${rep.half * 200}%` }} />
        <div className="absolute inset-y-0 w-1.5 -translate-x-1/2 rounded-full bg-foreground" style={{ left: `${x * 100}%` }} />
      </div>
      <button type="button" className="h-28 w-28 rounded-full bg-primary text-xl font-bold text-primary-foreground active:scale-95" onClick={() => onScore(scoreRep(rep, { at: pos.current }))}>
        Now
      </button>
    </div>
  );
}

/** A cue: answer it the right way, fast. With a hold (get-off), going early is a false start. */
function Cue({ rep, onScore, tells }: { rep: Extract<Rep, { kind: "react" }>; onScore: (s: number) => void; tells?: Tells | undefined }) {
  const [shown, setShown] = useState(false);
  const at = useRef(0);
  const doneRef = useRef(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      at.current = performance.now();
      setShown(true);
      tells?.cue?.();
    }, rep.hold ?? 700);
    return () => window.clearTimeout(t);
  }, [rep.hold]);
  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => {
      if (!doneRef.current) {
        doneRef.current = true;
        onScore(0);
      }
    }, rep.limit + 600);
    return () => window.clearTimeout(t);
  }, [shown, rep.limit, onScore]);
  const pick = (c: string) => {
    if (doneRef.current) return;
    doneRef.current = true;
    tells?.pick?.(c);
    if (!shown) return onScore(scoreRep(rep, { early: true }));
    onScore(scoreRep(rep, { pick: c, ms: performance.now() - at.current }));
  };
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-8">
      <div className="flex h-24 items-center justify-center text-5xl font-black">{shown ? rep.cue : <span className="text-2xl font-semibold text-muted-foreground">Set…</span>}</div>
      <div className="grid w-full gap-3" style={{ gridTemplateColumns: `repeat(${rep.choices.length}, minmax(0, 1fr))` }}>
        {rep.choices.map((c) => (
          <button key={c} type="button" className="rounded-xl border border-border bg-card py-5 text-[17px] font-semibold active:scale-95" onClick={() => pick(c)}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** A picture before the snap: make the call. */
function Read({ rep, onScore }: { rep: Extract<Rep, { kind: "read" }>; onScore: (s: number) => void }) {
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      <p className="rounded-xl bg-card p-4 text-center text-[16px] leading-snug">{rep.shows}</p>
      <div className="grid w-full grid-cols-2 gap-3">
        {rep.choices.map((c) => (
          <button key={c} type="button" className="rounded-xl border border-border bg-card py-5 text-[17px] font-semibold active:scale-95" onClick={() => onScore(scoreRep(rep, { pick: c }))}>
            {c}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Tap as fast as you can until time runs out. */
function Rhythm({ rep, onScore, tells }: { rep: Extract<Rep, { kind: "rhythm" }>; onScore: (s: number) => void; tells?: Tells | undefined }) {
  const [taps, setTaps] = useState(0);
  const [left, setLeft] = useState<number | null>(null);
  const tapsRef = useRef(0);
  useEffect(() => {
    if (left == null) return;
    if (left <= 0) {
      onScore(scoreRep(rep, { taps: tapsRef.current }));
      return;
    }
    const t = window.setTimeout(() => setLeft((x) => (x == null ? x : x - 100)), 100);
    return () => window.clearTimeout(t);
  }, [left, rep, onScore]);
  const tap = () => {
    if (left == null) {
      setLeft(rep.ms);
      return;
    }
    if (left <= 0) return;
    tapsRef.current++;
    setTaps(tapsRef.current);
    tells?.taps?.(tapsRef.current);
  };
  return (
    <div className="flex w-full max-w-sm flex-col items-center gap-6">
      <div className="text-5xl font-black tabular-nums">{taps}</div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary" style={{ width: `${Math.min(100, (taps / rep.par) * 100)}%` }} />
      </div>
      <div className="text-sm text-muted-foreground">{left == null ? "Tap to start" : `${(Math.max(0, left) / 1000).toFixed(1)} s`}</div>
      <button type="button" className="h-36 w-36 rounded-full bg-primary text-2xl font-bold text-primary-foreground active:scale-95" onClick={tap}>
        {left == null ? "Go" : "Tap"}
      </button>
    </div>
  );
}
