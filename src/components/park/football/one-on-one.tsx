/**
 * ONE ON ONE at the Lot (BB Players/FEEL.md): what stands round the practice's picture. Four lights and the score while he plays
 * (nothing to read), and when the fourth ball is over the score, his best and AGAIN in one tap. The go itself is lib/park/football/one;
 * the ball, the feel and the hit are the engine's and the practice's screen's.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { factsOf, type BallSeen } from "@/lib/park/football/one/facts";
import { goAfter, goOver, goScore, lights, MOST, newGo, nextBall, pointsOf, type Go, type Light } from "@/lib/park/football/one/go";
import { bestOne, keepOne } from "@/lib/park/football/one/kept";

/** What the practice's screen is handed: which ball comes (null: wait, the go is over), and each ball's end. */
export interface OneHooks {
  next(): ReturnType<typeof nextBall>;
  ended(s: BallSeen): void;
}

const LIGHT: Record<Light, string> = {
  next: "border-2 border-foreground/40 bg-transparent",
  none: "bg-foreground/25",
  catch: "bg-foreground",
  over: "bg-primary",
  td: "bg-primary ring-2 ring-primary/50 ring-offset-2 ring-offset-background",
};

/** The go as the screen holds it: the hooks for the practice, and what to draw over it. */
export function useOne() {
  const [go, setGo] = useState<Go>(newGo);
  const [best, setBest] = useState(bestOne);
  const [was, setWas] = useState(best);
  /** The last ball's points, for the number that goes up; and which ball that was. */
  const [got, setGot] = useState<{ n: number; points: number } | null>(null);
  const at = useRef({ go, goes: 0, told: null as unknown });
  at.current.go = go;
  const hooks = useMemo<OneHooks>(
    () => ({
      next: () => nextBall(at.current.go, at.current.goes),
      ended: (s) => {
        // (Each ball once: the screen may say it in more than one picture.)
        const facts = factsOf(s), a = at.current;
        if (!facts || a.told === s.end || goOver(a.go)) return;
        a.told = s.end;
        const now = goAfter(a.go, facts);
        a.go = now;
        setGo(now);
        setGot({ n: now.balls.length, points: pointsOf(facts) });
        if (goOver(now)) setBest(keepOne(goScore(now)));
      },
    }),
    [],
  );
  const again = useCallback(() => {
    const a = at.current;
    a.goes++;
    a.go = newGo();
    a.told = null;
    setWas(bestOne());
    setGot(null);
    setGo(a.go);
  }, []);
  return { go, best, was, got, hooks, again };
}

/** Over the picture: lights and score at the top; the end of a go in the middle. Only the buttons take a touch. */
export function OneOver({ go, best, was, got, onAgain, onLeave, onAlone }: { go: Go; best: number; /** His best before this go. */ was: number; got: { n: number; points: number } | null; onAgain: () => void; onLeave: () => void; /** The warm-up without a corner; left out, no button. */ onAlone?: (() => void) | undefined }) {
  const score = goScore(go), over = goOver(go);
  const ten = got?.points === MOST.ball, tenAt = got?.n;
  const [big, setBig] = useState(false);
  useEffect(() => {
    if (!ten) return;
    setBig(true);
    const t = setTimeout(() => setBig(false), 500);
    return () => clearTimeout(t);
  }, [ten, tenAt]);
  return (
    <div className="pointer-events-none absolute inset-0 z-30 select-none">
      {/* (A 10, the most a ball can be: the lights and the score big for half a second.) */}
      <div className={`absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] flex origin-top -translate-x-1/2 items-center gap-3 rounded-full bg-background/70 px-4 py-2 transition-transform duration-150 ${big ? "scale-[1.8]" : ""}`}>
        <div className="flex items-center gap-2" aria-label={`Ball ${Math.min(go.balls.length + 1, 4)} of 4`}>
          {lights(go).map((l, i) => (
            <span key={i} className={`block h-3.5 w-3.5 rounded-full ${LIGHT[l]}`} />
          ))}
        </div>
        <span key={got?.n ?? 0} className={`min-w-[2ch] text-center font-display text-2xl leading-none text-foreground ${got?.points ? "animate-in zoom-in-150 duration-200" : ""}`}>{score}</span>
      </div>
      <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
        Done
      </button>
      {onAlone && !over && (
        <button type="button" onClick={onAlone} className="pointer-events-auto absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] h-9 rounded-lg bg-background/60 px-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          Alone
        </button>
      )}
      {over && (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-background/55">
          <div className="flex w-[min(20rem,86%)] flex-col items-center gap-3 rounded-2xl bg-background/95 p-5 text-center">
            <div className="font-display text-6xl leading-none text-foreground">{score}</div>
            <div className="text-[13px] font-bold uppercase tracking-wide text-muted-foreground">{score > was ? "New best" : `Best ${best}`}</div>
            <button type="button" autoFocus onClick={onAgain} className="h-14 w-full rounded-xl bg-primary font-display text-2xl text-primary-foreground active:scale-95">
              AGAIN
            </button>
            <button type="button" onClick={onLeave} className="h-10 w-full rounded-xl text-[13px] font-bold text-muted-foreground">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
