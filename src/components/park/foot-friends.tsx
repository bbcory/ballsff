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
import { gameBack } from "@/components/rebuild/start";
import { useLiveStart } from "@/components/rebuild/start/live";
import { parkStart } from "@/components/rebuild/start/plain";
import type { LotDrive } from "@/components/park/football/game";
import { useParkClothes } from "@/components/park/clothes/in-game";
import { Page, plain, TwoRoom, type RoomSays } from "@/components/park/two-room";
import { useParkRoom, type ParkRoomView } from "@/components/park/use-room";
import { LeftGame, useKeptGame } from "@/components/park/kept-game";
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
import { OwnLead, ownLeadOn } from "@/lib/park/net/own-lead";
import { aheadPlay, earlyMove } from "@/lib/park/net/own-lead-games";
import { footIn, footOut } from "@/lib/park/net/foot-man";
import { cardMark, FOOT_ROOM } from "@/lib/park/net/room";
import { BothFields } from "@/lib/park/net/dark";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";
import { TWO_ROOM } from "@/lib/park/net/two-on";
import { CAGE_TWO } from "@/lib/park/net/cage-two";

type ParkWire = Wire & { close(): void };
/** What each person does, said once and plainly. */
export const FOOT_WHO = "You catch, they cover. Then the other way round.";
const TWO_WHO = "You're the two receivers. The quarterback throws to whoever gets open.";
const SAYS_FOOT: RoomSays = {
  title: "Football with a friend",
  head: "Against each other at the Lot",
  line: `Two phones, five a side, first to ${FOOT_RULES.to}. ${FOOT_WHO}`,
  who: FOOT_WHO,
  more: `Five a side, first to ${FOOT_RULES.to}. A teammate throws to you; the computer plays everybody else.`,
};
const SAYS_TWO: RoomSays = {
  title: "Football with a friend",
  head: "Two on two, same team",
  line: `Two phones. ${TWO_WHO}`,
  who: TWO_WHO,
  more: "Four tries to get it all the way. The computer covers you both.",
};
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
  city,
}: {
  /** Come from the City's gate with a friend: the code is agreed already, `make` says whose room it is. */
  city?: { code: string; make: boolean } | undefined;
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
  // (While they are in the room the field is built ahead, as on the page: whoever comes by an invitation has never been there.)
  const playing = !!room.game;
  useEffect(() => {
    if (playing) return;
    let gone = false, stop = () => undefined as void;
    void import("@/components/park/warm").then((m) => !gone && (stop = m.lotAhead()));
    return () => ((gone = true), stop());
  }, [playing]);
  // Opened from an invitation's link: the code is in the address, and he is in with that one tap.
  useEffect(() => {
    const code = takeInvite("foot");
    if (city) (city.make ? room.makeAs : join)(city.code);
    else if (code) join(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (From the City: out of the room is back to the gate, not to football Park's page of codes.)
  const been = useRef(false);
  useEffect(() => {
    if (at !== "door") been.current = true;
    else if (city && been.current) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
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
  // (Or basketball's one on one against a friend, which has a room for two as well.)
  const cage = team === `${FOOT_ROOM}-${CAGE_TWO}`;
  const other = at === "in" && !host && (!foot || cage || together !== !!two);
  useEffect(() => {
    if (!other) return void setWrong(false);
    const t = window.setTimeout(() => setWrong(true), 2500);
    return () => window.clearTimeout(t);
  }, [other]);
  const kept = useKeptGame(room);
  const g = kept.game;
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
            const seed = mates.go.seed;
            gameBack(() => ((leftMates.current = seed), setMates(null), kept.done()));
          }}
        />
      </Suspense>
    );
  // (One frame before the effect above has it.)
  if (seed && seed !== leftMates.current) return null;
  if (kept.left && foot && !together && !two && !cage) return <LeftGame {...kept.left} />;
  if (g && foot && !together && !two && !cage)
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
        onDone={(r) => gameBack(() => kept.done(r))}
        onAgain={(result) => {
          kept.done(result);
          room.again();
        }}
        onQuit={(result) => {
          gameBack(() => (kept.done(result), room.leave()));
        }}
        makerLeft={room.makerLeft}
        onScore={kept.tally}
      />
    );
  if (wrong)
    return (
      <Page title="Football with a friend" onBack={room.leave}>
        <p className="max-w-xs text-base font-semibold">
          {cage
            ? "That code is for one on one at the Cage. Open basketball Park, One on one with a friend, and join there."
            : !foot
            ? "That code is for a basketball game. Open basketball Park, With friends, and join there."
            : together
              ? "That code is for two on two together. Open football Park, Same team with a friend, and join there."
              : "That code is for a game against each other. Open football Park, Against a friend, and join there."}
        </p>
        <button type="button" className={plain} onClick={room.leave}>
          Back
        </button>
      </Page>
    );
  return <TwoRoom room={room} onClose={onClose} say={two ? SAYS_TWO : SAYS_FOOT} />;
}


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
  onAgain,
  onQuit,
  makerLeft,
  onScore,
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
  onAgain: (result: NonNullable<Parameters<ParkRoomView["done"]>[0]>) => void;
  /** "Leave" on the end screen: the result is kept, and the room left. */
  onQuit: (result: NonNullable<Parameters<ParkRoomView["done"]>[0]>) => void;
  makerLeft: string;
  /** The score and whether it is over, as they change (kept-game.tsx). */
  onScore?: (score: readonly number[], over: boolean) => void;
}) {
  useLiveStart(parkStart("nfl", { ...footballTeam(team), ab: names[seat ? 0 : 1].trim().slice(0, 3).toUpperCase(), name: names[seat ? 0 : 1] }, { line: "One on each side, two phones", tips: ["lot"] }));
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
  /** Whose field is there, and a snap that waits for the other one's: a minute at the most (dark.ts). */
  const [lit] = useState(() => new BothFields(performance.now()));
  // What the field is handed: always this one object; only its door changes (football/game.tsx, LotDrive).
  // (The thumb as last said, and how far ahead of the game it may draw him: net/own-lead.ts.)
  const [own] = useState(() => ({ pressed: [] as string[], lead: new OwnLead(), thumb: [0, 0] as [number, number] }));
  const drive: LotDrive = useMemo<LotDrive>(
    () => ({
      door: null,
      seat: k,
      // (The other person's name, for the scoreboard.)
      them: names[1 - k]!,
      step: false,
      call: (play, mine) => phone.press(footCall(play, mine)),
      snap: () => void (lit.snap(performance.now()) && phone.press(footSnap())),
      shown: () => void (lit.here = true),
      dark: () => lit.gone(performance.now()),
      tryFor: (n) => phone.press(footTry(n)),
      press: (what, ...args) => {
        if (ownLeadOn() && phone.role !== "host") own.pressed.push(what);
        for (const p of footPress(what, args, drive.door?.cast() ?? [])) phone.press(p);
      },
      again: () => again.current(),
      leave: () => quit.current(),
      stick: (x, y) => {
        own.thumb = [x, y];
        phone.stick(x, y);
      },
      early: (sim): string[] => {
        const id: string | undefined = (drive.seat ? drive.door?.game.other : drive.door?.game.me)?.id;
        const pressed = own.pressed.splice(0);
        return id ? pressed.flatMap((what) => earlyMove(sim, id, what) ?? []) : [];
      },
      ahead: (sim, dt): (() => void) | null => {
        const id: string | undefined = (drive.seat ? drive.door?.game.other : drive.door?.game.me)?.id;
        const played: [number, number] | null = phone.role === "host" ? null : (phone.copy as FootCopy<LotDoor>).stickOf(drive.seat);
        return ownLeadOn() && id && played ? aheadPlay(own.lead, sim, id, own.thumb, played, performance.now() / 1000, dt) : null;
      },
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
      if (phone.role === "host" && phone.game) (phone.game as FootGame<LotDoor>).stands(lit.stands(performance.now()));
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
      onScore?.(s.score, s.over);
      const say = s.over ? "" : words.say(s, performance.now()) || (lit.here && lit.far.waits(performance.now()) ? `The field is still loading for ${names[1 - k]!.trim().slice(0, 14) || "your friend"}.` : "");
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
  // Each phone says it while its own field is still loading; the one that runs the game lets it stand still until both are there, and a snap waits: nobody plays in the
  // dark. (An older phone never says it. And a minute at the most: then there is something else wrong.)
  useEffect(() => {
    const line = `park-foot-dark-${code}-${seed}`;
    wire.join(line, (m) => (m as { seat?: unknown } | null)?.seat === 1 - k && lit.far.heard(performance.now()));
    const t = window.setInterval(() => {
      if (!lit.here) wire.send(line, { seat: k });
      if (lit.due(performance.now())) phone.press(footSnap());
    }, 300);
    return () => {
      window.clearInterval(t);
      wire.leave(line);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone, wire]);
  // (For the button the field draws: the result is read at the tap, and the newest hands are the ones used.)
  const again = useRef(() => {});
  const quit = useRef(() => {});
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
  again.current = () => onAgain(result());
  quit.current = () => onQuit(result());
  drive.makerLeft = makerLeft || undefined;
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
