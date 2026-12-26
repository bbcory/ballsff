/**
 * The end of a game with friends, over the court: who won, one line for each person, and what comes next. Whoever made the game
 * chooses; everybody else waits and goes into the next one by himself. It holds nothing: friends.tsx fills `EndView`.
 */
import { useState } from "react";
import { PARK_TEAMS, parkTeam } from "@/lib/park/game/teams";

export interface EndStats {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tpm: number;
}
export interface EndView {
  /** This phone's team first. */
  score: readonly [number, number];
  /** The computer team's id (with people on both teams: whose court it was). */
  foe: string;
  /** People on both teams. */
  versus?: boolean;
  /** People only. `mine`: on this phone's team. */
  friends: readonly { name: string; you: boolean; mine: boolean; s: EndStats }[];
  host: boolean;
  /** Who made the game. */
  by: string;
  /** He has left, so there is no next one. */
  gone?: boolean;
  again(): void;
  next(team: string): void;
  leave(): void;
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
/** The best thing he did besides his points: what is rarest counts most. Nothing when there was nothing. */
export function bestOf(s: EndStats): string {
  const all: [number, string][] = [
    [s.blk * 2.2, many(s.blk, "block")],
    [s.stl * 2, many(s.stl, "steal")],
    [s.tpm * 1.6, many(s.tpm, "three")],
    [s.ast * 1.5, many(s.ast, "assist")],
    [s.reb, many(s.reb, "rebound")],
  ];
  const top = all.reduce((a, b) => (b[0] > a[0] ? b : a));
  return top[0] > 0 ? top[1] : "";
}
/** Who comes after this team, or nobody after the last. */
export const nextTeam = (id: string) => PARK_TEAMS[PARK_TEAMS.indexOf(parkTeam(id)) + 1];

export function RoomEnd({ end }: { end: EndView }) {
  const [asking, setAsking] = useState(false);
  const [us, them] = end.score;
  const won = us > them;
  const foe = parkTeam(end.foe);
  const next = won && !end.versus ? nextTeam(end.foe) : undefined;
  const others = end.friends.some((f) => !f.you);
  const by = end.by || "The one who made it";
  const lines = [...end.friends].sort((a, b) => Number(b.mine) - Number(a.mine) || b.s.pts - a.s.pts);
  return (
    <div role="dialog" aria-label={won ? "You win" : "You lost"} className="absolute inset-0 z-[80] flex items-end p-3 pb-[calc(var(--safe-bottom,0px)+12px)] landscape:items-stretch landscape:justify-end" style={{ touchAction: "none" }}>
      <div className="flex max-h-full w-full flex-col justify-center gap-3 rounded-3xl bg-background/90 p-4 landscape:w-[min(27rem,52%)]">
        <div className="text-center">
          <p className="flex items-baseline justify-center gap-4 font-display text-5xl leading-none">
            <span className={won ? "text-success" : ""}>{won ? "You win" : "You lost"}</span>
            <span className="tabular-nums">
              {us} - {them}
            </span>
          </p>
          <p className="mt-1 text-[15px] text-muted-foreground">{end.versus ? "Against each other" : `Against ${foe.name}`}</p>
        </div>
        <ul className="min-h-0 overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
          {lines.map((f, k) => (
            <li key={k} className={`flex items-baseline gap-3 rounded-xl px-3 py-1.5 ${f.you ? "bg-surface-2" : ""} ${k > 0 && lines[k - 1]!.mine !== f.mine ? "mt-2" : ""}`}>
              <b className="min-w-0 flex-1 truncate text-[16px]">{f.you ? "You" : f.name}</b>
              <span className="text-[14px] text-muted-foreground">{bestOf(f.s)}</span>
              <b className="w-[5.2rem] text-right text-[16px] tabular-nums">{many(f.s.pts, "point")}</b>
            </li>
          ))}
        </ul>
        {asking ? (
          <div>
            <p className="mb-2 text-center text-[15px] font-bold">This closes the game for everybody.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="rx-alt" onClick={end.leave}>
                Leave
              </button>
              <button type="button" className="rx-cta" onClick={() => setAsking(false)}>
                Stay
              </button>
            </div>
          </div>
        ) : end.host ? (
          <div className="grid grid-cols-2 gap-2">
            {next && (
              <button type="button" className="rx-cta col-span-2" onClick={() => end.next(next.id)}>
                Next team: {next.name}
              </button>
            )}
            <button type="button" className={next ? "rx-alt" : "rx-cta"} onClick={end.again}>
              Again
            </button>
            <button type="button" className="rx-alt" onClick={() => (others ? setAsking(true) : end.leave())}>
              Leave
            </button>
          </div>
        ) : (
          <div>
            <p role="status" className="mb-2 text-center text-[16px] font-bold leading-snug">
              {end.gone ? `${by} left, so this game is closed.` : `Waiting for ${by} to start the next one`}
            </p>
            <button type="button" className="rx-alt" onClick={end.leave}>
              Leave
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
