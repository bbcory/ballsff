/**
 * Football Park with a friend: two phones, one person a side. The room (a code, who has joined, ready, the card after
 * a game with "Again") is the same room basketball uses (use-room.ts, lib/park/net/room.ts), told that it is football
 * so it holds two. The game runs through the link (lib/park/net/foot-kit.ts): both phones play the same football game
 * from the same thumbs.
 *
 * THE FIELD IS NOT HERE YET. Park game's football screen draws from a game it steps itself; it is getting a way to be
 * handed one from outside (`drive`). Until then a game with a friend shows the board only: the score, the down, who
 * has the ball, what each person does, the choice of play, and the one line about the line. `FootBoard` is the one
 * place that changes when the field comes.
 *
 * Everybody is a stand-in player for now: sending each person's own football player needs the same checking
 * basketball's has (net/man.ts), not written yet.
 */
import { useEffect, useMemo, useState } from "react";
import { useParkRoom, type ParkRoomView } from "@/components/park/use-room";
import { LotDoor, type LotPicture } from "@/lib/park/football/lot/door";
import { crew } from "@/lib/park/football/people";
import { FOOT_RULES, type FootRules } from "@/lib/park/football/rules";
import { FOOTBALL_TEAMS, footballTeam } from "@/lib/park/football/teams";
import {
  type FootCopy,
  type FootGame,
  footCall,
  footKit,
  footTry,
  FOOT_PLAYS,
} from "@/lib/park/net/foot-kit";
import { ParkPhone } from "@/lib/park/net/phone";
import { FOOT_ROOM } from "@/lib/park/net/room";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";

type ParkWire = Wire & { close(): void };
/** What each person does, said once and plainly. */
export const FOOT_WHO = "You catch, they cover. Then the other way round.";
const PLAY_NAMES: Record<(typeof FOOT_PLAYS)[number], string> = {
  cross: "Cross",
  deep: "Deep",
  flood: "Flood",
  pitch: "Pitch",
};

export function FootFriends({
  makeWire,
  name,
  onClose,
  to,
}: {
  makeWire: () => ParkWire;
  name: string;
  onClose: () => void;
  /** Test pages only: a shorter game. */
  to?: number;
}) {
  const room = useParkRoom({ makeWire, name });
  const { host, at, team, pick } = room;
  // The maker's phone says what the room is for: football, one person a side.
  const foot = team.startsWith(`${FOOT_ROOM}-`);
  useEffect(() => {
    if (!host || at !== "in") return;
    if (!foot) pick(`${FOOT_ROOM}-${FOOTBALL_TEAMS[0]!.id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, at, foot]);
  const g = room.game;
  if (g)
    return (
      <FootGameOn
        key={g.go.seed}
        code={g.code}
        seed={g.go.seed}
        team={g.go.foe.slice(FOOT_ROOM.length + 1)}
        seat={g.seat >= 3 ? 3 : 0}
        names={[g.names[0] ?? "Player", g.names[3] ?? "Player"]}
        rejoin={false}
        wire={g.wire}
        {...(to ? { to } : {})}
        onDone={room.done}
      />
    );
  return <FootRoom room={room} onClose={onClose} />;
}

const Page = ({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}) => (
  <div className="fixed inset-0 z-[60] flex flex-col bg-background text-foreground">
    <div className="flex items-center gap-3 px-4 pb-2 pt-[calc(var(--safe-top,0px)+12px)]">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="grid h-10 w-10 place-items-center rounded-full border border-border"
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
const big =
  "min-h-14 w-full max-w-xs rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground disabled:opacity-50";
const plain =
  "min-h-12 w-full max-w-xs rounded-2xl border border-border px-6 text-sm font-semibold";

/** Before and after a game: the door, the code, the two people, the card. */
function FootRoom({ room, onClose }: { room: ParkRoomView; onClose: () => void }) {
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
      <Page title="Football with a friend" onBack={onClose}>
        <p className="text-xl font-bold">One on one at the Lot</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Two phones, five a side, first to {FOOT_RULES.to}. {FOOT_WHO}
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
      <Page title="Football with a friend" onBack={room.leave}>
        <p className="max-w-xs text-base font-semibold">
          {WHY[room.at] ?? "Something went wrong. Try again."}
        </p>
        {room.at !== "looking" && (
          <button type="button" className={plain} onClick={room.leave}>
            Go back
          </button>
        )}
      </Page>
    );
  const after = room.after;
  if (after)
    return (
      <Page title={room.host ? "Your game" : `${room.by}'s game`} onBack={room.leave}>
        <p className={`text-4xl font-black ${after.won ? "text-primary" : ""}`}>
          {after.won ? "You win" : "You lost"} {after.score[0]} - {after.score[1]}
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
            ? "Again"
            : room.host && after.waitingFor.length
              ? "Start anyway"
              : "You're in"}
        </button>
        <button type="button" className={plain} onClick={room.leave}>
          Leave
        </button>
      </Page>
    );
  return (
    <Page title={room.host ? "Your game" : `${room.by}'s game`} onBack={room.leave}>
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
            !both ? "" : friend.host ? "Made the game" : friend.ready ? "Ready" : "Getting ready"
          }
        />
      </div>
      <p className="max-w-xs text-sm font-semibold">{FOOT_WHO}</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        Five a side, first to {FOOT_RULES.to}. A teammate throws to you; the computer plays
        everybody else.
      </p>
      {room.host ? (
        <button type="button" className={big} disabled={!both} onClick={room.start}>
          {both ? "Play" : "Waiting for a friend"}
        </button>
      ) : (
        <button
          type="button"
          className={big}
          disabled={me?.ready === true}
          onClick={() => room.ready(true)}
        >
          {me?.ready ? `Waiting for ${room.by} to start` : "I'm ready"}
        </button>
      )}
    </Page>
  );
}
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

/** One game, through the link. */
function FootGameOn({
  code,
  seed,
  team,
  seat,
  names,
  rejoin,
  wire,
  to,
  onDone,
}: {
  code: string;
  seed: number;
  team: string;
  seat: 0 | 3;
  names: [string, string];
  rejoin: boolean;
  wire: Wire;
  to?: number;
  onDone: ParkRoomView["done"];
}) {
  const phone = useMemo(() => {
    const rules: FootRules = { ...FOOT_RULES, ...(to ? { to } : {}) };
    // The second person's man: the same on both phones, under his own name.
    const other = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: names[1] });
    const id = footballTeam(team).id;
    return new ParkPhone({
      room: `${code}-${seed}`,
      seat,
      line: [0, 3],
      kit: footKit<LotDoor>((save) =>
        save
          ? LotDoor.load(save as never, undefined, other())
          : new LotDoor(id, seed, undefined, seed % 2 ? 1 : 0, rules, undefined, false, other()),
      ),
      wire,
      begin: !rejoin,
      // (Person against person: the thumbs of the one whose phone runs the game wait as long as the other's do.)
      hold: 6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, seed]);
  const k = seat === 0 ? 0 : 1;
  const words = useMemo(
    () => new ParkWords(seat, [names[0], "", "", names[1], "", ""]),
    [seat, names],
  );
  const [, frame] = useState(0);
  const [line, setLine] = useState("");
  useEffect(() => {
    let on = true;
    const loop = () => {
      if (!on) return;
      phone.tick(performance.now());
      frame((v) => (v + 1) % 1e6);
      raf = requestAnimationFrame(loop);
    };
    let raf = requestAnimationFrame(loop);
    // A page in the background draws no frames: keep the link alive from here too, and say the one line.
    const slow = window.setInterval(() => {
      if (document.visibilityState === "hidden") phone.tick(performance.now());
      setLine(words.say(phone.state(), performance.now()));
    }, 150);
    const seen = () => (document.visibilityState === "hidden" ? phone.away() : phone.back());
    const bye = () => phone.away();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", bye);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      window.clearInterval(slow);
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pagehide", bye);
      phone.close();
    };
  }, [phone, words]);
  const s = phone.state();
  const result = () => ({
    won: s.score[k]! > s.score[1 - k]!,
    score: [s.score[k]!, s.score[1 - k]!] as [number, number],
    makerGone: seat !== 0 && s.here[0] === false,
    stats: null,
  });
  // The game is over: the last play can be read for a moment, then both are back together on the card.
  const over = s.over;
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(() => onDone(result()), 2500);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  // The game this phone draws: the real one where it runs, its own copy of it elsewhere.
  const door =
    phone.role === "host" && phone.game
      ? (phone.game as FootGame<LotDoor>).door
      : (phone.copy as FootCopy<LotDoor>).door;
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center bg-background px-5 pb-[calc(var(--safe-bottom,0px)+20px)] pt-[calc(var(--safe-top,0px)+16px)] text-center text-foreground">
      {door ? (
        <FootBoard
          pic={door.picture()}
          k={k}
          names={names}
          onCall={(play) => phone.press(footCall(play, false))}
          onTry={(n) => phone.press(footTry(n))}
        />
      ) : (
        <p className="mt-24 text-base font-semibold">Joining the game…</p>
      )}
      {line && (
        <p
          role="status"
          className="mt-4 rounded-full border border-border px-4 py-1.5 text-[13px] font-bold"
        >
          {line}
        </p>
      )}
      <div className="mt-auto flex w-full flex-col items-center gap-2">
        {over ? (
          <button type="button" className={big} onClick={() => onDone(result())}>
            Back to your friend
          </button>
        ) : (
          <button type="button" className={plain} onClick={() => onDone()}>
            Leave game
          </button>
        )}
      </div>
    </div>
  );
}

/** The game in words, until the field is here: the score, the down, who does what, and the choice when it is his. */
function FootBoard({
  pic,
  k,
  names,
  onCall,
  onTry,
}: {
  pic: LotPicture;
  k: 0 | 1;
  names: [string, string];
  onCall: (play: (typeof FOOT_PLAYS)[number]) => void;
  onTry: (n: 1 | 2) => void;
}) {
  const mine = pic.poss === k;
  const job = pic.job[k];
  const friend = names[1 - k]!;
  const turn = pic.turn === k;
  const secs = Math.ceil(pic.left / 60);
  return (
    <>
      <div className="flex w-full max-w-xs items-center justify-between rounded-2xl border border-border px-5 py-3">
        <span className="text-sm font-bold">You</span>
        <span className="text-3xl font-black">
          {pic.score[k]} - {pic.score[1 - k]}
        </span>
        <span className="text-sm font-bold">{friend}</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {pic.stage === "over"
          ? "Final"
          : `${mine ? "Your ball" : `${friend}'s ball`} · ${["", "1st", "2nd", "3rd", "4th"][pic.down] ?? ""} and ${pic.need}`}
      </p>
      <p className="mt-6 text-2xl font-black">
        {pic.stage === "over"
          ? pic.won === k
            ? "You win"
            : `${friend} wins`
          : job === "skill"
            ? "You catch"
            : job === "def"
              ? "You cover"
              : mine
                ? "You catch next"
                : "You cover next"}
      </p>
      {pic.stage === "after" && pic.line && (
        <p className="mt-3 max-w-xs text-base font-semibold">{pic.line.text}</p>
      )}
      {pic.stage === "call" && turn && (
        <div className="mt-6 w-full max-w-xs">
          <p className="mb-2 text-sm font-semibold">Pick the play ({secs})</p>
          <div className="grid grid-cols-2 gap-2">
            {FOOT_PLAYS.map((p) => (
              <button key={p} type="button" className={plain} onClick={() => onCall(p)}>
                {PLAY_NAMES[p]}
              </button>
            ))}
          </div>
        </div>
      )}
      {pic.stage === "call" && !turn && (
        <p className="mt-6 text-sm text-muted-foreground">{friend} picks the play…</p>
      )}
      {pic.stage === "try" && turn && (
        <div className="mt-6 flex w-full max-w-xs gap-2">
          <button type="button" className={plain} onClick={() => onTry(1)}>
            Go for 1
          </button>
          <button type="button" className={plain} onClick={() => onTry(2)}>
            Go for 2
          </button>
        </div>
      )}
      {(pic.stage === "line" || pic.stage === "play") && (
        <p className="mt-6 text-sm text-muted-foreground">The field comes here.</p>
      )}
    </>
  );
}
