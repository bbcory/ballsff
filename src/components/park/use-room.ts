/**
 * Park with friends: the room, for a screen to draw. Who sits where, who is ready, the code, the team, and the few
 * things a person can do in it. It holds no looks: friends.tsx draws it plainly, the Park menu will draw it its own way.
 *
 *   const room = useParkRoom({ makeWire, name });
 *   room.make() / room.join("ABCDE") / room.pick(team) / room.ready(true) / room.start() / room.leave()
 *   room.seats[k] = { name, kind: "person" | "computer", you, host, ready, outfit? }
 *   room.game is set while a game is on: hand it to the game screen, and call room.done() when it is over.
 */
import { inviteText } from "@/lib/park/net/invite";
import { TWO_ROOM } from "@/lib/park/net/two-on";
import { CAGE_TWO } from "@/lib/park/net/cage-two";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { gymAfter } from "@/lib/park/game/squad";
import { GYM_ROOM, gymNext, gymSpots, runIn, runOut } from "@/lib/park/net/gym";
import { manIn } from "@/lib/park/net/man";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import {
  newCode,
  ParkRoom,
  ROOM,
  shownNames,
  type Ended,
  type Go,
  type Member,
  type RoomState,
  cardMark,
  FOOT_ROOM,
} from "@/lib/park/net/room";
import type { Wire } from "@/lib/park/net/types";

export type ParkWire = Wire & { close: () => void };

export interface RoomSeat {
  name: string;
  /** "computer": nobody has this spot, the computer plays it. */
  kind: "person" | "computer";
  you: boolean;
  /** He made the game: he picks the team and starts it. */
  host: boolean;
  ready: boolean;
  /** His phone has said nothing for a little while; his place is kept (lib/park/net/room.ts). */
  away?: boolean;
  /** What he wears, as park/clothes/wear.ts wrote it. */
  outfit?: string;
  /**
   * His own player, checked (net/man.ts), under his person's name: for standing in the room as himself. Left out: he
   * has none, or what his phone said was not a Park player; he is the stand-in then.
   */
  man?: PPlayer;
  /**
   * The Old Gym only: which man of the five he will be in the next game ("you", "mate1", "mate2"). A person keeps his
   * man through a visit, so this is not always his place in the row.
   */
  spot?: string;
}

export interface ParkRoomView {
  /** "door": not in a room. "looking": asking for it. "in": in it. The rest say why not (room.ts). */
  at: "door" | RoomState["at"];
  code: string;
  /** Always three: this phone's own team (with one squad against the computer, the squad). */
  seats: RoomSeat[];
  /** People on both teams is switched on (the maker's choice). */
  versus: boolean;
  /** People on both teams: the other team's three, as this phone sees it. Empty when it is off. */
  others: RoomSeat[];
  /** People on both teams: the team this phone is on, 0 the maker's. */
  side: 0 | 1;
  /** This phone made the game. */
  host: boolean;
  /** The name of whoever made it. */
  by: string;
  /** Their name once they have left the room (room.ts). Empty: they haven't. */
  makerLeft: string;
  /** The computer team's id. */
  team: string;
  /** A game to play now, or null. */
  game: {
    code: string;
    go: Go;
    me: Member;
    /** By the game's seat: 0 to 2 the maker's team, and with people on both teams 3 to 5 the other. */
    names: string[];
    outfits: (string | undefined)[];
    /** Each person's own player as his phone told it, unchecked (net/man.ts `ownMen` checks it). */
    cards: unknown[];
    /** This phone's seat in the game. */
    seat: number;
    wire: Wire;
  } | null;
  /** A game has been played in this room already. */
  playedOne: boolean;
  /** This phone is in the room while the others play a game that started without it. False again when that game ends. */
  without: boolean;
  /**
   * The game just played, for the card that everybody sees after it; null before a game and once the next one starts
   * or the card is put away (`closeAfter`). The room goes on underneath: `seats` shows who is still there and who has
   * said he is in for the next one (`ready`).
   */
  after: {
    /** This phone's team won. */
    won: boolean;
    /** This phone's team first. */
    score: [number, number];
    /** The computer team that was played (its id), and the one a level up, if there is one and they won. */
    team: string;
    next: string | null;
    /**
     * Where this phone stands with the next game: "ask" (nothing tapped yet), "in" (a friend said he is in, or the
     * maker tapped Again or Next team and it starts the moment everybody still there is in), and for the maker
     * `waitingFor` names who hasn't said so yet.
     */
    mine: "ask" | "in";
    waitingFor: string[];
    /**
     * The people who played (no computer men), with their numbers from the phone that ran the game. Left out when
     * that phone changed during the game: the numbers would not add up to the score.
     */
    people?: {
      name: string;
      you: boolean;
      /** On this phone's team. */
      mine: boolean;
      /** He has said he is in for the next one. */
      inNext?: boolean;
      s: { pts: number; reb: number; ast: number; stl: number; blk: number; tpm: number };
    }[];
    /** People were on both teams. */
    versus?: boolean;
    /**
     * It was the Old Gym, five on five (`team` is then "gym", no park team): `stays` their five won and stays on,
     * `row` how many in a row it has won now (0 after a loss).
     */
    gym?: { stays: boolean; row: number };
  } | null;
  /** After a game. A friend: I'm in for the next one. The maker: the same team again, started once everybody still there is in. */
  again(): void;
  /** After a win, the maker only: the same, against the team one level up. */
  nextTeam(): void;
  /** Put the card away and look at the room (nothing is left, nobody is told). */
  closeAfter(): void;
  make(): void;
  join(code: string): void;
  /** Make a room under a code already agreed on (the City's gate). */
  makeAs(code: string): void;
  pick(team: string): void;
  /** The maker: people on both teams (true), or one squad against the computer (false). */
  setVersus(on: boolean): void;
  /** What is played: three on three against `team`, or the Old Gym, five on five (the friends on one five). */
  mode: "three" | "gym";
  /** The maker's choice between the two. Does nothing while people are on both teams. */
  setMode(mode: "three" | "gym"): void;
  /** People on both teams: go to the other team, if it has a spot. Not for the maker. */
  swap(): void;
  ready(on: boolean): void;
  /**
   * Send the code to a friend: the phone's own share sheet where it has one, otherwise the code is copied. Answers
   * "shared", "copied" or "no" (neither worked: the code has to be read out).
   */
  share(): Promise<"shared" | "copied" | "no">;
  start(): void;
  /** The game just played is over on this phone: back to the room. */
  /**
   * The game is over (or this person left it for good): back to the room. With a result, the card after the game shows.
   * `makerGone`: the game saw the maker's phone go, so the room is handed on without waiting for the silence.
   */
  done(
    result?: {
      won: boolean;
      score: [number, number];
      makerGone: boolean;
      /** Each game seat's numbers (points, rebounds, assists, steals, blocks, threes), or null when they can't be trusted. */
      stats: (number[] | null)[] | null;
    },
    /** The game it was, when the room has already put it away (kept-game.tsx). */
    of?: Go,
  ): void;
  /** How the last finished game ended, as the maker's phone had it. */
  ended: Ended | null;
  leave(): void;
}

const newSeed = () => Math.floor(Math.random() * 1e6);
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function useParkRoom({
  makeWire,
  name,
  outfit,
  card,
}: {
  makeWire: () => ParkWire;
  name: string;
  outfit?: string;
  /** His own player (net/man.ts `manOut`), as it is when he makes or joins a room. Left out: the stand-in. */
  card?: unknown;
}): ParkRoomView {
  const mine = useRef(card);
  mine.current = card;
  const me = useMemo<Member>(
    () => ({ id: newId(), name: name.trim() || "Player", ...(outfit ? { outfit } : {}) }),
    [name, outfit],
  );
  const wire = useRef<ParkWire | null>(null);
  const room = useRef<ParkRoom | null>(null);
  const known = useRef(new Map<string, string>());
  const [st, setSt] = useState<RoomState | null>(null);
  /** The game this phone has already played, so a finished game doesn't start again by itself. */
  const [played, setPlayed] = useState(-1);
  /** The game just played (the card after it), and what the maker has asked for next. */
  const [after, setAfter] = useState<{
    won: boolean;
    score: [number, number];
    team: string;
    versus: boolean;
    gym: { stays: boolean; row: number } | null;
    /** Who played, by member id, with his numbers. */
    people: { id: string; name: string; mine: boolean; s: number[] }[] | null;
    /** Which game, whether this phone made it, and which side of the maker's score is this phone's. */
    of: { seed: number; made: boolean; side: 0 | 1 };
  } | null>(null);
  const [want, setWant] = useState<"" | "again">("");

  const open = useCallback(
    (code: string, make: boolean) => {
      room.current?.close();
      if (!wire.current) wire.current = makeWire();
      const r = new ParkRoom({
        wire: wire.current,
        code,
        me: { ...me, ...(mine.current ? { card: mine.current } : {}) },
        make,
        foe: PARK_TEAMS[0]!.id,
      });
      room.current = r;
      setPlayed(-1);
      setAfter(null);
      setWant("");
      setSt(r.state());
    },
    [makeWire, me],
  );
  const leave = useCallback(() => {
    room.current?.close();
    room.current = null;
    setAfter(null);
    setWant("");
    setSt(null);
  }, []);
  const inRoom = st !== null;
  // The room talks once a second; the screen looks at it four times a second.
  useEffect(() => {
    if (!inRoom) return;
    const id = window.setInterval(() => {
      const r = room.current;
      if (!r) return;
      r.tick(performance.now());
      const s = r.state();
      // The code was somebody's already: take another, without a word.
      if (s.at === "taken") open(newCode(), true);
      else setSt(s);
    }, 250);
    return () => window.clearInterval(id);
  }, [inRoom, open]);
  // Leaving the screen leaves the room and hangs up.
  useEffect(
    () => () => {
      room.current?.close();
      room.current = null;
      wire.current?.close();
      wire.current = null;
    },
    [],
  );

  const act = (f: (r: ParkRoom) => void) => {
    const r = room.current;
    if (!r) return;
    f(r);
    setSt(r.state());
  };
  const shown = shownNames(st?.members ?? []);
  // The team last picked for three on three: what the room goes back to from the gym.
  const lastTeam = useRef(PARK_TEAMS[0]!.id);
  if (st && st.foe !== GYM_ROOM) lastTeam.current = st.foe;
  /** Whether this phone's team won the last game it played here (the gym's winner stays). */
  const lastWon = useRef(false);
  /** The maker starts a game: three on three, or the next game of the gym's run with everybody keeping his man. */
  const begin = (r: ParkRoom, onlyReady: boolean) => {
    const s = r.state();
    const seed = newSeed();
    // Football for two plays the same game on both phones, so both must build the same two men: the start names
    // the player each person brought, as the maker's phone holds it (0: none, he is the stand-in).
    if (s.foe.startsWith(`${FOOT_ROOM}-`))
      return r.start(
        seed,
        onlyReady,
        [0, 1].map((side) => cardMark(s.members.find((m) => (m.side ?? 0) === side)?.card)),
      );
    if (s.foe !== GYM_ROOM || s.versus) return r.start(seed, onlyReady);
    const ids = s.members
      .filter((m) => !onlyReady || m.id === me.id || m.ready === true)
      .map((m) => m.id);
    const last = s.last?.foe === GYM_ROOM ? s.last : null;
    return r.start(seed, onlyReady, runOut(gymNext(last, lastWon.current, ids, seed)));
  };
  // The maker asked for the next game: it starts the moment everybody who is still there has said he is in.
  const others = (st?.members ?? []).filter((m) => m.id !== me.id);
  const allIn = others.every((m) => m.ready === true && !m.away);
  const leader = st?.leader === true;
  const idle = st?.at === "in" && !st.go;
  useEffect(() => {
    if (!want || !leader || !idle || !allIn) return;
    setWant("");
    setAfter(null);
    const r = room.current;
    if (!r) return;
    begin(r, false);
    setSt(r.state());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want, leader, idle, allIn]);
  // A friend: the card goes away when the next game is there.
  const nextSeed = st?.go && st.go.seed !== played ? st.go.seed : -1;
  useEffect(() => {
    if (nextSeed >= 0) setAfter(null);
  }, [nextSeed]);
  const teamAt = PARK_TEAMS.findIndex((t) => t.id === after?.team);
  const next =
    after?.won && !after.versus && teamAt >= 0 ? (PARK_TEAMS[teamAt + 1]?.id ?? null) : null;
  const mineNow = leader
    ? want
      ? "in"
      : "ask"
    : st?.members.find((m) => m.id === me.id)?.ready
      ? "in"
      : "ask";
  const go =
    st?.go && st.go.seed !== played && (st.go.ids.includes(me.id) || st.go.away?.includes(me.id))
      ? st.go
      : null;
  const mySide: 0 | 1 = st?.members.find((m) => m.id === me.id)?.side ?? 0;
  // Everybody's own player, checked once each time the room changes (never on every draw).
  const members = st?.members;
  const men = useMemo(() => {
    const all = new Map<string, PPlayer>();
    (members ?? []).forEach((m, k) => {
      const man = m.card === undefined ? null : manIn(m.card, "you", shown[k] ?? m.name);
      if (man) all.set(m.id, man);
    });
    return all;
    // (`shown` is worked out from the same members.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [members]);
  const spots =
    st && st.foe === GYM_ROOM && !st.versus
      ? gymSpots(
          st.last?.foe === GYM_ROOM ? st.last : null,
          st.members.map((m) => m.id),
        )
      : [];
  const team = (side: 0 | 1) => {
    const on = (st?.members ?? []).flatMap((m, k) => ((m.side ?? 0) === side ? [{ m, k }] : []));
    return Array.from({ length: ROOM.seats }, (_, j): RoomSeat => {
      const x = on[j];
      return x
        ? {
            name: shown[x.k] ?? x.m.name,
            kind: "person",
            you: x.m.id === me.id,
            host: x.k === 0,
            ready: x.m.ready === true,
            ...(x.m.away ? { away: true } : {}),
            ...(x.m.outfit ? { outfit: x.m.outfit } : {}),
            ...(men.get(x.m.id) ? { man: men.get(x.m.id)! } : {}),
            ...(spots[x.k] ? { spot: spots[x.k]! } : {}),
          }
        : { name: "Computer", kind: "computer", you: false, host: false, ready: true };
    });
  };
  // The game's seats: the maker's team first, then (people on both teams) the other.
  const seatIds = go
    ? [...go.ids, ...(go.away ? [...Array(ROOM.seats - go.ids.length).fill(""), ...go.away] : [])]
    : [];
  const member = (id: string) => st?.members.findIndex((m) => m.id === id) ?? -1;
  // Names as last heard: the list can lose somebody in the middle of a game (his phone put away, or this one), and a game's
  // screen must go on calling him by his name.
  for (const [k, m] of (st?.members ?? []).entries()) if (shown[k]) known.current.set(m.id, shown[k]!);
  // (This phone's own person is always known by name, list or no list.)
  const called = (id: string) => shown[member(id)] ?? known.current.get(id) ?? (id === me.id ? me.name : "A player");
  // How the maker's phone had it counts. A phone that lost the line over the last play finished a game of its own and
  // may read "You lost" while the maker's reads the same: the maker's word, whenever it arrives, puts the card right.
  const end = after && !after.of.made && st?.ended?.seed === after.of.seed ? st.ended : null;
  const [ours, theirs] = end && after ? [end.score[after.of.side]!, end.score[1 - after.of.side]!] : [0, 0];
  return {
    at: st ? st.at : "door",
    code: st?.code ?? "",
    seats: team(st?.versus ? mySide : 0),
    versus: st?.versus ?? false,
    others: st?.versus ? team(mySide === 0 ? 1 : 0) : [],
    side: mySide,
    host: st?.leader ?? false,
    by: st?.by ?? "",
    makerLeft: st?.makerLeft ?? "",
    // (In the gym this stays the last team picked, so the room has a team to show when he goes back.)
    team: st && st.foe !== GYM_ROOM ? st.foe : lastTeam.current,
    game:
      go && st && wire.current
        ? {
            code: st.code,
            go,
            me,
            names: seatIds.map((id) => (id ? called(id) : "Computer")),
            outfits: seatIds.map((id) => (id ? st.members[member(id)]?.outfit : undefined)),
            cards: seatIds.map((id) => (id ? st.members[member(id)]?.card : undefined)),
            seat: seatIds.indexOf(me.id),
            wire: wire.current,
          }
        : null,
    playedOne: played >= 0,
    without:
      st?.at === "in" && !!st.go && !st.go.ids.includes(me.id) && !st.go.away?.includes(me.id),
    after: after
      ? {
          won: end ? ours > theirs : after.won,
          score: end ? ([ours, theirs] as [number, number]) : after.score,
          team: after.team,
          ...(after.versus ? { versus: true } : {}),
          ...(after.gym ? { gym: after.gym } : {}),
          ...(after.people
            ? {
                people: after.people.map((p) => ({
                  name: p.name,
                  you: p.id === me.id,
                  mine: p.mine,
                  inNext: st?.members.find((m) => m.id === p.id)?.ready === true,
                  s: {
                    pts: p.s[0]!,
                    reb: p.s[1]!,
                    ast: p.s[2]!,
                    stl: p.s[3]!,
                    blk: p.s[4]!,
                    tpm: p.s[5]!,
                  },
                })),
              }
            : {}),
          next,
          mine: mineNow,
          waitingFor:
            leader && want
              ? (st?.members ?? []).flatMap((m, k) =>
                  m.id !== me.id && m.ready !== true ? [shown[k] ?? m.name] : [],
                )
              : [],
        }
      : null,
    again: () => {
      if (!leader) act((r) => r.ready(true));
      else if (!want) setWant("again");
      else {
        // The maker taps a second time: start with whoever has said he is in; the computer takes the other places.
        setWant("");
        setAfter(null);
        act((r) => begin(r, true));
      }
    },
    nextTeam: () => {
      if (!leader || !next) return;
      act((r) => r.pick(next));
      setWant("again");
    },
    closeAfter: () => {
      setAfter(null);
      setWant("");
    },
    make: () => open(newCode(), true),
    makeAs: (code) => open(code, true),
    join: (code) => open(code, false),
    pick: (team) => act((r) => r.pick(team)),
    setVersus: (on) =>
      act((r) => {
        // (People on both teams is three on three: out of the gym first.)
        if (on && r.state().foe === GYM_ROOM) r.pick(lastTeam.current);
        r.setVersus(on);
      }),
    swap: () => act((r) => r.swap()),
    ready: (on) => act((r) => r.ready(on)),
    share: async () => {
      const code = st?.code ?? "";
      if (!code) return "no";
      // The link first (one tap for whoever gets it), the bare code after it.
      const foe = st?.foe ?? "";
      const text = inviteText(code, foe === `${FOOT_ROOM}-${CAGE_TWO}` ? "one" : foe === `${FOOT_ROOM}-${TWO_ROOM}` ? "two" : foe.startsWith(`${FOOT_ROOM}-`) ? "foot" : "hoops");
      try {
        if (typeof navigator.share === "function") {
          await navigator.share({ text });
          return "shared";
        }
      } catch (e) {
        // He closed the share sheet: nothing to say.
        if ((e as { name?: string } | null)?.name === "AbortError") return "no";
      }
      try {
        await navigator.clipboard.writeText(code);
        return "copied";
      } catch {
        return "no";
      }
    },
    start: () => act((r) => begin(r, false)),
    mode: st?.foe === GYM_ROOM ? "gym" : "three",
    setMode: (mode) =>
      act((r) => {
        const s = r.state();
        // (One five for people in the gym: not while people are on both teams.)
        if (mode === "gym" ? s.versus : s.foe !== GYM_ROOM) return;
        r.pick(mode === "gym" ? GYM_ROOM : lastTeam.current);
      }),
    ended: st?.ended ?? null,
    done: (result, of) => {
      const g = of ?? st?.go;
      if (g) setPlayed(g.seed);
      if (result) lastWon.current = result.won;
      setWant("");
      const ids = g
        ? [...g.ids, ...(g.away ? [...Array(ROOM.seats - g.ids.length).fill(""), ...g.away] : [])]
        : [];
      const myTeam = g?.away?.includes(me.id) ? 1 : 0;
      setAfter(
        result && g
          ? {
              of: { seed: g.seed, made: leader, side: myTeam },
              won: result.won,
              score: result.score,
              team: g.foe,
              versus: !!g.away,
              gym:
                g.foe === GYM_ROOM
                  ? {
                      stays: result.won,
                      row: gymAfter(
                        (runIn(g.run, g.ids.length) ?? gymNext(null, false, g.ids, g.seed)).run,
                        result.won,
                      ).wins,
                    }
                  : null,
              people: result.stats
                ? ids.flatMap((id, k) => {
                    const s = result.stats![k];
                    return id && s && s.length === 6
                      ? [
                          {
                            id,
                            name: called(id),
                            mine: (k >= ROOM.seats ? 1 : 0) === myTeam,
                            s,
                          },
                        ]
                      : [];
                  })
                : null,
            }
          : null,
      );
      // (The maker's phone says how it ended, for a friend who wasn't there to see it. His team is the first.)
      const end = leader && result && g ? { seed: g.seed, score: result.score, stats: result.stats } : undefined;
      act((r) => r.again(result?.makerGone === true, end));
    },
    leave,
  };
}
