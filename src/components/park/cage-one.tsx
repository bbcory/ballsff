/**
 * Park · ONE ON ONE at the Cage, the door: him against one man, first to 7 (lib/park/game/one.ts). Win and the next, better man comes; lose
 * and the row is over. The number to beat is wins in a row (menu/row-end.tsx shows it). The row and the game he is in are the phone's
 * (lib/park/one-kept.ts): a game is written down as begun as it opens, walking out is a loss, and a game the phone cut off goes on.
 */
import { AfterShow } from "@/components/rebuild/nba/gameday/after-show";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useDressed } from "@/components/park/clothes/in-game";
import { myOutfit } from "@/components/park/clothes/mine";
import { oneOutfits } from "@/components/park/clothes/one-outfits";
import { RowEnd } from "@/components/park/menu/row-end";
import { isPaused, usePause } from "@/components/rebuild/gameday/sideways";
import { COMES } from "@/components/rebuild/nba/gameday/comes-in";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { ownerOf, setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { ONE, oneMan, oneSetup } from "@/lib/park/game/one";
import { firstBasket, firstDone, phone } from "@/lib/park/kept";
import { didToday } from "@/lib/city/coins";
import { backOne, beginOne, endOne, keepOne, keptOne, type OneGame } from "@/lib/park/one-kept";
import { habitLine, knownMen, metMan } from "@/lib/park/one-known";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";

const STEP = 1 / 60;
const US: CourtKit = { c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" };
/** The last basket has this long to itself before the end is said. */
const LAST_LOOK = 2000;
/** The court's own thumb buttons and the name over his head, gone once it is over. */
const OVER =
  '.nbp-arcade :is(.nbp-shoot, [aria-label="Switch player"], [aria-label="Dribble move"], .nbp-you) { visibility: hidden }';
const newSeed = () => Math.floor(Math.random() * 1e6);
type Ended = ReturnType<typeof endOne>;

/** Nobody has been played here on this phone yet. */
const neverHere = () => {
  const k = keptOne(phone());
  return !k.game && !k.offer && !k.row.won.length && !k.row.best && !knownMen(phone()).men.length;
};
/** An even seed gives him the ball first (game.ts): for his very first game, to try walking and shooting in peace. */
const hisBall = (seed: number) => seed - (seed % 2);

/** The Cage, in his team's colors and under his team's name. */
function hisCourt(number: number) {
  const t = oneMan(number).team;
  // (The place notices how far his row has come: courts/cage.ts. The man's number is one more than the wins before him.)
  setParkCourt("cage", false, ownerOf(t), number - 1);
}

/** `me`: his player. `you`: which of his career players that is (null = the stand-in). */
export function CageOne({ me, you, onDone }: { me: PPlayer; you: number | null; onDone: () => void }) {
  /**
   * The next man comes in (comes-in.ts draws it, this holds the clock): `came` is how far into it, 0 to 1; at 1 the game is on. Only for a
   * game that begins against a new man: `comes` is that game. Any touch or key calls it off, at any moment.
   */
  const comes = useRef<OneGame | null>(null);
  const came = useRef(1);
  /** Nobody had played here on this phone when this opened. */
  const firstHere = useRef(false);
  useEffect(() => {
    const off = () => void (came.current = 1);
    window.addEventListener("pointerdown", off, true);
    window.addEventListener("keydown", off, true);
    return () => (window.removeEventListener("pointerdown", off, true), window.removeEventListener("keydown", off, true));
  }, []);
  // The game he was in if the phone cut one off, else a new one against the row's next man: written down as begun before it is drawn.
  const [run, setRun] = useState<OneGame>(() => {
    // (Opened from the card where a rematch waits: that one.)
    firstHere.current = neverHere();
    const kept = keptOne(phone()).game, back = backOne(phone(), newSeed(), you);
    const g = (back ?? beginOne(phone(), neverHere() ? hisBall(newSeed()) : newSeed(), you)).game;
    // (A new man comes in. One he was already playing, or plays again, is standing there.)
    if (!kept && !back) comes.current = g;
    hisCourt(g.number);
    return g;
  });
  const man = useMemo(() => oneMan(run.number), [run.number]);
  useDressed(() => oneOutfits(man, myOutfit(), me.id), run.seed);
  useEffect(() => {
    hisCourt(run.number);
    return () => setParkCourt(null);
  }, [run.number]);
  /** Nothing moves while he is asked whether he wants to leave. */
  const hold = useRef(false);
  const [asking, setAsking] = useState(false);
  const ask = useCallback((v: boolean) => {
    hold.current = v;
    setAsking(v);
  }, []);
  /** How it ended, from the moment it is won or lost. */
  const [ended, setEnded] = useState<Ended | null>(null);
  const [shown, game] = useMemo<[OnlineGame, ParkGame]>(() => {
    // (His very first game here: a wide gold on the bar until his first basket.)
    const setup = { ...oneSetup(me, run.number, run.seed), ...(firstBasket(phone(), "one", firstHere.current) ? { wide: true } : {}) };
    const game = run.save ? ParkGame.load(setup, run.save) : new ParkGame(setup);
    came.current = comes.current === run && !run.save ? 0 : 1;
    const sim = game.sim;
    let score = sim.score[0] + sim.score[1];
    let wide = game.wide;
    const has = () => game.has(0);
    const pad: Pad = {
      stick: (dx, dy) => game.stick(0, dx, dy),
      // (There is nobody to screen for or to pass to: off the ball the big button jumps for a loose one, the rest do nothing.)
      shootDown: () => (has() || sim.loose() ? game.shootDown(0) : undefined),
      shootUp: () => game.shootUp(0),
      pass: () => undefined,
      dribble: (kind, lr) => (has() ? game.dribble(0, kind, lr) : undefined),
      callPlay: () => undefined,
      contest: () => game.contest(0),
      steal: () => game.steal(0),
      swap: () => undefined,
      take: () => undefined,
      callCover: () => undefined,
    };
    const t = man.team;
    let acc = 0;
    const online: OnlineGame = {
      sim,
      team: 0,
      pad,
      // (The end is said here, after the last basket has been seen.)
      quiet: true,
      alone: true,
      kits: [US, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: man.player.n }],
      note: `${man.player.n} · first to ${ONE.to}`,
      final: () => sim.final(),
      career: () => {
        const me = game.manOf(0);
        if (!me) return null;
        // (There is nobody else to take: that button came up for half a second after every basket of his.)
        if (me.side === 1) return { big: "BLOCK", top: "STEAL", low: "", cards: false };
        return { big: game.checking ? "CHECK" : game.cleared ? "SHOOT" : "TAKE IT BACK", top: "", low: "MOVE", cards: false };
      },
      nextIn: () => (came.current < 1 ? came.current : null),
      frame(dt, there) {
        if (isPaused() || hold.current || game.over) return;
        // (The game waits for him; the clock only runs once the court is there to see him on.)
        if (came.current < 1) {
          if (there !== false) came.current = Math.min(1, came.current + Math.min(dt, 0.1) / COMES.secs);
          return;
        }
        acc += Math.min(dt, 0.1);
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          game.step();
          if (wide && (game.over || !game.wide)) (wide = false), firstDone(phone(), "one");
          if (!game.over) continue;
          // Counted the moment it is won or lost, once: closing the app on the last basket doesn't take it away, or give it back.
          acc = 0;
          metMan(phone(), man, sim.score[0] < sim.score[1]);
          didToday("played:cage", sim.score[0] > sim.score[1]);
          setEnded(endOne(phone(), [sim.score[0], sim.score[1]]));
          return;
        }
        const now = sim.score[0] + sim.score[1];
        if (now === score) return;
        score = now;
        keepOne(phone(), game.save());
      },
    };
    return [online, game];
  }, [me, run, man]);
  /** The next man after a win, the same one if he may run it back, the first again when the row is over: a new game, begun as it opens. */
  const next = useCallback(() => {
    ask(false);
    setEnded(null);
    // (The same man again, once a row, if that is on offer: one-kept.ts knows.)
    const back = backOne(phone(), newSeed(), you);
    const g = (back ?? beginOne(phone(), newSeed(), you)).game;
    comes.current = back ? null : g;
    setRun(g);
  }, [ask, you]);
  // Leaving in the middle is asked about once; after the end there is nothing to lose.
  const leave = useCallback(() => (game.over ? onDone() : ask(true)), [game, onDone, ask]);
  return (
    <NbaPractice
      key={`${run.number}:${run.seed}`}
      onClose={leave}
      online={{
        ...shown,
        over: (
          <Hud
            game={game}
            hold={hold}
            asking={asking}
            ended={ended}
            onAway={() => keepOne(phone(), game.save())}
            onLeave={leave}
            onStay={() => ask(false)}
            onWalk={() => {
              // (Left on purpose: that is a loss, and the row is over.)
              endOne(phone(), null);
              onDone();
            }}
            onNext={next}
            against={man.player.n}
            tells={habitLine(man.player.n, man.habit)}
            onDone={onDone}
          />
        ),
      }}
    />
  );
}

/** How long NEXT BASKET WINS stands (ms). */
const NEXT_WINS = 3200;
/** What the court's own screen doesn't say here: who has to take it back, "Leave?", and how it ended. */
function Hud({ game, hold, asking, ended, against, tells, onAway, onLeave, onStay, onWalk, onNext, onDone }: {
  game: ParkGame;
  hold: RefObject<boolean>;
  asking: boolean;
  ended: Ended | null;
  /** The app is going away: keep the game. */
  onAway: () => void;
  onLeave: () => void;
  onStay: () => void;
  onWalk: () => void;
  onNext: () => void;
  /** What this man always does: said if he has won. */
  tells: string;
  against: string;
  onDone: () => void;
}) {
  const [, tick] = useState(0);
  const [seen, setSeen] = useState(false);
  // After four minutes the next basket wins: said once, as it begins. (A game that comes back already there doesn't say it again.)
  const late = useRef<{ game: ParkGame; was: boolean; until: number }>({ game, was: game.sudden, until: 0 });
  if (late.current.game !== game) late.current = { game, was: game.sudden, until: 0 };
  if (game.sudden && !late.current.was) late.current = { game, was: true, until: Date.now() + NEXT_WINS };
  const nextWins = !game.over && Date.now() < late.current.until;
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 120);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!ended) return setSeen(false);
    const id = setTimeout(() => setSeen(true), arcadeOn() ? 0 : LAST_LOOK); // (new look: AfterShow waits, and a tap skips)
    return () => clearTimeout(id);
  }, [ended]);

  // A call, the home button, the screen going dark: it waits on Pause until he taps Resume.
  const away = useRef(() => undefined as void);
  const pause = usePause(onLeave);
  away.current = () => {
    if (game.over) return;
    onAway();
    game.stick(0, 0, 0);
    if (!isPaused() && !hold.current) pause();
  };
  useEffect(() => {
    const gone = () => document.visibilityState === "hidden" && away.current();
    const left = () => away.current();
    document.addEventListener("visibilitychange", gone);
    window.addEventListener("pagehide", left);
    return () => {
      document.removeEventListener("visibilitychange", gone);
      window.removeEventListener("pagehide", left);
    };
  }, []);

  if (game.over)
    return (
      <>
        {/* (Nothing is left to press on the court.) */}
        <style>{OVER}</style>
        {ended && seen && (
          <AfterShow ms={4500} plain>
          <div className="absolute inset-0 z-[70]" style={{ touchAction: "none" }}>
            <RowEnd again={ended.back} against={against} tells={tells} won={ended.won} lost={ended.lost} best={ended.best} onNext={onNext} onLeave={onDone} />
          </div>
          </AfterShow>
        )}
      </>
    );
  if (asking)
    return (
      <div
        role="dialog"
        aria-label="Leave?"
        className="absolute inset-0 z-[70] flex items-center justify-center bg-background/75 p-4"
        style={{ touchAction: "none" }}
      >
        <div className="w-[min(420px,92%)] rounded-2xl border border-border bg-background p-5 text-center">
          <p className="font-display text-4xl leading-none">Leave?</p>
          <p className="mt-2 text-[15px] leading-snug">Walking out is a loss. Your streak ends here.</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button type="button" onClick={onWalk} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold">
              Leave
            </button>
            <button type="button" onClick={onStay} className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
              Keep playing
            </button>
          </div>
        </div>
      </div>
    );
  const sim = game.sim;
  // (His own is said at the arc: practice.tsx.)
  const his = !(game.cleared || game.checking || sim.phase !== "live" || sim.offTeam === 0);
  if (!his && !nextWins) return null;
  return (
    <>
      {nextWins && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] z-20 flex justify-center">
          {/* (The court's own pop, held as long as the words stand: by itself it is gone in a second and a half.) */}
          <span className="nbp-pop rounded-2xl border border-border bg-background/85 px-5 py-2 font-display text-4xl leading-none text-primary" style={{ animationDuration: `${NEXT_WINS}ms` }}>NEXT BASKET WINS</span>
        </div>
      )}
      {his && (
        <div className="pointer-events-none absolute left-[max(0.75rem,var(--side-l,0px))] top-[66px] z-20 flex flex-col items-start gap-1.5">
          <span className="rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
            HE HAS TO TAKE IT BACK
          </span>
        </div>
      )}
    </>
  );
}
