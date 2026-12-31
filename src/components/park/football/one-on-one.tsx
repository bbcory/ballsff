/**
 * ONE ON ONE at the Lot (BB Players/FEEL.md): what stands round the practice's picture. Four lights and the score while he plays
 * (nothing to read), and when the fourth ball is over the end of a go, which is Park menu's (menu/one-end.tsx). The go itself is lib/park/football/one;
 * the ball, the feel and the hit are the engine's and the practice's screen's.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Repeat } from "lucide-react";
import { type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { countAgain, countBall, newCount } from "@/lib/park/football/one/count";
import type { BallSeen } from "@/lib/park/football/one/facts";
import { goOver, goPoints, goScore, lights, MOST, newGo, nextBall, ONE, pointsOf, type Go, type Light } from "@/lib/park/football/one/go";
import { firstOver, firstWord, playing, isFirst, nothingDone, type FirstSeen } from "@/lib/park/football/one/first";
import { type CoverSeen, coverUndone, coverWord } from "@/lib/park/football/one/first-cover";
import { getOpenOn } from "@/lib/park/football/one/open";
import { bestOne, keepOne } from "@/lib/park/football/one/kept";
import { goldNow, goldOn } from "@/lib/park/gold-gloves";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import { OneEnd } from "@/components/park/menu/one-end";
import { FirstWords, pushTo, standAt, type Word } from "./first-words";

/** What the practice's screen is handed: which ball comes (null: wait, the go is over), and each ball's end. */
export interface OneHooks {
  next(): ReturnType<typeof nextBall>;
  ended(s: BallSeen): void;
  /** The ball in every picture: for the words of somebody's first go. */
  sees(s: FirstSeen & CoverSeen, at: (x: number, y: number, z: number) => readonly [number, number, number, boolean]): void;
  /** Somebody's very first three balls: the corner is kind (rebuild/play/open-one.ts). */
  gentle?(): boolean;
  /** Where its balls start, in place of the practice's own line; and the ground from there (lib/park/football/one/go.ts, ONE.ground). */
  los: number;
  room: { left: number; right: number; far: number };
  /** Seconds its balls come sooner, by the feel (ONE.sooner). */
  sooner: (feel: "A" | "B" | "C") => number;
}

const LIGHT: Record<Light, string> = {
  next: "border-2 border-foreground/40 bg-transparent",
  none: "bg-foreground/25",
  catch: "bg-foreground",
  over: "bg-primary",
  td: "bg-primary ring-2 ring-primary/50 ring-offset-2 ring-offset-background",
};

/** The go as the screen holds it: the hooks for the practice, and what to draw over it. */
export function useOne(/** He covers. */ cover = false) {
  const [go, setGo] = useState<Go>(newGo);
  const [best, setBest] = useState(() => bestOne(undefined, cover));
  const [was, setWas] = useState(best);
  /** The last ball's points, for the number that goes up; and which ball that was. */
  const [got, setGot] = useState<{ n: number; points: number } | null>(null);
  /** The go is over and its end may be shown. */
  const [closed, setClosed] = useState(false);
  /** This go got him the gold gloves: they are on, and the next go is dressed anew. */
  const [gold, setGold] = useState(false);
  const at = useRef(newCount());
  /** The word that is due, only in the first go he ever plays; and what he has done of it. */
  const [word, setWord] = useState<Word | null>(null);
  const [quiet, setQuiet] = useState(false);
  const spot = useRef<HTMLDivElement | null>(null), push = useRef<HTMLDivElement | null>(null);
  const [learns] = useState(() => ({ on: isFirst(bestOne(undefined, cover), undefined, cover), done: nothingDone(), covers: coverUndone() }));
  const hooks = useMemo<OneHooks>(
    () => ({
      los: ONE.ground.los,
      sooner: (feel) => (feel === "C" ? ONE.sooner.C : ONE.sooner.B),
      room: { left: 0, right: FIELD_W, far: ONE.ground.far },
      next: () => nextBall(at.current.go, at.current.goes, cover),
      gentle: () => learns.on && at.current.goes === 0 && at.current.go.balls.length < 3,
      ended: (s) => {
        const c = at.current, facts = countBall(c, s);
        // (The end of a go waits until he stands again after the last ball: its hit and its word are seen first.)
        if (goOver(c.go) && s.ready !== false) setClosed(true);
        if (!facts) return;
        setGo(c.go);
        setGot({ n: c.go.balls.length, points: pointsOf(facts) });
        // (The gold gloves go on with the go that got them, before it is his best: so it is once.)
        if (goOver(c.go) && !cover && goldNow(goScore(c.go), bestOne())) (keepOutfit(goldOn(myOutfit())), setGold(true));
        if (goOver(c.go)) setBest(keepOne(goScore(c.go), undefined, cover));
        if (goOver(c.go) && learns.on) firstOver(undefined, cover);
      },
      sees: (s, seenAt) => {
        setQuiet(playing(s));
        if (!learns.on) return;
        const due = cover ? coverWord(s, learns.covers) : firstWord(s, learns.done, getOpenOn()), aim = s.free.ball?.aim;
        setWord(due);
        if (due === "run" && aim) {
          const [x, y, , seen] = seenAt(aim.x, aim.y, 0.03);
          if (seen) standAt(spot.current, x, y);
          pushTo(push.current, aim.x - s.me.x, aim.y - s.me.y);
        }
        // (The run after the fourth ball is still part of it.)
        if (goOver(at.current.go) && s.carry?.over !== null) (learns.on = false), setWord(null);
      },
    }),
    [learns, cover],
  );
  const again = useCallback(() => {
    countAgain(at.current);
    setWas(bestOne(undefined, cover));
    setGot(null);
    setClosed(false);
    setGo(at.current.go);
  }, [cover]);
  return { go, best, was, got, closed, gold, word, spot, push, quiet, hooks, again };
}

/** Over the picture: lights and score at the top; the end of a go in the middle. Only the buttons take a touch. */
export function OneOver({ cover = false, onSide, go, was, got, closed, onAgain, onLeave, onAlone, board, word = null, spot, push, quiet = false }: { push?: RefObject<HTMLDivElement | null>; cover?: boolean; /** To the other side of the ball. */ onSide?: () => void; /** A ball is being played, from the snap until it is over: nothing here to tap or to read. */ quiet?: boolean; spot?: RefObject<HTMLDivElement | null>; /** First go ever: what to do now. */ word?: Word | null; /** The go is over and he stands: the end is shown (useOne). Not given: as soon as the fourth ball is counted. */ closed?: boolean; /** The place's own board shows the score (the Lot's): only the four lights here. */ board?: boolean; go: Go; best: number; /** His best before this go. */ was: number; got: { n: number; points: number } | null; onAgain: () => void; onLeave: () => void; /** The warm-up without a corner; left out, no button. */ onAlone?: (() => void) | undefined }) {
  const score = goScore(go), over = closed ?? goOver(go);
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
      <div className={`absolute left-1/2 top-[max(0.75rem,var(--safe-top,0px))] flex origin-top -translate-x-1/2 items-center gap-3 rounded-full bg-background/70 px-4 py-2 transition-transform duration-150 ${big ? "scale-[1.8]" : ""}`}>
        <div className="flex items-center gap-2" aria-label={`Ball ${Math.min(go.balls.length + 1, 4)} of 4`}>
          {lights(go).map((l, i) => (
            <span key={i} className={`block h-3.5 w-3.5 rounded-full ${LIGHT[l]}`} />
          ))}
        </div>
        {!board && <span key={got?.n ?? 0} className={`min-w-[2ch] text-center font-display text-2xl leading-none text-foreground ${got?.points ? "animate-in zoom-in-150 duration-200" : ""}`}>{score}</span>}
      </div>
      {!arcadeOn() && <button type="button" aria-label="Leave" onClick={onLeave} className="pointer-events-auto absolute right-[max(0.75rem,var(--side-r,0px))] top-[max(0.75rem,var(--safe-top,0px))] h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground">
        Done
      </button>}
        </>
      )}
      {onAlone && !over && (
        <button type="button" onClick={onAlone} className={`pointer-events-auto absolute left-[calc(max(0.75rem,var(--side-l,0px))+3.5rem)] top-[max(0.75rem,var(--safe-top,0px))] h-11 rounded-xl bg-background/85 px-4 text-[13px] font-bold text-foreground transition-opacity duration-150 ${quiet ? "!pointer-events-none opacity-0" : ""}`} aria-hidden={quiet}>
          Warm up alone
        </button>
      )}
      {!over && spot && <FirstWords word={word} spot={spot} push={push} />}
      {/* (Made anew for each go: it counts up once when it appears.) */}
      {over && <OneEnd balls={goPoints(go)} kinds={go.balls.map((b) => b.kind)} score={score} was={was} cover={cover} onAgain={onAgain} onLeave={onLeave} />}
      {/* (Between two balls and at the end of a go; the other side begins a go of its own. Third row: "You run" has the second, air-practice.tsx.) */}
      {onSide && (
        <button
          type="button"
          onClick={onSide}
          aria-hidden={quiet && !over}
          className={`pointer-events-auto absolute z-10 left-[max(0.75rem,var(--side-l,0px))] ${over ? "top-[max(0.75rem,var(--safe-top,0px))]" : "top-[calc(max(0.75rem,var(--safe-top,0px))+6.5rem)]"} flex h-11 items-center gap-2 rounded-xl border-2 border-foreground/45 bg-background/85 px-3 text-[13px] font-bold text-foreground transition-opacity duration-150 active:scale-95 ${quiet && !over ? "!pointer-events-none opacity-0" : ""}`}
        >
          <Repeat className="h-4 w-4 text-primary" aria-hidden />
          {cover ? "Play receiver" : "Play corner"}
        </button>
      )}
    </div>
  );
}
