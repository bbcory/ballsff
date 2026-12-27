/**
 * Park with a friend, on the phone that did not make the room: the game is kept here when the room puts it away, until
 * this person has seen how it ended. The maker finished it while this phone was away: the end card. The maker left it
 * in the middle: the score, and who left (in place of the game's screen just vanishing into the room).
 */
import { useEffect, useRef, useState } from "react";
import type { ParkRoomView } from "./use-room";

type Game = NonNullable<ParkRoomView["game"]>;

/**
 * Which game this phone holds on to, and which it shows. Only a friend's phone takes one to keep. It is let go by `done`,
 * or by leaving the room; never because this phone became the room's maker meanwhile (the maker closed it or went dark).
 * `said`: "X left the game" is up for this game, so it stays until this person taps Back, whatever the room does next.
 */
export function keptStep<G extends { go: { seed: number } }>(o: { kept: G | null; now: G | null; host: boolean; out: boolean; said: number }) {
  const stuck = !!o.kept && o.said === o.kept.go.seed && o.now?.go.seed !== o.said;
  const keep = o.out ? null : !o.host && o.now && !stuck && o.kept?.go.seed !== o.now.go.seed ? o.now : o.kept;
  const game = stuck && !o.out ? keep : (o.now ?? keep);
  return { keep, game, putAway: !!game && (stuck || !o.now) };
}

export function useKeptGame(room: ParkRoomView) {
  const [kept, setKept] = useState<Game | null>(null);
  /** The game "X left" was last said of. */
  const said = useRef(-1);
  /** `putAway`: the room has put away the game this phone is still in. */
  const { keep, game, putAway } = keptStep({ kept, now: room.game, host: room.host, out: room.at === "door", said: said.current });
  // (The room hands out a new object for the same game every time: only another game is taken.)
  if (keep?.go.seed !== kept?.go.seed) setKept(keep);
  /** The game as this phone's screen last had it: the two teams' points, the maker's first, and whether it was over. */
  const seen = useRef({ seed: -1, score: [0, 0] as [number, number], over: false });
  const tally = (score: readonly number[], over: boolean) => {
    if (game) seen.current = { seed: game.go.seed, score: [score[0] ?? 0, score[1] ?? 0], over };
  };
  const done: ParkRoomView["done"] = (result) => {
    said.current = -1;
    setKept(null);
    room.done(result, game?.go);
  };
  const mine = !!game && !!game.go.away?.includes(game.me.id) ? 1 : 0;
  const end = putAway && room.ended?.seed === game!.go.seed ? room.ended : null;
  useEffect(() => {
    if (!end) return;
    done({
      won: end.score[mine]! > end.score[1 - mine]!,
      score: [end.score[mine]!, end.score[1 - mine]!],
      makerGone: false,
      stats: end.stats,
    });
    // (Once for that game: `done` lets go of it.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [end?.seed]);
  const s = seen.current.seed === game?.go.seed ? seen.current : null;
  /** Show this in place of the game: who left, and the score as it stood. */
  const left =
    putAway && !end && !s?.over
      ? {
          who: game!.names[0] || "Your friend",
          score: [s?.score[mine] ?? 0, s?.score[1 - mine] ?? 0] as [number, number],
          back: () => done(),
          // (Said on the screen: from here it waits for Back. TWO ON TWO shows none of this and plays on as before.)
          shown: () => void (said.current = game!.go.seed),
        }
      : null;
  return { game, left, done, tally };
}

/** `score`: this phone's points first, as on the end card. */
export function LeftGame({ who, score, back, shown }: { who: string; score: [number, number]; back: () => void; shown?: () => void }) {
  useEffect(() => shown?.());
  const [mine, theirs] = score;
  const stood = mine > theirs ? "You were ahead" : mine < theirs ? "You were behind" : "It was tied";
  return (
    <div className="fixed inset-0 z-[120] flex flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
      <p role="status" className="text-xl font-bold">
        {who} left the game
      </p>
      <p className="text-3xl font-black tabular-nums">{`${stood} ${mine} - ${theirs}`}</p>
      <button
        type="button"
        onClick={back}
        className="min-h-14 w-full max-w-xs rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground"
      >
        Back
      </button>
    </div>
  );
}

/** TWO ON TWO, the field standing: the friend is not heard. Once they have never been heard for a long while (net/two-mates.ts), this person may go on. */
export function FriendWait({ never, passed = false, carryOn, leave }: { never: boolean; /** The friend stopped waiting and plays on with the computer. */ passed?: boolean; carryOn: () => void; leave: () => void }) {
  return (
    <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-2">
      <span role="status" className="max-w-xs rounded-xl bg-background/85 px-5 py-3 text-center font-display text-2xl text-foreground">
        {passed ? "Your friend is playing on with a computer teammate" : "Waiting for your friend"}
      </span>
      {never && (
        <div className="pointer-events-auto flex w-full max-w-xs flex-col gap-2 px-4">
          <button type="button" onClick={carryOn} className="min-h-12 rounded-2xl bg-primary px-5 font-bold text-primary-foreground">
            Play with a computer teammate
          </button>
          <button type="button" onClick={leave} className="min-h-12 rounded-2xl border border-border bg-background/90 px-5 font-semibold text-foreground">
            Leave
          </button>
        </div>
      )}
    </div>
  );
}
