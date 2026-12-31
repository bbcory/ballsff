/**
 * Park with friends: make a game and get a code, or type a friend's code; see who is in; the one who made it picks the
 * computer team and starts. Up to three friends on one squad against the computer; the computer plays any empty spot.
 * Only where the arcade look is on. How the phones share one game: docs/park-online.md.
 *
 * `makeWire` is how the phones reach each other: the app's realtime service in the app, a stand-in on test pages.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { cameByLink, takeInvite } from "@/lib/park/net/invite";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { gameBack } from "@/components/rebuild/start";
import { useLiveStart } from "@/components/rebuild/start/live";
import { parkStart } from "@/components/rebuild/start/plain";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { ownerOf, setParkCourt } from "@/lib/park/court";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";
import { GYM_ROOM, gymFromRoom, runIn } from "@/lib/park/net/gym";
import { parkPicks, parkSquadFor } from "@/lib/park/game/squad";
import { phone as thisPhone, whoIsYou } from "@/lib/park/kept";
import { manOut, ownMen } from "@/lib/park/net/man";
import { squadKit, type SquadCopy } from "@/lib/park/net/park-kit";
import { CAGE_TWO, cageTwoSetup } from "@/lib/park/net/cage-two";
import { ONE } from "@/lib/park/game/one";
import { Page, plain, TwoRoom, type RoomSays } from "@/components/park/two-room";
import { ParkPhone } from "@/lib/park/net/phone";
import { FOOT_ROOM, type Go, type Member } from "@/lib/park/net/room";
import { AWAY, type ParkSetup } from "@/lib/park/game/game";
import type { Wire } from "@/lib/park/net/types";
import { ParkWords } from "@/lib/park/net/words";
import { useParkClothes } from "./clothes/in-game";
import { TEAM_OUTFITS } from "./clothes/team-outfits";
import { myOutfit, sideOutfits } from "./clothes/mine";
import { roundUp } from "./clothes/wardrobes";
import { dressGame, outfitText, readOutfit } from "./clothes/wear";
import { SQUAD_NOW } from "./clothes/park-outfits";
import { RoomLook } from "./menu/room-look";
import { useParkRoom, type ParkRoomView, type ParkWire } from "./use-room";
import { LeftGame, useKeptGame } from "./kept-game";
import { CALLS, IN, MOVES } from "@/lib/rebuild/nba/play/sim";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import { sfx } from "@/components/rebuild/gameday/sound";

export type { ParkWire } from "./use-room";

const GYM_KIT: CourtKit = {
  c: "#b45309",
  c2: "#fff7ed",
  ab: "GYM",
  city: "The Old Gym",
  name: "The Old Gym",
};
const US: CourtKit = {
  c: "#1d4ed8",
  c2: "#f8fafc",
  ab: "YOU",
  city: "Home court",
  name: "Your squad",
};

export function ParkFriends({
  onClose,
  makeWire,
  name,
  versus = false,
  one = false,
  city,
  to,
  testCard,
  testGym = false,
  testEasy = false,
}: {
  onClose: () => void;
  makeWire: () => ParkWire;
  name: string;
  /** Test pages only, until the room has the choice drawn: a game this phone makes has people on both teams. */
  versus?: boolean;
  /** ONE ON ONE at the Cage against a friend: a room for two, one a side, to 7 (lib/park/net/cage-two.ts). */
  one?: boolean | undefined;
  /** Come from the City's gate with a friend: the code is agreed already, `make` says whose room it is. */
  city?: { code: string; make: boolean } | undefined;
  /** Test pages only: a short game, first to this many. */
  to?: number;
  /** Test pages only: this phone's own player, in place of the one picked on the Park page. */
  testCard?: unknown;
  /** Test pages only, until the room has the choice drawn: a game this phone makes is the Old Gym, five on five. */
  testGym?: boolean;
  /** Test pages only: the gym's first two fives of a run can't play, so a picture run sees two wins in a row. */
  testEasy?: boolean;
}) {
  // (Until closets exist nobody says what he wears: each seat then stands and plays in that seat's own outfit of the
  // squad's three, so two friends never look like twins. Once a phone names an outfit it is carried and worn.)
  // The clothes come down while the friends gather, for every size a player is drawn at in the game.
  useParkClothes();
  // Who he is: his own career player as the Park page has him, read once as the door opens (the stand-in until then,
  // and for somebody without one).
  const [card, setCard] = useState<unknown>(undefined);
  useEffect(() => {
    let gone = false;
    void (testCard !== undefined ? Promise.resolve(testCard) : ownCard()).then(
      (c) => !gone && setCard(c),
    );
    return () => void (gone = true);
  }, [testCard]);
  const room = useParkRoom({ makeWire, name, outfit: MINE(), card });
  const { host, at, setVersus, join } = room;
  // ONE ON ONE against a friend: the maker's phone says what the room is for, and it then holds two, one a side.
  const cage = room.team === `${FOOT_ROOM}-${CAGE_TWO}`;
  useEffect(() => {
    if (one && host && at === "in" && !cage) room.pick(`${FOOT_ROOM}-${CAGE_TWO}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [one, host, at, cage]);
  // A code typed here that belongs to the other basketball game: say so. (A room for one on one is Park with friends for a
  // blink while its maker's phone is still telling it what it is for, so this waits a moment.)
  const [wrong, setWrong] = useState(false);
  const other = at === "in" && !host && (one ? !cage : cage);
  useEffect(() => {
    if (!other) return void setWrong(false);
    const t = window.setTimeout(() => setWrong(true), one ? 2500 : 0);
    return () => window.clearTimeout(t);
  }, [other, one]);
  // Opened from an invitation's link: the code is in the address, and he is in with that one tap.
  useEffect(() => {
    const code = takeInvite("hoops");
    if (city) (city.make ? room.makeAs : join)(city.code);
    else if (code) join(code);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // (From the City: out of the room is back to the gate, not to Park's page of codes.)
  const been = useRef(false);
  useEffect(() => {
    if (at !== "door") been.current = true;
    else if (city && been.current) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at]);
  // Whoever comes by a link is ready on arrival: he just said he wants to play. He may still say he isn't.
  useEffect(() => {
    if (at === "in" && !host && cameByLink()) room.ready(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, host]);
  const on = room.versus;
  useEffect(() => {
    if (versus && host && at === "in" && !on) setVersus(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versus, host, at, on]);
  const { mode, setMode } = room;
  useEffect(() => {
    if (testGym && host && at === "in" && mode !== "gym") setMode("gym");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testGym, host, at, mode]);
  // Leaving a game that is still going is not final: his friends play on, and he can go back in.
  const [out, setOut] = useState(-1);
  const [again, setAgain] = useState(0);
  const kept = useKeptGame(room);
  const g = kept.game;
  if (kept.left) return <LeftGame {...kept.left} />;
  if (g && out === g.go.seed)
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground">
        <p className="text-xl font-bold">{one ? "Your friend is still playing" : "Your friends are still playing"}</p>
        <p className="text-sm text-muted-foreground">The computer has your man.</p>
        <button
          type="button"
          onClick={() => {
            setAgain((v) => v + 1);
            setOut(-1);
          }}
          className="min-h-14 w-full max-w-xs rounded-2xl bg-primary px-6 text-base font-bold text-primary-foreground"
        >
          Back into the game
        </button>
        <button
          type="button"
          onClick={() => {
            setOut(-1);
            kept.done();
          }}
          className="min-h-12 w-full max-w-xs rounded-2xl border border-border px-6 text-sm font-semibold"
        >
          Leave for good
        </button>
      </div>
    );
  if (g && cage === one)
    return (
      <FriendsGame
        one={one}
        key={`${g.go.seed}-${again}`}
        {...g}
        rejoin={again > 0}
        to={to}
        testEasy={testEasy || testGym}
        onLeave={() => gameBack(() => setOut(g.go.seed))}
        onDone={(r) => gameBack(() => kept.done(r))}
        onScore={kept.tally}
      />
    );
  // A code typed here that belongs to a football room (two people at the Lot): that game has its own screen.
  if (room.at === "in" && !host && !cage && room.team.startsWith(`${FOOT_ROOM}-`))
    return (
      <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground">
        <p className="max-w-xs text-base font-semibold">
          That code is for a football game. Open football Park, Against a friend, and join there.
        </p>
        <button
          type="button"
          className="min-h-12 w-full max-w-xs rounded-2xl border border-border px-6 text-sm font-semibold"
          onClick={room.leave}
        >
          Back
        </button>
      </div>
    );
  if (wrong)
    return (
      <Page title={one ? "One on one with a friend" : "With friends"} onBack={room.leave}>
        <p className="max-w-xs text-base font-semibold">
          {cage
            ? "That code is for one on one at the Cage. Open Park, One on one with a friend, and join there."
            : "That code is for a game with friends. Open Park, With friends, and join there."}
        </p>
        <button type="button" className={plain} onClick={room.leave}>
          Back
        </button>
      </Page>
    );
  if (one) return <TwoRoom room={room} onClose={onClose} say={SAYS_ONE} />;
  return <RoomLook room={room} onClose={onClose} />;
}

/** A person's name on the scoreboard: a few capital letters. */
const short = (name: string | undefined) => (name ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase() || "HIM";
const SAYS_ONE: RoomSays = {
  title: "One on one with a friend",
  head: "One on one at the Cage",
  line: `Two phones, you against your friend. First to ${ONE.to}.`,
  who: `First to ${ONE.to}, by ones and twos.`,
  more: "Over the line is out. Check up top after every score; whoever was scored on gets the ball.",
};

/** What this person wears, as the room carries it: the same outfit as in his own games (clothes/mine.ts). */
const MINE = (): string => outfitText(myOutfit());

/** This phone's own player for the others: the one picked on the Park page, or nothing (the stand-in). Never throws. */
async function ownCard(): Promise<unknown> {
  try {
    const said = whoIsYou(thisPhone());
    if (said === null) return undefined;
    const picks = await parkPicks();
    const slot = picks.find((p) => p.slot === said)?.slot ?? picks[0]?.slot ?? null;
    if (slot === null) return undefined;
    return manOut((await parkSquadFor(slot))[0]!);
  } catch {
    return undefined;
  }
}

/** Test pages only: a man with every rating the same, so a picture run can see a win. */
const rated = <P extends { a: Record<string, number> }>(p: P, v: number): P => ({
  ...p,
  a: Object.fromEntries(Object.keys(p.a).map((k) => [k, v])) as P["a"],
});

/** One game, played through the link. Every phone draws the same copy; one of them runs the game (phone.ts). */
function FriendsGame({
  code,
  go,
  names,
  outfits,
  cards,
  seat,
  wire,
  rejoin,
  to,
  testEasy,
  one,
  onLeave,
  onDone,
  onScore,
}: {
  /** ONE ON ONE at the Cage against a friend: the two of them, nobody else. */
  one?: boolean | undefined;
  code: string;
  go: Go;
  me: Member;
  names: string[];
  outfits: (string | undefined)[];
  cards: unknown[];
  seat: number;
  wire: Wire;
  /** He left this game and comes back into it: it is already going, on somebody else's phone. */
  rejoin: boolean;
  to: number | undefined;
  testEasy: boolean;
  /** Leave game, while it is still going. */
  onLeave: () => void;
  onDone: ParkRoomView["done"];
  /** The score and whether it is over, as they change (kept-game.tsx). */
  onScore?: (score: readonly number[], over: boolean) => void;
}) {
  useLiveStart(
    (() => {
      const me = seat >= AWAY ? 1 : 0, team = parkTeam(go.foe), five = go.foe === GYM_ROOM, us = one ? "You" : "Your team";
      if (one || go.away) return parkStart("nba", { ab: (names[me ? 0 : AWAY] ?? "Friend").trim().slice(0, 3).toUpperCase(), c: team.c, c2: team.c2, name: names[me ? 0 : AWAY] ?? "Friend" }, { me: us, head: one ? "The Cage" : undefined, line: one ? `First to ${ONE.to}` : "Your friends on both teams", tips: ["hoops"] });
      return parkStart("nba", five ? { ab: "GYM", c: GYM_KIT.c, c2: GYM_KIT.c2, name: GYM_KIT.name } : team, { me: us, line: five ? "First to 21, winners stay on" : team.weakness, tips: ["hoops", "mates"] });
    })(),
  );
  // What the card after the game needs: who won, as this phone's team sees it, and whether the maker's phone was gone.
  const result = () => {
    const s = phone.state();
    const mine = seat >= AWAY ? 1 : 0;
    return {
      won: s.score[mine]! > s.score[1 - mine]!,
      score: [s.score[mine], s.score[1 - mine]] as [number, number],
      makerGone: seat !== 0 && s.here[0] === false,
      // (Numbers from a game that changed phones would not add up to the score: none then.)
      stats:
        s.round === 1 && (phone.copy as SquadCopy).stats.length
          ? (phone.copy as SquadCopy).stats
          : null,
    };
  };
  // The Old Gym, five on five: the friends on one five (net/gym.ts), the same ten men on every phone.
  const [gym] = useState(() => {
    const g = go.foe === GYM_ROOM && !go.away ? gymFromRoom(go, to) : null;
    // (Test pages only: the first five of a run can't play, so a picture run sees a win and then a loss.)
    if (!g || !testEasy || (runIn(go.run, go.ids.length)?.run.wins ?? 0) > 1) return g;
    return {
      ...g,
      squad: g.squad.map((p) => rated(p, 99)),
      gym: { them: g.gym!.them.map((p) => rated(p, 25)) },
    };
  });
  // (One on one's room names no team: the Cage's own boards.)
  const foe = parkTeam(one ? "sunday" : go.foe);
  // Every man carries his person's name on this phone, and this phone's own is "You". (Names are only drawn.)
  const named = (p: ReturnType<typeof testSquad>[number], k: number) =>
    names[k] && names[k] !== "Computer" ? { ...p, n: k === seat ? "You" : names[k]! } : p;
  // People on both teams: the other three (the same stand-ins under other names until people bring their own players).
  const [away] = useState(() =>
    go.away
      ? ownMen(
          testSquad().map((p, k) => ({ ...p, id: `away${k}`, n: `Away ${k + 1}` })),
          cards.slice(AWAY),
        ).map((p, k) => named(testEasy ? rated(p, 25) : p, AWAY + k))
      : null,
  );
  // Who wears what, decided once as the game opens: each friend in what his phone said he has on, a spot the computer
  // plays in the stand-in's own clothes, the other team in theirs. (Late or missing clothes mean a uniform all game.)
  const [worn] = useState(() => {
    if (gym) {
      // Everybody in his own clothes, each five in one color: the friends' five first on every phone (the maker's
      // outfit leads it), so all of them see the same colors.
      const own = (id: string) => {
        for (const t of PARK_TEAMS) {
          const i = t.players.findIndex((p) => p.id === id);
          if (i >= 0) return TEAM_OUTFITS[t.id]?.[i];
        }
        return SQUAD_NOW[id];
      };
      const person = (id: string) => {
        const k = gym.seats.findIndex((at) => gym.squad[at]!.id === id);
        return k >= 0 ? readOutfit(outfits[k]) : undefined;
      };
      const five = gym.squad.map((m) => ({ id: m.id, outfit: person(m.id) ?? own(m.id) }));
      const lead = gym.squad[gym.seats[0]!]!.id;
      const g = dressGame(
        sideOutfits(
          [...five.filter((m) => m.id === lead), ...five.filter((m) => m.id !== lead)],
          gym.gym!.them.map((m) => ({ id: m.id, outfit: own(m.id) })),
        ),
        roundUp,
      );
      g.on();
      return g;
    }
    const ours = testSquad().map(
      (p, k) => [p.id, readOutfit(outfits[k]) ?? SQUAD_NOW[p.id]] as const,
    );
    // People on both teams: everybody in his own, but each side in one color on top, the maker's team first on every
    // phone so all of them see the same colors (clothes/mine.ts).
    const d = dressGame(
      away
        ? sideOutfits(
            ours.map(([id, outfit]) => ({ id, outfit })),
            away.map((p, k) => ({ id: p.id, outfit: readOutfit(outfits[AWAY + k]) })),
          )
        : {
            ...Object.fromEntries(ours),
            ...Object.fromEntries(
              foe.players.map((p, i) => [p.id, TEAM_OUTFITS[foe.id]?.[i]] as const),
            ),
          },
      roundUp,
    );
    d.on();
    return d;
  });
  useEffect(() => {
    worn.on();
    return () => worn.off();
  }, [worn]);
  const court = () =>
    gym
      ? setParkCourt("gym")
      : setParkCourt("cage", false, ownerOf(foe));
  // The court is asked for as the game opens, so it is named before anything below is drawn.
  const phone = useMemo(() => {
    court();
    const seats = go.ids.map((_, k) => k);
    const theirs = (go.away ?? []).map((_, k) => k);
    const setup: ParkSetup = one && away
      ? cageTwoSetup(named(ownMen(testSquad(), cards)[0]!, 0), away[0]!, go.seed, to)
      : gym
      ? {
          ...gym,
          ...(go.pass ? { pass: 1 as const } : {}),
          // Everybody as himself here too: his own player in the place his phone has in the five.
          squad: gym.squad.map((p) => {
            const k = gym.seats.findIndex((at) => gym.squad[at] === p);
            return k < 0 ? p : named(ownMen([p], [cards[k]])[0]!, k);
          }),
        }
      : {
          seed: go.seed,
          // Everybody as himself: his own player where his phone told one that passes, the stand-in otherwise.
          squad: ownMen(testSquad(), cards)
            .map((p) => (testEasy ? rated(p, 99) : p))
            .map(named),
          seats,
          foe: go.foe,
          ...(go.pass ? { pass: 1 as const } : {}),
          ...(to ? { to } : {}),
          ...(away ? { away: { squad: away, seats: theirs } } : {}),
        };
    return new ParkPhone({
      room: `${code}-${go.seed}`,
      seat,
      // (The line to run the game: the maker's team first, then the other.)
      line: [...seats, ...theirs.map((k) => AWAY + k)],
      kit: squadKit(setup, seat),
      wire,
      begin: !rejoin,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, go.seed]);
  useEffect(() => {
    court();
    // (Picture pages on this PC look at the game, and play it, through this.)
    if (import.meta.env.DEV) (window as unknown as { __parkPhone?: [ParkPhone, number] }).__parkPhone = [phone, seat];
    // The app going to the background: say so at once, so the others don't wait for the silence.
    const seen = () => (document.visibilityState === "hidden" ? phone.away() : phone.back());
    const bye = () => phone.away();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("pagehide", bye);
    return () => {
      document.removeEventListener("visibilitychange", seen);
      window.removeEventListener("pagehide", bye);
      phone.close();
      setParkCourt(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  const shown = useMemo<OnlineGame>(() => {
    const copy = phone.copy as SquadCopy;
    const sim = copy.sim;
    const mine = () => {
      const m = copy.man();
      return { me: m, has: !!m && sim.ball.state === "held" && sim.ball.holder === m.i };
    };
    const call = (what: number) => phone.press([IN.call, what, 0]);
    const pad: Pad = {
      stick: (dx, dy) => phone.stick(dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
      shootDown: () =>
        mine().has || sim.loose() ? phone.press([IN.shootDown, 0, 0]) : call(CALLS.pick),
      // The release says which step of the shot this phone was showing, so a good release counts as one on any line.
      shootUp: () => {
        const m = mine().me;
        phone.press([
          IN.shootUp,
          phone.role !== "host" && m?.shot && m.shot.rel < 0
            ? Math.max(1, Math.round(m.shot.t))
            : 0,
          0,
        ]);
      },
      pass: (to = -1) => (mine().has ? phone.press([IN.pass, to, 0]) : call(CALLS.ball)),
      dribble: (kind, lr = 0) =>
        mine().has
          ? phone.press([IN.move, kind ? MOVES.indexOf(kind) + 1 : 0, Math.sign(lr)])
          : call(CALLS.cut),
      callPlay: () => undefined,
      contest: () => phone.press([IN.contest, 0, 0]),
      steal: () => phone.press([IN.steal, 0, 0]),
      swap: () => phone.press([IN.swap, 0, 0]),
      take: () => undefined,
      callCover: () => undefined,
    };
    return {
      sim,
      team: seat >= AWAY ? 1 : 0,
      pad,
      kits: one
        ? // One on one: the two people by name on the board, and "YOU" is this phone's own person on both phones.
          [
            { ...US, ab: seat === 0 ? "YOU" : short(names[0]), name: seat === 0 ? "You" : (names[0] ?? "Friend") },
            { c: foe.c, c2: foe.c2, city: foe.name, ab: seat >= AWAY ? "YOU" : short(names[AWAY]), name: seat >= AWAY ? "You" : (names[AWAY] ?? "Friend") },
          ]
        : [
            gym ? { ...US, name: "Your five" } : US,
            gym ? GYM_KIT : { c: foe.c, c2: foe.c2, ab: foe.ab, city: foe.name, name: foe.name },
          ],
      note: one ? `One on one · first to ${sim.park?.rules.to ?? ONE.to}` : `${gym ? GYM_KIT.name : foe.name} · first to ${sim.park?.rules.to ?? 21}`,
      final: () => {
        const f = sim.final();
        // (One on one: a copy keeps no box score, and every point of a side is its one man's.)
        if (one) f.hl.forEach((l) => (l.pts = f.hs)), f.al.forEach((l) => (l.pts = f.as));
        return f;
      },
      career: () => {
        const { me: m, has } = mine();
        if (!m) return null;
        if (m.side === 1)
          return {
            big: "BLOCK",
            top: "STEAL",
            low: sim.handler()?.man !== m.i ? "TAKE" : "",
            cards: false,
          };
        return has
          ? {
              big: copy.checking ? "CHECK" : sim.park?.clear ? "SHOOT" : "TAKE IT BACK",
              top: "PASS",
              low: "MOVE",
              cards: false,
            }
          : one
            ? // (Nobody to screen for, call to or cut for: the ball is in the air or loose, and the big button jumps for it.)
              { big: "JUMP", top: "", low: "", cards: false }
            : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      // The game can't be paused for one of three: every drawn frame moves the link on.
      alone: false,
      frame: () => phone.tick(performance.now()),
      over: (
        <FriendsHud
          phone={phone}
          copy={copy}
          seat={seat}
          names={names}
          {...(onScore ? { onScore } : {})}
          onDone={() => onDone(result())}
        />
      ),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);
  return (
    <NbaPractice
      key={go.seed}
      onClose={() => (phone.state().over ? onDone(result()) : onLeave())}
      online={shown}
    />
  );
}

/** The one line about the line, who has to take it back, and the way out when it is over. */
function FriendsHud({
  phone,
  copy,
  seat,
  names,
  onDone,
  onScore,
}: {
  phone: ParkPhone;
  copy: SquadCopy;
  seat: number;
  names: string[];
  onDone: () => void;
  onScore?: (score: readonly number[], over: boolean) => void;
}) {
  const words = useMemo(() => new ParkWords(seat, names), [seat, names]);
  const [line, setLine] = useState("");
  const [over, setOver] = useState(false);
  const [paused, setPaused] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    let held = false;
    const id = window.setInterval(() => {
      // The pause menu can't stop a game his friends are in: while it is up the computer has his man, as when the app
      // is put away, and the others are told he stepped away.
      const p = isPaused();
      if (p !== held) {
        held = p;
        if (p) phone.away();
        else if (document.visibilityState !== "hidden") phone.back();
        setPaused(p);
      }
      // A page in the background draws no frames: keep the link alive from here too.
      if (document.visibilityState === "hidden") phone.tick(performance.now());
      const s = phone.state();
      setLine(words.say(s, performance.now()));
      setOver(s.over);
      onScore?.(s.score, s.over);
      tick((v) => v + 1);
    }, 150);
    return () => window.clearInterval(id);
  }, [phone, words]);
  // The game is over: the last play can be seen for a moment, then everybody is back together on the card after it.
  useEffect(() => {
    if (!over) return;
    const id = window.setTimeout(onDone, arcadeOn() ? 5000 : 2500); // (new look: long enough for the winners to finish; the button still leaves at once)
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  const sim = copy.sim;
  // A teammate calling for the ball: the one who has it is told who, with a short sound the moment it starts.
  const me = copy.man();
  const mine = seat >= AWAY ? 1 : 0;
  const has = !!me && sim.ball.state === "held" && sim.ball.holder === me.i;
  const asks = has ? copy.calling().filter((k) => k !== seat && (k >= AWAY ? 1 : 0) === mine) : [];
  const asker = asks.length ? (names[asks[asks.length - 1]!] ?? "A teammate") : "";
  const heard = useRef("");
  useEffect(() => {
    if (asker && asker !== heard.current) {
      sfx.tick();
      window.setTimeout(() => sfx.tick(), 110);
    }
    heard.current = asker;
  }, [asker]);
  const say = line ? (
    <div
      role="status"
      className="pointer-events-none absolute inset-x-0 top-[calc(var(--safe-top,0px)+96px)] z-[81] flex justify-center px-3"
    >
      <span className="rounded-full border border-border bg-background/90 px-4 py-1.5 text-center text-[13px] font-bold leading-snug">
        {line}
      </span>
    </div>
  ) : null;
  if (over) {
    const s = phone.state().score;
    return (
      <>
        {say}
        <div className="absolute inset-x-0 bottom-[calc(var(--safe-bottom,0px)+14px)] z-[80] flex flex-col items-center gap-2">
          <span className="rounded-full border border-border bg-background/90 px-4 py-1.5 text-[15px] font-bold">
            {s[mine]! > s[1 - mine]! ? "You won" : "You lost"} {s[mine]}-{s[1 - mine]}
          </span>
          <button
            type="button"
            onClick={onDone}
            className="min-h-12 rounded-2xl bg-primary px-7 font-bold text-primary-foreground"
          >
            Back to your friends
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      {say}
      {paused && (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--safe-bottom,0px)+14px)] z-[90] flex justify-center px-3"
        >
          <span className="rounded-full border border-border bg-background px-4 py-2 text-center text-[14px] font-bold leading-snug">
            Your friends play on. The computer has your man.
          </span>
        </div>
      )}
      {asker && !paused && (
        <div
          role="status"
          className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--safe-bottom,0px)+18px)] z-20 flex justify-center px-3"
        >
          <span className="rounded-full border border-primary bg-background/90 px-4 py-1.5 text-[14px] font-bold">
            {asker} wants the ball · PASS
          </span>
        </div>
      )}
      {/* (His own is said at the arc: practice.tsx.) */}
      {!line && !sim.park?.clear && !copy.checking && sim.phase === "live" && sim.offTeam !== mine && (
        <div className="pointer-events-none absolute left-[max(0.75rem,var(--side-l,0px))] top-[66px] z-20 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">
          THEY HAVE TO TAKE IT BACK
        </div>
      )}
    </>
  );
}
