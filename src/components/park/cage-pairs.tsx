/**
 * Park · TWO ON TWO at the Cage, the door: him and a mate he picks against two men of a park team, first to 11 (lib/park/game/pairs.ts).
 * Win and the next team's two come; lose and the row is over. The number to beat is wins in a row. Behind its own switch, off.
 * Kept on this phone: his mate, the row and his best. A game is not kept: leaving in the middle is a loss.
 */
import { AfterShow } from "@/components/rebuild/nba/gameday/after-show";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { ownerOf, setParkCourt } from "@/lib/park/court";
import { didToday } from "@/lib/city/coins";
import { ParkGame } from "@/lib/park/game/game";
import { afterPairs, bestPairs, keepPairs, keptPairs, matesOf, pairOfTwo, pairsSetup, TWOS, type MateId } from "@/lib/park/game/pairs";
import { CALLS, type PPlayer } from "@/lib/rebuild/nba/play/sim";

const STEP = 1 / 60;
const US: CourtKit = { c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" };
/** The last basket has this long to itself before the end is said. */
const LAST_LOOK = 2000;
const OVER = '.nbp-arcade :is(.nbp-shoot, [aria-label="Switch player"], [aria-label="Dribble move"], .nbp-you) { visibility: hidden }';
const newSeed = () => Math.floor(Math.random() * 1e6);
const KIND = (p: PPlayer) => (p.p === "PG" || p.p === "SG" ? "Guard" : p.p === "SF" ? "Wing" : "Big man");

/** `me`: his player (null = the stand-in). */
export function CagePairs({ me, onDone }: { me: PPlayer | null; onDone: () => void }) {
  const [kept, setKept] = useState(() => keptPairs());
  /** Null: he is picking. */
  const [mate, setMate] = useState<MateId | null>(null);
  const [seed, setSeed] = useState(newSeed);
  const mates = useMemo(() => matesOf(me), [me]);
  /** Which two he plays: the row's next as a game begins, and the same until the next game begins (the row moves when this one ends). */
  const [number, setNumber] = useState(() => kept.row + 1);
  const them = useMemo(() => pairOfTwo(number), [number]);
  useEffect(() => {
    setParkCourt("cage", false, ownerOf(them.team), number - 1);
    return () => setParkCourt(null);
  }, [them, number]);
  const hold = useRef(false);
  const [asking, setAsking] = useState(false);
  const ask = useCallback((v: boolean) => {
    hold.current = v;
    setAsking(v);
  }, []);
  /** How it ended, once it is won or lost; `seen` once the last basket has been looked at. */
  const [ended, setEnded] = useState<{ won: boolean; score: readonly [number, number]; row: number; best: number } | null>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ended) return setSeen(false);
    const id = setTimeout(() => setSeen(true), arcadeOn() ? 0 : LAST_LOOK); // (new look: AfterShow waits, and a tap skips)
    return () => clearTimeout(id);
  }, [ended]);
  const count = useCallback((score: readonly [number, number] | null) => {
    const k = keptPairs(), r = afterPairs(k, score);
    const next = { row: r.row, best: r.best, mate: k.mate };
    keepPairs(next);
    setKept(next);
    return { won: r.won, row: r.row, best: bestPairs(r) };
  }, []);
  const made = useMemo<[OnlineGame, ParkGame] | null>(() => {
    if (mate === null) return null;
    const game = new ParkGame(pairsSetup(me, mate, number, seed));
    const sim = game.sim, t = them.team;
    const mine = () => ({ me: game.manOf(0), has: game.has(0) });
    const pad: Pad = {
      stick: (dx, dy) => game.stick(0, dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
      shootDown: () => (mine().has || sim.loose() ? game.shootDown(0) : game.call(0, CALLS.pick)),
      shootUp: () => game.shootUp(0),
      pass: (to = -1) => (mine().has ? game.pass(0, to) : game.call(0, CALLS.ball)),
      dribble: (kind, lr) => (mine().has ? game.dribble(0, kind, lr) : game.call(0, CALLS.cut)),
      callPlay: () => undefined,
      contest: () => game.contest(0),
      steal: () => game.steal(0),
      swap: () => game.swap(0),
      take: () => undefined,
      callCover: () => undefined,
    };
    let acc = 0;
    const online: OnlineGame = {
      sim,
      team: 0,
      pad,
      quiet: true,
      alone: true,
      kits: [US, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: t.name }],
      note: `${t.name} · first to ${TWOS.to}`,
      final: () => sim.final(),
      career: () => {
        const { me: man, has } = mine();
        if (!man) return null;
        if (man.side === 1) return { big: "BLOCK", top: "STEAL", low: sim.handler()?.man !== man.i ? "TAKE" : "", cards: false };
        return has ? { big: game.checking ? "CHECK" : game.cleared ? "SHOOT" : "TAKE IT BACK", top: "PASS", low: "MOVE", cards: false } : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      frame(dt) {
        if (isPaused() || hold.current || game.over) return;
        acc += Math.min(dt, 0.1);
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          game.step();
          if (!game.over) continue;
          // Counted the moment it is won or lost, once.
          acc = 0;
          const score = [sim.score[0], sim.score[1]] as const;
          didToday("played:cage", score[0] > score[1]);
          setEnded({ ...count(score), score });
          return;
        }
      },
    };
    return [online, game];
  }, [me, mate, number, seed, them, count]);
  const pick = (m: MateId) => {
    const next = { ...keptPairs(), mate: m };
    keepPairs(next);
    setKept(next);
    setNumber(next.row + 1);
    setSeed(newSeed());
    setEnded(null);
    setMate(m);
  };
  if (!made)
    return (
      <div role="dialog" aria-label="Pick your mate" className="fixed inset-0 z-[70] flex items-center justify-center bg-background p-4">
        <div className="w-[min(460px,94%)] text-center">
          <p className="font-display text-4xl leading-none">Two on two</p>
          <p className="mt-2 text-[15px] leading-snug text-muted-foreground">
            The Cage, first to {TWOS.to}. Next up: {them.team.name}.{bestPairs(kept) ? ` Your best: ${bestPairs(kept)} in a row.` : ""}
          </p>
          <p className="mt-4 text-sm font-bold tracking-wide">PICK YOUR MATE</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {mates.map((p, i) => (
              <button key={p.id} type="button" onClick={() => pick(i as MateId)} className={`min-h-16 rounded-2xl border px-4 py-3 font-bold ${kept.mate === i ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface"}`}>
                <span className="block text-lg leading-tight">{p.n}</span>
                <span className="block text-xs font-normal opacity-80">{KIND(p)}</span>
              </button>
            ))}
          </div>
          <button type="button" onClick={onDone} className="mt-4 min-h-12 w-full rounded-2xl border border-border bg-surface px-4 font-bold">
            Back
          </button>
        </div>
      </div>
    );
  const [shown, game] = made;
  const leave = () => (game.over ? onDone() : ask(true));
  return (
    <NbaPractice
      key={`${number}:${seed}:${mate}`}
      onClose={leave}
      online={{
        ...shown,
        over: game.over ? (
          <>
            <style>{OVER}</style>
            {ended && seen && (
              <AfterShow ms={4500} plain>
              <div role="dialog" aria-label={ended.won ? "You won" : "You lost"} className="absolute inset-0 z-[70] flex items-center justify-center bg-background/80 p-4" style={{ touchAction: "none" }}>
                <div className="w-[min(420px,92%)] rounded-2xl border border-border bg-background p-5 text-center">
                  <p className="font-display text-4xl leading-none">{ended.won ? "You won" : "You lost"}</p>
                  <p className="mt-2 text-[15px] leading-snug">
                    {ended.score[0]} to {ended.score[1]} against {them.team.name}. {ended.won ? `${ended.row} in a row.` : "The row is over."} Best: {ended.best}.
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <button type="button" onClick={onDone} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold">
                      Leave
                    </button>
                    <button type="button" onClick={() => (ask(false), setEnded(null), setNumber(keptPairs().row + 1), setSeed(newSeed()))} className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
                      {ended.won ? "Next two" : "Again"}
                    </button>
                  </div>
                  {/* (His mate, and the way to another: as TWO ON TWO at the Lot has it for the quarterback.) */}
                  <button type="button" onClick={() => (ask(false), setNumber(keptPairs().row + 1), setMate(null))} className="mt-3 min-h-11 px-3 text-sm font-bold text-muted-foreground underline underline-offset-4">
                    {mates[mate ?? 0].n}. Change
                  </button>
                </div>
              </div>
              </AfterShow>
            )}
          </>
        ) : asking ? (
          <div role="dialog" aria-label="Leave?" className="absolute inset-0 z-[70] flex items-center justify-center bg-background/75 p-4" style={{ touchAction: "none" }}>
            <div className="w-[min(420px,92%)] rounded-2xl border border-border bg-background p-5 text-center">
              <p className="font-display text-4xl leading-none">Leave?</p>
              <p className="mt-2 text-[15px] leading-snug">Walking out is a loss. Your row ends here.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button type="button" onClick={() => (count(null), onDone())} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold">
                  Leave
                </button>
                <button type="button" onClick={() => ask(false)} className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
                  Keep playing
                </button>
              </div>
            </div>
          </div>
        ) : null,
      }}
    />
  );
}
