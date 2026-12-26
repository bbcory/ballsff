/**
 * Park with friends: the pages before the game, drawn over the room (use-room.ts). The door (make or join), typing a
 * code, and the room itself: the code, the three spots, who you play, one big button. Laid out after the Park menu's
 * drawings ("Fill your squad", "Get ready") without their standing players; the menu will draw those over the same room.
 * Upright and sideways: sideways the spots sit on the left and the buttons on the right.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft } from "lucide-react";
import { PARK_TEAMS, parkTeam } from "@/lib/park/game/teams";
import { cleanCode, ROOM } from "@/lib/park/net/room";
import type { ParkRoomView } from "./use-room";

const WHY: Partial<Record<ParkRoomView["at"], string>> = {
  none: "No game with that code. Check the letters and try again.",
  full: "That game already has three players.",
  started: "That game has already started.",
};

function Page({ title, sub, onBack, backLabel, children }: { title: string; sub?: string; onBack: () => void; backLabel: string; children: ReactNode }) {
  // The page behind can't scroll while this is up.
  useEffect(() => {
    const was = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => void (document.body.style.overflow = was);
  }, []);
  return createPortal(
    <div className="rebuild gmd rx-full" role="dialog" aria-modal="true" aria-label={title} data-no-swipe-back data-no-pull>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-[calc(var(--safe-bottom,0px)+16px)] pt-[calc(var(--safe-top,0px)+12px)] landscape:px-[max(16px,var(--safe-left,0px))]">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} aria-label={backLabel} className="rx-round">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <span className="text-[13px] font-bold text-muted-foreground">Park</span>
        </div>
        <h1 className="mt-3 font-display text-[2.6rem] uppercase leading-[0.95] landscape:mt-1 landscape:text-[1.9rem]">{title}</h1>
        {sub && <p className="mt-2 text-[15px] leading-snug text-muted-foreground landscape:mt-1">{sub}</p>}
        <div className="mt-5 flex min-h-0 flex-1 flex-col landscape:mt-3">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** The big button, with the small line under its word as in the drawings. */
function Big({ children, sub, ...rest }: { children: ReactNode; sub?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className="rx-cta flex-col !gap-0.5 py-2">
      <span className="font-display text-[1.5rem] uppercase leading-none">{children}</span>
      {sub && <span className="text-[12px] font-medium leading-none opacity-85">{sub}</span>}
    </button>
  );
}

export function FriendsPages({ room, onClose }: { room: ParkRoomView; onClose: () => void }) {
  const [joining, setJoining] = useState(false);
  const [typed, setTyped] = useState("");

  if (room.at === "door" && !joining)
    return (
      <Page title="With friends" sub="Up to three of you on one squad against the computer. One of you makes the game and tells the others the code." onBack={onClose} backLabel="Back to Park">
        <div className="mt-auto grid gap-3 landscape:mt-0 landscape:max-w-md">
          <Big onClick={room.make} sub="You get a code to tell your friends">
            Make a game
          </Big>
          <button type="button" className="rx-alt" onClick={() => setJoining(true)}>
            Join with a code
          </button>
        </div>
      </Page>
    );

  if (room.at === "door")
    return (
      <Page title="Join a game" sub="Type the five letters your friend sees." onBack={() => setJoining(false)} backLabel="Back">
        <form
          className="grid gap-3 landscape:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.length === ROOM.codeLength) room.join(typed);
          }}
        >
          <label htmlFor="park-code" className="sr-only">
            The code
          </label>
          <input
            id="park-code"
            value={typed}
            onChange={(e) => setTyped(cleanCode(e.target.value))}
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            placeholder="ABCDE"
            className="min-h-16 w-full rounded-[1.25rem] border border-border bg-surface px-4 text-center font-display text-4xl tracking-[0.35em] placeholder:text-muted-foreground/40"
          />
          <p className="text-[13px] text-muted-foreground">Codes never use the letters I or O.</p>
          <Big type="submit" disabled={typed.length !== ROOM.codeLength}>
            Join
          </Big>
        </form>
      </Page>
    );

  if (room.at === "looking")
    return (
      <Page title={room.host ? "Making your game" : "Looking"} onBack={room.leave} backLabel="Back">
        <p className="text-[15px]" role="status">
          {room.host ? "One moment…" : `Looking for game ${room.code}…`}
        </p>
      </Page>
    );

  if (room.at !== "in")
    return (
      <Page title={room.at === "gone" ? "Game closed" : "Can't join"} onBack={room.leave} backLabel="Back">
        <p className="text-[15px] leading-snug" role="status">
          {room.at === "gone" ? `${room.by || "The one who made it"} left, so this game is closed.` : WHY[room.at]}
        </p>
        <div className="mt-4 landscape:max-w-md">
          <button type="button" className="rx-alt" onClick={room.leave}>
            Back
          </button>
        </div>
      </Page>
    );

  const foe = parkTeam(room.team);
  const people = room.seats.filter((s) => s.kind === "person").length;
  const left = ROOM.seats - people;
  return (
    <Page
      title={room.host ? "Fill your squad" : "Get ready"}
      sub={left ? `${left === 1 ? "One spot" : `${left} spots`} left. The computer takes ${left === 1 ? "it" : "them"} if nobody does.` : "All three of you are in."}
      onBack={room.leave}
      backLabel={room.host ? "Close this game" : "Leave this game"}
    >
      <div className="grid flex-1 content-start gap-4 landscape:grid-cols-2 landscape:gap-5">
        <div className="grid content-start gap-3">
          <div className="rx-panel px-4 py-3 text-center">
            <p className="text-[13px] text-muted-foreground">{room.host ? "Tell your friends this code" : "You're in game"}</p>
            <p className="mt-1 font-display text-5xl leading-none tracking-[0.3em] text-primary landscape:text-4xl" aria-label={`Code ${room.code.split("").join(" ")}`}>
              {room.code}
            </p>
          </div>
          <ul className="grid gap-2" aria-label="Who's in">
            {room.seats.map((m, k) => (
              <li key={k} className="rx-panel flex min-h-14 items-center justify-between gap-3 !rounded-[1.1rem] px-4 landscape:min-h-11">
                <span className="min-w-0">
                  <span className={`block truncate ${m.kind === "person" ? "text-[16px] font-bold" : "text-[15px] text-muted-foreground"}`}>
                    {m.name}
                    {m.you ? " (you)" : ""}
                  </span>
                  <span className="block text-[12px] text-muted-foreground">{m.kind === "computer" ? "Takes this spot if nobody joins" : m.host ? "Made the game" : "In your squad"}</span>
                </span>
                {m.kind === "person" && <span className="shrink-0 text-[13px] font-bold text-primary">✓ In</span>}
              </li>
            ))}
          </ul>
        </div>

        <div className="grid content-start gap-3">
          {room.host ? (
            <div>
              <p className="mb-2 text-[12px] font-bold tracking-wide text-muted-foreground">WHO YOU PLAY</p>
              <div className="grid grid-cols-2 gap-2">
                {PARK_TEAMS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={t.id === room.team}
                    onClick={() => room.pick(t.id)}
                    className={`flex min-h-11 items-center gap-2 rounded-[1rem] border px-3 text-left text-[14px] font-bold leading-tight ${t.id === room.team ? "border-primary bg-primary/15" : "border-transparent bg-foreground/[0.07]"}`}
                  >
                    <span className="inline-block h-3 w-3 shrink-0 rounded-full border border-border" style={{ background: t.c }} aria-hidden />
                    <span className="min-w-0 truncate">
                      {t.level}. {t.name}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13px] leading-snug text-muted-foreground">Beat them: {foe.weakness}</p>
            </div>
          ) : (
            <p className="rx-panel p-4 text-[15px] leading-snug" role="status">
              Waiting for {room.by} to start. You play {foe.name}.
            </p>
          )}
          {room.host && (
            <Big onClick={room.start} sub={`${foe.name} · first to 21`}>
              {room.playedOne ? "Run it back" : "Play"}
            </Big>
          )}
        </div>
      </div>
    </Page>
  );
}
