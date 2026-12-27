/**
 * Football Park with a friend: two phones, one person a side. The room (a code, who has joined, ready, the card after
 * a game with "Again") is the same room basketball uses (use-room.ts, lib/park/net/room.ts), told that it is football
 * so it holds two. The game runs through the link (lib/park/net/foot-kit.ts): both phones play the same football game
 * from the same thumbs.
 *
 * The field is Park game's football screen (football/game.tsx), handed the game from outside (`drive`): it steps
 * nothing itself and everything it presses goes through the link.
 *
 * Each person plays as his own football player where his phone brought one that passes the check (net/foot-man.ts).
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { LotDrive } from "@/components/park/football/game";
import { useParkClothes } from "@/components/park/clothes/in-game";
import { useParkRoom, type ParkRoomView } from "@/components/park/use-room";
import { LotDoor } from "@/lib/park/football/lot/door";
import { crew } from "@/lib/park/football/people";
import { FOOT_RULES, type FootRules } from "@/lib/park/football/rules";
import { FOOTBALL_TEAMS, footballTeam } from "@/lib/park/football/teams";
import type { LotYou } from "@/lib/park/football/you";
import {
  FOOT,
  type FootCopy,
  type FootGame,
  footCall,
  footKit,
  footPress,
  footSnap,
  footTry,
} from "@/lib/park/net/foot-kit";
import { cameByLink, takeInvite } from "@/lib/park/net/invite";
import { ParkPhone } from "@/lib/park/net/phone";
import { footIn, footOut } from "@/lib/park/net/foot-man";
import { cardMark, FOOT_ROOM } from "@/lib/park/net/room";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";
import { TWO_ROOM } from "@/lib/park/net/two-on";

type ParkWire = Wire & { close(): void };
/** What each person does, said once and plainly. */
export const FOOT_WHO = "You catch, they cover. Then the other way round.";
const TWO_WHO = "You're the two receivers. The quarterback throws to whoever gets open.";
/** TWO ON TWO with a friend: the same room, another game (friends-two.tsx). */
const TwoMates = lazy(() => import("@/components/park/friends-two").then((m) => ({ default: m.TwoMates })));
const LotFootball = lazy(() =>
  import("@/components/park/football/game").then((m) => ({ default: m.LotFootball })),
);

export function FootFriends({
  makeWire,
  name,
  me,
  onClose,
  to,
  two,
}: {
  /** TWO ON TWO together (the two friends are the two receivers) and not five on five against each other. */
  two?: boolean | undefined;
  /** His own football player (football/you.ts); left out, the stand-in. */
  me?: LotYou | undefined;
  makeWire: () => ParkWire;
  name: string;
  onClose: () => void;
  /** Test pages only: a shorter game. */
  to?: number;
}) {
  // (The street clothes come down while they are in the room.)
  useParkClothes();
  const card = useMemo(() => (me ? footOut(me) : undefined), [me]);
  const room = useParkRoom({ makeWire, name, ...(card ? { card } : {}) });
  const { host, at, team, pick, join } = room;
  // Opened from an invitation's link: the code is in the address, and he is in with that one tap.
  useEffect(() => {
    const code = takeInvite("foot");
    if (code) join(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The maker's phone says what the room is for: football, one person a side.
  const foot = team.startsWith(`${FOOT_ROOM}-`);
  useEffect(() => {
    if (!host || at !== "in") return;
    if (!foot) pick(`${FOOT_ROOM}-${two ? TWO_ROOM : FOOTBALL_TEAMS[0]!.id}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host, at, foot]);
  // Whoever comes by a link is ready on arrival: he just said he wants to play. He may still say he isn't.
  useEffect(() => {
    if (at === "in" && !host && cameByLink()) room.ready(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, host]);
  // A code typed here that belongs to a basketball room: say so. (A football room is basketball for a blink while
  // its maker's phone is still telling it what it is for, so this waits a moment.)
  const [wrong, setWrong] = useState(false);
  // (And a football room for the other football game: together, or against each other.)
  const together = team === `${FOOT_ROOM}-${TWO_ROOM}`;
  const other = at === "in" && !host && (!foot || together !== !!two);
  useEffect(() => {
    if (!other) return void setWrong(false);
    const t = window.setTimeout(() => setWrong(true), 2500);
    return () => window.clearTimeout(t);
  }, [other]);
  const g = room.game;
  // TWO ON TWO together stays on this phone's screen until this phone's own person leaves it: the friend leaving (which ends
  // the room's game) must not take it away, he plays on with the computer (friends-two.tsx).
  const [mates, setMates] = useState<NonNullable<typeof g> | null>(null);
  const leftMates = useRef(0);
  const seed = g && foot && together && two ? g.go.seed : 0;
  useEffect(() => {
    if (seed && g && seed !== leftMates.current) setMates((was) => (was?.go.seed === seed ? was : g));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);
  if (mates && two)
    return (
      <Suspense fallback={null}>
        <TwoMates
          key={mates.go.seed}
          seat={mates.seat >= 3 ? 1 : 0}
          wire={mates.wire}
          channel={`park-two-${mates.code}-${mates.go.seed}`}
          onLeave={() => {
            leftMates.current = mates.go.seed;
            setMates(null);
            room.done();
          }}
        />
      </Suspense>
    );
  // (One frame before the effect above has it.)
  if (seed && seed !== leftMates.current) return null;
  if (g && foot && !together && !two)
    return (
      <FootGameOn
        key={g.go.seed}
        code={g.code}
        seed={g.go.seed}
        team={g.go.foe.slice(FOOT_ROOM.length + 1)}
        seat={g.seat >= 3 ? 3 : 0}
        names={[g.names[0] ?? "Player", g.names[3] ?? "Player"]}
        cards={[g.cards[0], g.cards[3]]}
        marks={[g.go.run?.[0] ?? 0, g.go.run?.[1] ?? 0]}
        rejoin={false}
        wire={g.wire}
        {...(to ? { to } : {})}
        onDone={room.done}
      />
    );
  if (wrong)
    return (
      <Page title="Football with a friend" onBack={room.leave}>
        <p className="max-w-xs text-base font-semibold">
          {!foot
            ? "That code is for a basketball game. Open basketball Park, With friends, and join there."
            : together
              ? "That code is for two on two together. Open football Park, With a friend under Two on two, and join there."
              : "That code is for a game against each other. Open football Park, With a friend, and join there."}
        </p>
        <button type="button" className={plain} onClick={room.leave}>
          Back
        </button>
      </Page>
    );
  return <FootRoom room={room} onClose={onClose} two={!!two} />;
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
const big =
  "min-h-14 w-full max-w-xs rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground disabled:opacity-50";
const plain =
  "min-h-12 w-full max-w-xs rounded-2xl border border-border px-6 text-sm font-semibold";

/** Before and after a game: the door, the code, the two people, the card. */
function FootRoom({ room, onClose, two }: { room: ParkRoomView; onClose: () => void; two: boolean }) {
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
        <p className="text-xl font-bold">{two ? "Two on two, same team" : "Against each other at the Lot"}</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          {two ? `Two phones. ${TWO_WHO}` : `Two phones, five a side, first to ${FOOT_RULES.to}. ${FOOT_WHO}`}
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
            Back
          </button>
        )}
      </Page>
    );
  const after = room.after;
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
      <p className="max-w-xs text-sm font-semibold">{two ? TWO_WHO : FOOT_WHO}</p>
      <p className="max-w-xs text-xs text-muted-foreground">
        {two
          ? "Four tries to get it all the way. The computer covers you both."
          : `Five a side, first to ${FOOT_RULES.to}. A teammate throws to you; the computer plays everybody else.`}
      </p>
      {room.host ? (
        <button type="button" className={big} disabled={!both} onClick={room.start}>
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
  cards,
  marks,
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
  /** Each person's own player as his phone said it, unchecked. */
  cards: [unknown, unknown];
  /** Which player each person brought, as the maker's phone held it when it started the game (room.ts cardMark; 0: none). */
  marks: [number, number];
  rejoin: boolean;
  wire: Wire;
  to?: number;
  onDone: ParkRoomView["done"];
}) {
  const phone = useMemo(() => {
    const rules: FootRules = { ...FOOT_RULES, ...(to ? { to } : {}) };
    // Who plays is said by the phone that runs the game and travels with it (foot-kit.ts, FootSent.m): the other
    // phone builds its game from those words, so the two can't be playing with different men. Each is himself where
    // his player passes the check, the stand-in otherwise (both phones check the same words).
    const held = [0, 1].map((s) =>
      marks[s] !== 0 && cardMark(cards[s]) === marks[s] ? cards[s] : null,
    );
    const pair = (men: unknown) => (Array.isArray(men) ? men : []) as unknown[];
    const first = (men: unknown) => footIn(pair(men)[0], "you", names[0]) ?? undefined;
    const other = (men: unknown) =>
      footIn(pair(men)[1], "guest", names[1]) ?? {
        ...crew("Guest", 5)[4]!,
        id: "guest",
        n: names[1],
      };
    const id = footballTeam(team).id;
    return new ParkPhone({
      room: `${code}-${seed}`,
      seat,
      line: [0, 3],
      kit: footKit<LotDoor>(
        (save, men) =>
          save
            ? LotDoor.load(save as never, first(men), other(men))
            : new LotDoor(
                id,
                seed,
                first(men),
                seed % 2 ? 1 : 0,
                rules,
                undefined,
                false,
                other(men),
              ),
        held,
      ),
      wire,
      begin: !rejoin,
      // (Person against person: the thumbs of the one whose phone runs the game wait as long as the other's do.)
      hold: 6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, seed]);
  const k = seat === 0 ? 0 : 1;
  const [me, friend] = names;
  const words = useMemo(
    () => new ParkWords(seat, [me, "", "", friend, "", ""]),
    [seat, me, friend],
  );
  // The game this phone shows: the real one where it runs, its own copy of it elsewhere.
  const door = () =>
    phone.role === "host" && phone.game
      ? (phone.game as FootGame<LotDoor>).door
      : (phone.copy as FootCopy<LotDoor>).door;
  // What the field is handed: always this one object; only its door changes (football/game.tsx, LotDrive).
  const drive = useMemo<LotDrive>(
    () => ({
      door: null,
      seat: k,
      // (The other person's name, for the scoreboard.)
      them: names[1 - k]!,
      step: false,
      call: (play, mine) => phone.press(footCall(play, mine)),
      snap: () => phone.press(footSnap()),
      tryFor: (n) => phone.press(footTry(n)),
      press: (what, ...args) => {
        for (const p of footPress(what, args, drive.door?.cast() ?? [])) phone.press(p);
      },
      stick: (x, y) => phone.stick(x, y),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [phone],
  );
  const [, setLine] = useState("");
  useEffect(() => {
    let on = true;
    let raf = 0;
    const loop = () => {
      if (!on) return;
      phone.tick(performance.now());
      drive.door = door();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // A page in the background draws no frames: keep the link alive from here too, and say the one line.
    const slow = window.setInterval(() => {
      if (document.visibilityState === "hidden") phone.tick(performance.now());
      // This phone has heard of the game but not yet who plays in it: ask (the pictures that said so were lost).
      if (phone.role !== "host" && (phone.copy as FootCopy<LotDoor>).wants)
        phone.press([FOOT.ask, 0, 0]);
      const s = phone.state();
      // The one line about the other phone: the field draws it in its own frame (football/game.tsx, drive.note).
      // (Kept here too only so that this screen is drawn again when the words change.)
      const say = s.over ? "" : words.say(s, performance.now());
      drive.note = say;
      setLine(say);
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
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, words]);
  // The link is closed when the game leaves the screen, and only then.
  useEffect(() => () => phone.close(), [phone]);
  const result = () => {
    const s = phone.state();
    return {
      won: s.score[k]! > s.score[1 - k]!,
      score: [s.score[k]!, s.score[1 - k]!] as [number, number],
      makerGone: seat !== 0 && s.here[0] === false,
      stats: null,
    };
  };
  return (
    <>
      <Suspense fallback={null}>
        <LotFootball
          team={team}
          seed={seed}
          drive={drive}
          onLeave={() => (phone.state().over ? onDone(result()) : onDone())}
        />
      </Suspense>
    </>
  );
}
