/**
 * Inviting friends and waiting together, as the Park menu draws it (scripts/athlete/park/menu.tsx, screens 4 and 5): your squad stands
 * there in their clothes, the code is the biggest thing on the screen, and there is one big button. It holds nothing itself: the room is
 * `useParkRoom` (components/park/use-room.ts), and `RoomView` is the part of it this needs.
 */
import { Check, ChevronLeft, ChevronRight, Send } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { readOutfit } from "@/components/park/clothes/wear";
import { Page } from "./room-page";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import { type AfterView, RoomEnd } from "./room-end";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { SquadStage, type StageMan } from "./squad-stage";

export interface RoomSeatView {
  name: string;
  kind: "person" | "computer";
  you: boolean;
  host: boolean;
  ready: boolean;
  /** His phone has said nothing for a little while; his place is kept. */
  away?: boolean | undefined;
  outfit?: string;
  /** His own career player, once his phone has said who that is. Without one the stand-in of this spot stands there. */
  man?: Pick<PPlayer, "j" | "ht" | "wt" | "look"> | undefined;
  /** Which man of the squad he is in the game, when that isn't his place in the row. */
  spot?: string | undefined;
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
  /** Three on three, or five on five in the Old Gym. Never the gym while people are on both teams. */
  mode?: "three" | "gym";
  setMode?(mode: "three" | "gym"): void;
  /** A game just ended: who won and who stays (room-end.tsx). */
  after?: AfterView | null;
  /** The others are in a game that started without this person. */
  without?: boolean;
  /** In for the same again. After a yes, from whoever holds the game: start without the ones who haven't answered. */
  again?(): void;
  /** Whoever holds the game: the same against `after.next`. */
  nextTeam?(): void;
  /** Puts that card away and shows the room. */
  closeAfter?(): void;
  /** Sends the code with the phone's own share sheet, or copies it. "no": neither happened. */
  share?(): Promise<"shared" | "copied" | "no">;
  /** People on both teams. All of it together, or none of it: a room without it is the squad against the computer. */
  versus?: boolean;
  setVersus?(on: boolean): void;
  /** The other team's three, when `versus` is on. `seats` is always your own team. */
  others?: RoomSeatView[];
  /** The team this phone is on, 0 the maker's. */
  side?: 0 | 1;
  /** Go to the other team, if it has a spot. Not for whoever made the game. */
  swap?(): void;
}
/** Codes are five letters, never I or O. */
const LETTERS = 5;
const clean = (t: string) => t.toUpperCase().replace(/[^A-Z]|[IO]/g, "").slice(0, LETTERS);

/** Who stands on each spot: everybody's own player, or the stand-in of that spot, in what he wears. */
export function standing(seats: readonly RoomSeatView[], side: 0 | 1 = 0): StageMan[] {
  const squad = testSquad();
  return squad.map((own, i) => {
    const s = seats[i];
    const p = squad.find((x) => x.id === s?.spot) ?? own;
    const here = !s || s.kind === "person";
    // (The spot's own id, as the game gives it: what a look leaves open is made up from it, so he is the same man on the court.)
    const man = here ? (s?.man ?? p) : p;
    return { id: side ? `away${i}` : p.id, ht: man.ht, wt: man.wt ?? 215, num: man.j, ...(man.look ? { look: man.look } : {}), outfit: readOutfit(s?.outfit) ?? SQUAD_NOW[p.id], ...(here ? {} : { dark: true }) };
  });
}
/** What stands under a man: his name, and one word about him. (An empty place reads "Computer, for now".) */
export const wordFor = (s: RoomSeatView): string => (s.kind === "computer" ? "for now" : s.away ? "Away" : s.host ? "Host" : s.ready ? "Ready" : "Getting ready");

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
  if (room.at === "in" && room.after) return <RoomEnd room={room} after={room.after} />;
  if (room.at === "in") return <Waiting room={room} />;
  if (room.at === "looking")
    return (
      <Page title="Park" onBack={room.leave}>
        <Say>{room.host ? "Making your game" : `Looking for game ${room.code}`}</Say>
      </Page>
    );
  // (It goes on trying by itself, and into the room when the line is back.)
  if (room.at === "offline")
    return (
      <Page
        title="Park"
        onBack={room.leave}
        foot={
          <button type="button" className="rx-alt" onClick={room.leave}>
            Back
          </button>
        }
      >
        <h2 className="text-center font-display text-4xl leading-none">Can't reach the game</h2>
        <p role="status" className="mt-2 text-center text-[17px] leading-snug">
          Check your connection. Still trying, and you'll be let in as soon as it works.
        </p>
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
          <p id="park-code-is" className="mt-1 text-center text-[16px] text-muted-foreground">
            Five letters. It's on your friend's phone.
          </p>
          <input id="park-code" aria-describedby="park-code-is" value={typed} onChange={(e) => setTyped(clean(e.target.value))} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} autoFocus className="mt-5 h-20 w-full rounded-3xl border-2 border-border bg-surface pl-[0.35em] text-center font-display text-6xl tracking-[0.35em] focus:border-primary focus:outline-none" />
          <button type="submit" className="rx-cta mt-4" disabled={typed.length !== LETTERS}>
            Join
          </button>
        </form>
      </Page>
    );
  return (
    <Page
      title="With friends"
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
      <p className="grid grid-cols-3 pb-1 text-center text-[15px] font-bold">
        <span>You</span>
        <span className="text-muted-foreground">Friend</span>
        <span className="text-muted-foreground">Friend</span>
      </p>
    </Page>
  );
}

function Waiting({ room }: { room: RoomView }) {
  const [leaving, setLeaving] = useState(false);
  const me = room.seats.find((s) => s.you);
  const friends = [...room.seats, ...(room.versus ? (room.others ?? []) : [])].filter((s) => s.kind === "person" && !s.you);
  const late = friends.filter((s) => !s.host && !s.ready);
  const foe = parkTeam(room.team);
  const i = PARK_TEAMS.indexOf(foe);
  const go = (by: number) => room.pick(PARK_TEAMS[(i + by + PARK_TEAMS.length) % PARK_TEAMS.length]!.id);
  const gym = room.mode === "gym" && !room.versus;
  const versus = !!room.versus && (room.others?.length ?? 0) > 0;
  const them = versus ? room.others! : [];
  const people = [...room.seats, ...them].filter((s) => s.kind === "person").length;
  const open = [...room.seats, ...them].some((s) => s.kind === "computer");
  const spot = versus && !room.host && them.some((s) => s.kind === "computer");
  // Playing each other takes somebody on the other side.
  const nobody = versus && !them.some((s) => s.kind === "person");
  // After a game somebody else takes it over; before one, it is over when its maker goes.
  const closes = room.host && !(room.playedOne && friends.length > 0);
  if (leaving)
    return (
      <Page
        title={room.host ? "Your game" : `${room.by}'s game`}
        onBack={() => setLeaving(false)}
        foot={
          <div className="grid gap-2 landscape:grid-cols-2">
            <button type="button" className="rx-cta" onClick={() => setLeaving(false)}>
              Stay
            </button>
            <button type="button" className="rx-alt" onClick={room.leave}>
              {closes ? "Close the game" : "Leave"}
            </button>
          </div>
        }
      >
        <h2 className="text-center font-display text-4xl leading-none">{closes ? "Close this game?" : "Leave this game?"}</h2>
        <p className="mt-2 text-center text-[17px] leading-snug">{closes ? `The code ${room.code} stops working${friends.length ? " and everybody in it is out" : ""}.` : room.host ? "The others can play on." : "It goes on without you. The computer takes your spot."}</p>
      </Page>
    );
  return (
    <Page
      title={room.host ? "Your game" : `${room.by}'s game`}
      onBack={() => setLeaving(true)}
      fill
      foot={
        room.without ? (
          <Say>They're playing now. You're in the next one.</Say>
        ) : room.host ? (
          <button type="button" className="rx-cta" onClick={room.start} disabled={nobody}>
            {nobody ? "Nobody on the other team yet" : room.playedOne ? "Play again" : friends.length ? "Play" : "Play with the computer"}
          </button>
        ) : (
          <button type="button" className={me?.ready ? "rx-alt" : "rx-cta"} aria-pressed={!!me?.ready} onClick={() => room.ready(!me?.ready)}>
            {me?.ready ? `Waiting for ${room.by} to start` : "I'm ready"}
          </button>
        )
      }
    >
      <div className="flex min-h-0 flex-1 flex-col gap-3 landscape:flex-row landscape:items-stretch landscape:gap-5 landscape:mx-[min(0px,calc((36rem-100vw+var(--ends,0px))/2+1.4rem))]">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-0 flex-1">
            <SquadStage men={standing(room.seats, room.side)} label="Your squad, waiting" />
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
              {room.host && nobody && <p className="mt-1 text-[14px] text-muted-foreground">A friend moves over with Switch teams on their own phone.</p>}
            </div>
          )}
        </div>
        <div className="grid content-center gap-3 landscape:w-[48%] landscape:gap-1.5 landscape:overflow-y-auto landscape:[align-content:safe_center]">
          {room.host && room.setMode && !room.versus && (
            <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="What you play">
              {([["three", "Three on three"], ["gym", "Old Gym, five on five"]] as const).map(([id, text]) => (
                <button key={id} type="button" aria-pressed={gym === (id === "gym")} onClick={() => room.setMode!(id)} className={`min-h-12 rounded-2xl px-2 text-[15px] font-bold leading-tight ${gym === (id === "gym") ? "bg-foreground text-background" : "bg-surface"}`}>
                  {text}
                </button>
              ))}
            </div>
          )}
          {room.host && room.setVersus && !gym && (
            <div className="grid grid-cols-2 gap-1.5 landscape:grid-cols-[auto_1fr_1fr] landscape:items-center" role="group" aria-label="You play against">
              <p className="col-span-2 text-[15px] font-bold landscape:col-span-1 landscape:mr-1">You play against</p>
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
            <div className="text-center landscape:flex landscape:items-center landscape:flex-wrap landscape:justify-center landscape:gap-x-3 landscape:gap-y-1.5">
              {/* (On a small phone held sideways the two don't fit in one row: the button lay over the code. It goes under it there.) */}
              <div>
                <p className="text-[15px] text-muted-foreground">{room.host ? "Friends join with this code" : "You can still bring somebody"}</p>
                <p className={`pl-[0.22em] font-display leading-none tracking-[0.22em] ${versus ? "text-5xl" : "text-7xl landscape:text-5xl"}`} aria-label={`Code ${room.code.split("").join(" ")}`}>
                  {room.code}
                </p>
              </div>
              {room.share && <ShareCode share={room.share} />}
            </div>
          )}
          {!open && room.host && late.length > 0 && <Say>{late.map((s) => s.name).join(" and ")} {late.length > 1 ? "aren't" : "isn't"} ready yet. You can play anyway.</Say>}
          <div className="flex items-center gap-1 rounded-3xl bg-surface p-2 landscape:p-1" style={gym ? undefined : { boxShadow: `inset 0 4px 0 ${foe.c}` }}>
            {room.host && !gym && (
              <button type="button" onClick={() => go(-1)} aria-label="The team before" className="grid h-14 w-12 shrink-0 place-items-center rounded-2xl active:bg-foreground/10">
                <ChevronLeft className="h-7 w-7" aria-hidden />
              </button>
            )}
            <div className="min-w-0 flex-1 py-1 text-center landscape:pb-1 landscape:pt-1.5" aria-live="polite">
              <p className="text-[13px] text-muted-foreground">{gym ? "You play in" : versus ? "On the court of" : "The computer's team"}</p>
              <p className="truncate font-display text-3xl leading-none">{gym ? "The Old Gym" : foe.name}</p>
              {!versus && <p className="mt-1 text-[14px] leading-snug landscape:mt-0 landscape:leading-tight">{gym ? "Five on five, first to 21. You're on one team, and the computer fills it up. Win and you stay on." : `Level ${foe.level} of 8. ${foe.weakness}`}</p>}
            </div>
            {room.host && !gym && (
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

/** Sends the code to a friend, or says it was copied. */
function ShareCode({ share }: { share: NonNullable<RoomView["share"]> }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(id);
  }, [copied]);
  return (
    <button type="button" onClick={() => void share().then((r) => setCopied(r === "copied"), () => undefined)} className="mx-auto mt-2 flex min-h-12 shrink-0 landscape:mx-0 landscape:mt-0 items-center justify-center gap-2 rounded-2xl bg-surface-2 px-5 text-[16px] font-bold">
      {copied ? <Check className="h-5 w-5" aria-hidden /> : <Send className="h-5 w-5" aria-hidden />}
      <span aria-live="polite">{copied ? "Code copied" : "Send the code"}</span>
    </button>
  );
}
