/**
 * After a game with friends: who won, one line for each person, and what comes next, with the squad still standing there. Everybody
 * says whether he is in; whoever holds the game chooses. It holds nothing: the room (use-room.ts) fills `AfterView`.
 */
import { Check } from "lucide-react";
import { useState } from "react";
import { Page } from "./room-page";
import { parkTeam } from "@/lib/park/game/teams";
import { type RoomView, standing } from "./room-look";
import { SquadStage } from "./squad-stage";

export interface EndStats {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tpm: number;
}
export interface AfterView {
  won: boolean;
  /** This phone's team first. */
  score: readonly [number, number];
  /** The computer team that was played, and the one after it when they won and there is one. */
  team: string;
  next: string | null;
  /** Has this person said he is in. */
  mine: "ask" | "in";
  /** For whoever holds the game, once he is in: who hasn't said so yet. */
  waitingFor: readonly string[];
  /** People only. `mine`: on this phone's team. `inNext`: has said he is in. Left out when the numbers aren't the whole game's. */
  people?: readonly { name: string; you: boolean; mine: boolean; inNext?: boolean; s: EndStats }[];
  /** Five on five in the Old Gym (`team` is no park team then): whether their five stays on, and how many it has won in a row. */
  gym?: { stays: boolean; row: number } | undefined;
  /** People were on both teams. */
  versus?: boolean;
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
/** What is said under the score. */
export const underScore = (a: Pick<AfterView, "gym" | "versus" | "team">): string => {
  if (a.gym) return a.gym.stays ? `Your five stay on${a.gym.row > 1 ? `: ${a.gym.row} in a row` : ""}` : "Your five sit down. New teammates next game";
  return a.versus ? "Against each other" : `Against ${parkTeam(a.team).name}`;
};
/** "Dre", "Dre and Tommy", "Dre, Tommy and Sam". */
export const names = (n: readonly string[]) => (n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`);

export function RoomEnd({ room, after }: { room: RoomView; after: AfterView }) {
  const [asking, setAsking] = useState(false);
  const others = [...room.seats, ...(room.others ?? [])].some((s) => s.kind === "person" && !s.you);
  const next = room.host && room.nextTeam && after.next ? parkTeam(after.next) : undefined;
  const lines = [...(after.people ?? [])].sort((a, b) => Number(b.mine) - Number(a.mine) || b.s.pts - a.s.pts);
  const full = lines.length > 4;
  // (Alone there is nobody to leave behind.)
  const leave = () => (others ? setAsking(true) : room.leave());
  const out = (
    <button type="button" className="rx-alt" onClick={leave}>
      Leave
    </button>
  );
  const toRoom = room.host && room.closeAfter;
  return (
    <Page
      title={room.host ? "Your game" : `${room.by}'s game`}
      onBack={leave}
      fill
      right={
        toRoom && !asking ? (
          <button type="button" onClick={toRoom} className="min-h-11 rounded-2xl px-3 text-[15px] font-bold">
            {after.gym ? "Change game" : "Change team"}
          </button>
        ) : undefined
      }
      foot={
        asking ? (
          <div>
            <p className="mb-2 text-center text-[16px] font-bold">Leave? The others can play on.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="rx-alt" onClick={room.leave}>
                Leave
              </button>
              <button type="button" className="rx-cta" onClick={() => setAsking(false)}>
                Stay
              </button>
            </div>
          </div>
        ) : after.mine === "in" ? (
          <div>
            <p role="status" className="mb-2 text-center text-[16px] font-bold leading-snug">
              {!room.host ? `Waiting for ${room.by} to start the next one` : after.waitingFor.length ? `Waiting for ${names(after.waitingFor)}` : "Starting"}
            </p>
            <div className={`grid gap-2 ${room.host && after.waitingFor.length ? "grid-cols-2" : ""}`}>
              {room.host && after.waitingFor.length > 0 && (
                <button type="button" className="rx-cta" onClick={() => room.again?.()}>
                  {after.waitingFor.length > 1 ? "Start without them" : `Start without ${after.waitingFor[0]}`}
                </button>
              )}
              {out}
            </div>
          </div>
        ) : (
          <div className={`grid grid-cols-2 gap-2 ${next ? "landscape:grid-cols-[2fr_1fr_1fr]" : ""}`}>
            {next && (
              <button type="button" className="rx-cta col-span-2 landscape:col-span-1" onClick={() => room.nextTeam?.()}>
                Next: {next.name}
              </button>
            )}
            <button type="button" className={next ? "rx-alt" : "rx-cta"} onClick={() => room.again?.()}>
              {after.gym?.stays ? "Next five" : "Play again"}
            </button>
            {out}
          </div>
        )
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:gap-5 landscape:mx-[min(0px,calc((36rem-100vw+var(--ends,0px))/2+1.4rem))]">
        <div className="min-h-0 min-w-0 flex-1">
          <SquadStage men={standing(room.seats, room.side)} label="Your squad" />
        </div>
        <div className="landscape:grid landscape:w-[50%] landscape:grid-cols-[minmax(0,1fr)] landscape:overflow-y-auto landscape:[align-content:safe_center]">
          <div className="text-center">
            <p className={`flex items-baseline justify-center gap-4 font-display text-6xl leading-none ${full ? "landscape:text-4xl" : "landscape:text-[clamp(2.25rem,7vw,3rem)]"}`}>
              <span className={after.won ? "text-success" : ""}>{after.won ? "You won" : "You lost"}</span>
              <span className="tabular-nums">
                {after.score[0]} - {after.score[1]}
              </span>
            </p>
            <p className="mt-1 text-[15px] leading-tight text-muted-foreground">{underScore(after)}</p>
          </div>
          <ul className="mt-2 landscape:mt-1" aria-label="How everybody played">
            {lines.map((f, k) => (
              <li key={k} className={`flex items-baseline gap-3 rounded-xl px-3 py-1.5 ${full ? "landscape:py-0" : "landscape:py-1"} ${f.you ? "bg-surface-2" : ""} ${k > 0 && lines[k - 1]!.mine !== f.mine ? "mt-1.5 landscape:mt-1" : ""}`}>
                <b className="min-w-0 flex-1 truncate text-[16px]">
                  {f.you ? "You" : f.name}
                  {f.inNext && <Check className="ml-1.5 inline h-4 w-4 text-success" role="img" aria-label="in for the next one" />}
                </b>
                <span className="text-[14px] text-muted-foreground">{bestOf(f.s)}</span>
                <b className="w-[5.2rem] text-right text-[16px] tabular-nums">{many(f.s.pts, "point")}</b>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Page>
  );
}
