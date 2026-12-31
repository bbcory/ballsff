/**
 * Park online: the room for two people, one a side, before and after a game: the door (make a game, join with a code), the code,
 * the two people, ready and Play, and the card after a game with "Play again". The same for football against each other, TWO ON
 * TWO together (foot-friends.tsx) and basketball's ONE ON ONE at the Cage against a friend (friends.tsx); only the words differ.
 */
import { askConfirm } from "@/components/confirm-host";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { useState } from "react";
import type { ParkRoomView } from "@/components/park/use-room";

/** The words of one game's room. */
export interface RoomSays {
  /** The page's title. */
  title: string;
  /** At the door: the big line and the one under it. */
  head: string;
  line: string;
  /** In the room: what each one does, and the small print. */
  who: string;
  more: string;
}

export const Page = ({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) => (
  <div className="fixed inset-0 z-[60] flex flex-col bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] text-foreground">
    <div className="flex items-center gap-3 px-4 pb-2 pt-[calc(var(--safe-top,0px)+12px)]">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="grid h-11 w-11 place-items-center rounded-full border border-border"
      >
        ←
      </button>
      <p className="text-base font-bold">{title}</p>
    </div>
    <div className="flex flex-1 flex-col items-center gap-4 overflow-y-auto px-5 pb-[calc(var(--safe-bottom,0px)+20px)] pt-3 text-center">
      {children}
    </div>
  </div>
);
export const big =
  "min-h-14 w-full max-w-xs rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground disabled:opacity-50";
export const plain =
  "min-h-12 w-full max-w-xs rounded-2xl border border-border px-6 text-sm font-semibold";

/** Before and after a game: the door, the code, the two people, the card. */
export function TwoRoom({ room, onClose, say }: { room: ParkRoomView; onClose: () => void; say: RoomSays }) {
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const me = room.seats[0];
  const friend = room.others[0];
  const both = friend?.kind === "person";
  if (room.at === "door")
    return joining ? (
      <Page title="Join a friend" onBack={() => setJoining(false)}>
        <label htmlFor="park-code" className="text-sm text-muted-foreground">
          The five letters your friend sees
        </label>
        <input
          id="park-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 5))}
          autoCapitalize="characters"
          autoComplete="off"
          className="h-14 w-48 rounded-2xl border border-border bg-background text-center text-2xl font-bold tracking-[0.3em]"
        />
        <button
          type="button"
          className={big}
          disabled={code.length < 5}
          onClick={() => room.join(code)}
        >
          Join
        </button>
      </Page>
    ) : (
      <Page title={say.title} onBack={onClose}>
        <p className="text-xl font-bold">{say.head}</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          {say.line}
        </p>
        <button type="button" className={big} onClick={room.make}>
          Make a game
        </button>
        <button type="button" className={plain} onClick={() => setJoining(true)}>
          Join with a code
        </button>
      </Page>
    );
  if (room.at !== "in")
    return (
      <Page title={say.title} onBack={room.leave}>
        <p className="max-w-xs text-base font-semibold">
          {WHY[room.at] ?? "Something went wrong. Try again."}
        </p>
        {room.at !== "looking" && (
          <button type="button" className={plain} onClick={room.leave}>
            Back
          </button>
        )}
      </Page>
    );
  const after = room.after;
  if (after && room.makerLeft)
    return (
      <Page title={say.title} onBack={room.leave}>
        <p className={`text-4xl font-black ${after.won ? "text-primary" : ""}`}>
          {after.won ? "You won" : "You lost"} {after.score[0]} - {after.score[1]}
        </p>
        <p role="status" className="text-sm font-semibold">{madeLeft(room.makerLeft)}</p>
        <button type="button" className={plain} onClick={room.leave}>
          Leave
        </button>
      </Page>
    );
  if (after)
    return (
      <Page title={room.host ? "Your game" : `${room.by}'s game`} onBack={room.leave}>
        <p className={`text-4xl font-black ${after.won ? "text-primary" : ""}`}>
          {after.won ? "You won" : "You lost"} {after.score[0]} - {after.score[1]}
        </p>
        <p className="text-sm text-muted-foreground">Against {friend?.name ?? "your friend"}</p>
        {after.mine === "in" && (
          <p className="text-sm font-semibold">
            {after.waitingFor.length
              ? `Waiting for ${after.waitingFor.join(" and ")}`
              : room.host
                ? "Starting…"
                : `Waiting for ${room.by} to start`}
          </p>
        )}
        <button
          type="button"
          className={big}
          disabled={after.mine === "in" && !(room.host && after.waitingFor.length > 0)}
          onClick={room.again}
        >
          {after.mine !== "in"
            ? "Play again"
            : room.host && after.waitingFor.length
              ? "Start anyway"
              : "You're in"}
        </button>
        <button type="button" className={plain} onClick={room.leave}>
          Leave
        </button>
      </Page>
    );
  // The arrow throws the code away: it asks first (new look).
  const back = () =>
    arcadeOn()
      ? void askConfirm({ title: "Leave the room?", description: room.host ? "Your code won't work any more." : "You can join again with the same code.", confirmLabel: "Leave", cancelLabel: "Stay" }).then((yes) => yes && room.leave())
      : room.leave();
  return (
    <Page title={room.host ? "Your game" : `${room.by}'s game`} onBack={back}>
      <p className="text-sm text-muted-foreground">
        {both ? "You're both here" : "Your friend joins with this code"}
      </p>
      <p aria-label={`Code ${room.code}`} className="text-5xl font-black tracking-[0.2em]">
        {room.code}
      </p>
      {!both && (
        <button type="button" className={plain} onClick={() => void room.share()}>
          Send the code
        </button>
      )}
      <div className="w-full max-w-xs overflow-hidden rounded-2xl border border-border text-left text-sm">
        <Row
          name={me?.you ? "You" : (me?.name ?? "You")}
          note={me?.host ? "Made the game" : me?.ready ? "Ready" : "Getting ready"}
        />
        <Row
          name={both ? friend.name : "Waiting for a friend"}
          note={
            !both
              ? ""
              : friend.away
                ? "Away for a moment"
                : friend.host
                  ? "Made the game"
                  : friend.ready
                    ? "Ready"
                    : "Getting ready"
          }
        />
      </div>
      {both && friend.away && (
        <p role="status" className="max-w-xs text-sm font-semibold">
          {friend.name} is away for a moment. The game stays open.
        </p>
      )}
      <p className="max-w-xs text-sm font-semibold">{say.who}</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        {say.more}
      </p>
      {room.host ? (
        <button type="button" className={big} disabled={!both || friend.away} onClick={room.start}>
          {both ? "Play" : "Waiting for a friend"}
        </button>
      ) : (
        <button
          type="button"
          className={big}
          aria-pressed={me?.ready === true}
          onClick={() => room.ready(!me?.ready)}
        >
          {me?.ready ? `Waiting for ${room.by} to start` : "I'm ready"}
        </button>
      )}
    </Page>
  );
}
/** Said on the end screen, in either sport, when the one who made the game has left. */
export const madeLeft = (name: string) => `${name} left. You can start a new game.`;
const Row = ({ name, note }: { name: string; note: string }) => (
  <div className="flex items-center justify-between border-b border-border px-4 py-3 last:border-b-0">
    <span className="font-bold">{name}</span>
    <span className="text-muted-foreground">{note}</span>
  </div>
);
const WHY: Record<string, string> = {
  looking: "Looking for the game…",
  none: "No game with that code.",
  full: "That game already has two players.",
  started: "That game has started. Ask your friend to make a new one.",
  gone: "Your friend left, so this game is closed.",
  offline: "Can't reach the game. Check your connection. Still trying…",
};
