/**
 * Park with a friend, on the phone that did not make the room: the game is kept here when the room puts it away, until
 * this person has seen how it ended. The maker finished it while this phone was away: the end card. The maker left it
 * in the middle: the score, and who left (in place of the game's screen just vanishing into the room).
 */
import { useEffect, useRef, useState } from "react";
import type { ParkRoomView } from "./use-room";

type Game = NonNullable<ParkRoomView["game"]>;

export function useKeptGame(room: ParkRoomView) {
  const [kept, setKept] = useState<Game | null>(null);
  const now = room.game;
  const out = room.at === "door";
  if (!room.host && now && kept?.go.seed !== now.go.seed) setKept(now);
  if (kept && (out || room.host)) setKept(null);
  const game = now ?? (out || room.host ? null : kept);
  /** The room has put away the game this phone is still in. */
  const putAway = !now && !!game;
  /** The game as this phone's screen last had it: the two teams' points, the maker's first, and whether it was over. */
  const seen = useRef({ seed: -1, score: [0, 0] as [number, number], over: false });
  const tally = (score: readonly number[], over: boolean) => {
    if (game) seen.current = { seed: game.go.seed, score: [score[0] ?? 0, score[1] ?? 0], over };
  };
  const done: ParkRoomView["done"] = (result) => {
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
        }
      : null;
  return { game, left, done, tally };
}

/** `score`: this phone's points first, as on the end card. */
export function LeftGame({ who, score, back }: { who: string; score: [number, number]; back: () => void }) {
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
export function FriendWait({ never, carryOn, leave }: { never: boolean; carryOn: () => void; leave: () => void }) {
  return (
    <div className="absolute inset-x-0 top-1/3 flex flex-col items-center gap-2">
      <span role="status" className="rounded-xl bg-background/85 px-5 py-3 font-display text-2xl text-foreground">
        Waiting for your friend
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
