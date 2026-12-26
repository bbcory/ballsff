/**
 * ONE ON ONE at the Lot (BB Players/FEEL.md): what stands round the practice's picture. Four lights and the score while he plays
 * (nothing to read), and when the fourth ball is over the end of a go, which is Park menu's (menu/one-end.tsx). The go itself is lib/park/football/one;
 * the ball, the feel and the hit are the engine's and the practice's screen's.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { factsOf, type BallSeen } from "@/lib/park/football/one/facts";
import { goAfter, goOver, goPoints, goScore, lights, MOST, newGo, nextBall, ONE, pointsOf, type Go, type Light } from "@/lib/park/football/one/go";
import { bestOne, keepOne } from "@/lib/park/football/one/kept";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { OneEnd } from "@/components/park/menu/one-end";

/** What the practice's screen is handed: which ball comes (null: wait, the go is over), and each ball's end. */
export interface OneHooks {
  next(): ReturnType<typeof nextBall>;
  ended(s: BallSeen): void;
  /** Where its balls start, in place of the practice's own line; and the ground from there (lib/park/football/one/go.ts, ONE.ground). */
  los: number;
  room: { left: number; right: number; far: number };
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
      los: ONE.ground.los,
      room: { left: 0, right: FIELD_W, far: ONE.ground.far },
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
export function OneOver({ go, was, got, onAgain, onLeave, onAlone, board }: { /** The place's own board shows the score (the Lot's): only the four lights here. */ board?: boolean; go: Go; best: number; /** His best before this go. */ was: number; got: { n: number; points: number } | null; onAgain: () => void; onLeave: () => void; /** The warm-up without a corner; left out, no button. */ onAlone?: (() => void) | undefined }) {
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
      {!over && (
        <>
      <div className={`absolute left-1/2 top-[max(0.75rem,env(safe-area-inset-top))] flex origin-top -translate-x-1/2 items-center gap-3 rounded-full bg-background/70 px-4 py-2 transition-transform duration-150 ${big ? "scale-[1.8]" : ""}`}>
        <div className="flex items-center gap-2" aria-label={`Ball ${Math.min(go.balls.length + 1, 4)} of 4`}>
          {lights(go).map((l, i) => (
            <span key={i} className={`block h-3.5 w-3.5 rounded-full ${LIGHT[l]}`} />
          ))}
        </div>
        {!board && <span key={got?.n ?? 0} className={`min-w-[2ch] text-center font-display text-2xl leading-none text-foreground ${got?.points ? "animate-in zoom-in-150 duration-200" : ""}`}>{score}</span>}
      </div>
      <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,env(safe-area-inset-right))] top-[max(0.75rem,env(safe-area-inset-top))] h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
        Done
      </button>
        </>
      )}
      {onAlone && !over && (
        <button type="button" onClick={onAlone} className="pointer-events-auto absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] h-9 rounded-lg bg-background/60 px-3 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          Alone
        </button>
      )}
      {/* (Made anew for each go: it counts up once when it appears.) */}
      {over && <OneEnd balls={goPoints(go)} kinds={go.balls.map((b) => b.kind)} score={score} was={was} onAgain={onAgain} onLeave={onLeave} />}
    </div>
  );
}
