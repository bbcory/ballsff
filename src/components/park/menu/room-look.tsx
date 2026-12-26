/**
 * Inviting friends and waiting together, as the Park menu draws it (scripts/athlete/park/menu.tsx, screens 4 and 5): your squad stands
 * there in their clothes, the code is the biggest thing on the screen, and there is one big button. It holds nothing itself: the room is
 * `useParkRoom` (components/park/use-room.ts), and `RoomView` is the part of it this needs.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactNode, useState } from "react";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { readOutfit } from "@/components/park/clothes/wear";
import { Page } from "@/components/rebuild/app/frame";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import { SquadStage, type StageMan } from "./squad-stage";

export interface RoomSeatView {
  name: string;
  kind: "person" | "computer";
  you: boolean;
  host: boolean;
  ready: boolean;
  outfit?: string;
}
export interface RoomView {
  at: string;
  code: string;
  seats: RoomSeatView[];
  host: boolean;
  by: string;
  team: string;
  playedOne: boolean;
  make(): void;
  join(code: string): void;
  pick(team: string): void;
  ready(on: boolean): void;
  start(): void;
  leave(): void;
  /** People on both teams. All of it together, or none of it: a room without it is the squad against the computer. */
  versus?: boolean;
  setVersus?(on: boolean): void;
  /** The other team's three, when `versus` is on. `seats` is always your own team. */
  others?: RoomSeatView[];
  /** Go to the other team, if it has a spot. Not for whoever made the game. */
  swap?(): void;
}
/** Codes are five letters, never I or O. */
const LETTERS = 5;
const clean = (t: string) => t.toUpperCase().replace(/[^A-Z]|[IO]/g, "").slice(0, LETTERS);

/** Who stands on each spot. Until people bring their own players, the three stand-ins, in what each friend wears. */
export function standing(seats: readonly RoomSeatView[]): StageMan[] {
  return testSquad().map((p, i) => {
    const s = seats[i];
    const here = !s || s.kind === "person";
    return { id: p.id, ht: p.ht, wt: p.wt ?? 215, num: p.j, outfit: readOutfit(s?.outfit) ?? SQUAD_NOW[p.id], ...(here ? {} : { dark: true }) };
  });
}
/** What stands under a man: his name, and one word about him. */
export const wordFor = (s: RoomSeatView): string => (s.kind === "computer" ? "Open spot" : s.host ? "Host" : s.ready ? "Ready" : "Getting ready");

const WHY: Record<string, string> = {
  none: "No game with that code. Check the letters and try again.",
  full: "That game already has three players.",
  started: "That game has already started.",
};
const Say = ({ children }: { children: ReactNode }) => (
  <p role="status" className="text-center text-[17px] leading-snug">
    {children}
  </p>
);

export function RoomLook({ room, onClose }: { room: RoomView; onClose: () => void }) {
  const [joining, setJoining] = useState(false);
  const [typed, setTyped] = useState("");
  if (room.at === "in") return <Waiting room={room} />;
  if (room.at === "looking")
    return (
      <Page title="Park" onBack={room.leave}>
        <Say>{room.host ? "Making your game" : `Looking for game ${room.code}`}</Say>
      </Page>
    );
  if (room.at !== "door")
    return (
      <Page
        title="Park"
        onBack={room.leave}
        foot={
          <button type="button" className="rx-cta" onClick={room.leave}>
            Try again
          </button>
        }
      >
        <Say>{room.at === "gone" ? `${room.by || "The one who made it"} left, so this game is closed.` : (WHY[room.at] ?? "Something went wrong. Try again.")}</Say>
      </Page>
    );
  if (joining)
    return (
      <Page title="Join a friend" onBack={() => setJoining(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.length === LETTERS) room.join(typed);
          }}
        >
          <label htmlFor="park-code" className="block text-center font-display text-4xl leading-none">
            What's their code?
          </label>
          <input id="park-code" value={typed} onChange={(e) => setTyped(clean(e.target.value))} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} autoFocus className="mt-5 h-20 w-full rounded-3xl border-2 border-border bg-surface pl-[0.35em] text-center font-display text-6xl tracking-[0.35em] focus:border-primary focus:outline-none" />
          <button type="submit" className="rx-cta mt-4" disabled={typed.length !== LETTERS}>
            Join
          </button>
        </form>
      </Page>
    );
  return (
    <Page
      title="Play with friends"
      onBack={onClose}
      fill
      foot={
        <div className="grid gap-2 landscape:grid-cols-2">
          <button type="button" className="rx-cta" onClick={room.make}>
            Make a game
          </button>
          <button type="button" className="rx-alt" onClick={() => setJoining(true)}>
            Join with a code
          </button>
        </div>
      }
    >
      <h2 className="text-center font-display text-5xl leading-none landscape:text-3xl">Fill your squad</h2>
      <p className="mt-1 text-center text-[16px] text-muted-foreground">Three of you against the computer. It takes any spot left empty.</p>
      <div className="min-h-0 flex-1">
        <SquadStage men={standing([])} label="Your squad" />
      </div>
    </Page>
  );
}

function Waiting({ room }: { room: RoomView }) {
  const me = room.seats.find((s) => s.you);
  const friends = [...room.seats, ...(room.versus ? (room.others ?? []) : [])].filter((s) => s.kind === "person" && !s.you);
  const late = friends.filter((s) => !s.host && !s.ready);
  const foe = parkTeam(room.team);
  const i = PARK_TEAMS.indexOf(foe);
  const go = (by: number) => room.pick(PARK_TEAMS[(i + by + PARK_TEAMS.length) % PARK_TEAMS.length]!.id);
  const versus = !!room.versus && (room.others?.length ?? 0) > 0;
  const them = versus ? room.others! : [];
  const people = [...room.seats, ...them].filter((s) => s.kind === "person").length;
  const open = [...room.seats, ...them].some((s) => s.kind === "computer");
  const spot = versus && !room.host && them.some((s) => s.kind === "computer");
  return (
    <Page
      title={room.host ? "Your game" : `${room.by}'s game`}
      onBack={room.leave}
      fill
      foot={
        room.host ? (
          <button type="button" className="rx-cta" onClick={room.start}>
            {room.playedOne ? "Play again" : friends.length ? "Play" : "Play with the computer"}
          </button>
        ) : (
          <button type="button" className={me?.ready ? "rx-alt" : "rx-cta"} aria-pressed={!!me?.ready} onClick={() => room.ready(!me?.ready)}>
            {me?.ready ? `Waiting for ${room.by} to start` : "I'm ready"}
          </button>
        )
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:items-stretch landscape:gap-5 landscape:mx-[min(0px,calc((36rem-100vw)/2+1.4rem))]">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <SquadStage men={standing(room.seats)} label="Your squad, waiting" />
          </div>
          <ul className="grid grid-cols-3 gap-1.5" aria-label="Your squad">
            {room.seats.map((s, k) => (
              <li key={k} className={`min-w-0 rounded-2xl px-1.5 py-2 text-center ${s.kind === "person" && (s.ready || s.host) ? "bg-success/20" : "bg-surface"}`}>
                <b className="block truncate text-[16px]">{s.you ? "You" : s.kind === "computer" ? "Computer" : s.name}</b>
                <span className="block truncate text-[13px] text-muted-foreground">{wordFor(s)}</span>
              </li>
            ))}
          </ul>
          {versus && (
            <div className="mt-2">
              <p className="mb-1 text-[15px] font-bold">Against</p>
              <ul className="grid grid-cols-3 gap-1.5" aria-label="The other team">
                {them.map((s, k) => (
                  <li key={k} className={`min-w-0 rounded-2xl px-1.5 py-1.5 text-center ${s.kind === "person" ? "bg-surface-2" : "bg-surface"}`}>
                    <b className={`block truncate text-[15px] ${s.kind === "person" ? "" : "font-semibold text-muted-foreground"}`}>{s.kind === "computer" ? "Computer" : s.name}</b>
                    <span className="block truncate text-[13px] text-muted-foreground">{wordFor(s)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <div className="grid content-center gap-3 landscape:w-[46%]">
          {room.host && room.setVersus && (
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Who you play">
              {([false, true] as const).map((on) => {
                // (More than three people don't fit on one team.)
                const no = !on && !!room.versus && people > 3;
                return (
                  <button key={String(on)} type="button" aria-pressed={!!room.versus === on} disabled={no} onClick={() => room.setVersus!(on)} className={`min-h-12 rounded-2xl px-2 text-[15px] font-bold leading-tight disabled:opacity-35 ${!!room.versus === on ? "bg-foreground text-background" : "bg-surface"}`}>
                    {on ? "Each other" : "The computer"}
                  </button>
                );
              })}
            </div>
          )}
          {spot && (
            <button type="button" className="rx-alt" onClick={() => room.swap?.()}>
              Switch teams
            </button>
          )}
          {open && (
            <div className="text-center">
              <p className="text-[15px] text-muted-foreground">{room.host ? "Friends join with this code" : "You can still bring somebody"}</p>
              <p className={`pl-[0.22em] font-display leading-none tracking-[0.22em] ${versus ? "text-5xl" : "text-7xl landscape:text-6xl"}`} aria-label={`Code ${room.code.split("").join(" ")}`}>
                {room.code}
              </p>
            </div>
          )}
          {!open && room.host && late.length > 0 && <Say>{late.map((s) => s.name).join(" and ")} {late.length > 1 ? "aren't" : "isn't"} ready yet. You can play anyway.</Say>}
          <div className="flex items-center gap-1 rounded-3xl bg-surface p-2" style={{ boxShadow: `inset 0 4px 0 ${foe.c}` }}>
            {room.host && (
              <button type="button" onClick={() => go(-1)} aria-label="The team before" className="grid h-14 w-12 shrink-0 place-items-center rounded-2xl active:bg-foreground/10">
                <ChevronLeft className="h-7 w-7" aria-hidden />
              </button>
            )}
            <div className="min-w-0 flex-1 py-1 text-center" aria-live="polite">
              <p className="text-[13px] text-muted-foreground">{versus ? "On the court of" : `You play, level ${foe.level} of 8`}</p>
              <p className="truncate font-display text-3xl leading-none">{foe.name}</p>
              {!versus && <p className="mt-1 text-[14px] leading-snug">{foe.weakness}</p>}
            </div>
            {room.host && (
              <button type="button" onClick={() => go(1)} aria-label="The next team" className="grid h-14 w-12 shrink-0 place-items-center rounded-2xl active:bg-foreground/10">
                <ChevronRight className="h-7 w-7" aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>
    </Page>
  );
}
