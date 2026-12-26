/**
 * Park with friends: the room, for a screen to draw. Who sits where, who is ready, the code, the team, and the few
 * things a person can do in it. It holds no looks: friends.tsx draws it plainly, the Park menu will draw it its own way.
 *
 *   const room = useParkRoom({ makeWire, name });
 *   room.make() / room.join("ABCDE") / room.pick(team) / room.ready(true) / room.start() / room.leave()
 *   room.seats[k] = { name, kind: "person" | "computer", you, host, ready, outfit? }
 *   room.game is set while a game is on: hand it to the game screen, and call room.done() when it is over.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import {
  newCode,
  ParkRoom,
  ROOM,
  shownNames,
  type Go,
  type Member,
  type RoomState,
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
  /** What he wears, as park/clothes/wear.ts wrote it. */
  outfit?: string;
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
    /** This phone's seat in the game. */
    seat: number;
    wire: Wire;
  } | null;
  /** A game has been played in this room already. */
  playedOne: boolean;
  make(): void;
  join(code: string): void;
  pick(team: string): void;
  /** The maker: people on both teams (true), or one squad against the computer (false). */
  setVersus(on: boolean): void;
  /** People on both teams: go to the other team, if it has a spot. Not for the maker. */
  swap(): void;
  ready(on: boolean): void;
  start(): void;
  /** The game just played is over on this phone: back to the room. */
  done(): void;
  leave(): void;
}

const newSeed = () => Math.floor(Math.random() * 1e6);
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

export function useParkRoom({
  makeWire,
  name,
  outfit,
}: {
  makeWire: () => ParkWire;
  name: string;
  outfit?: string;
}): ParkRoomView {
  const me = useMemo<Member>(
    () => ({ id: newId(), name: name.trim() || "Player", ...(outfit ? { outfit } : {}) }),
    [name, outfit],
  );
  const wire = useRef<ParkWire | null>(null);
  const room = useRef<ParkRoom | null>(null);
  const [st, setSt] = useState<RoomState | null>(null);
  /** The game this phone has already played, so a finished game doesn't start again by itself. */
  const [played, setPlayed] = useState(-1);

  const open = useCallback(
    (code: string, make: boolean) => {
      room.current?.close();
      if (!wire.current) wire.current = makeWire();
      const r = new ParkRoom({ wire: wire.current, code, me, make, foe: PARK_TEAMS[0]!.id });
      room.current = r;
      setPlayed(-1);
      setSt(r.state());
    },
    [makeWire, me],
  );
  const leave = useCallback(() => {
    room.current?.close();
    room.current = null;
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
  const go =
    st?.go && st.go.seed !== played && (st.go.ids.includes(me.id) || st.go.away?.includes(me.id))
      ? st.go
      : null;
  const mySide: 0 | 1 = st?.members.find((m) => m.id === me.id)?.side ?? 0;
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
            ...(x.m.outfit ? { outfit: x.m.outfit } : {}),
          }
        : { name: "Computer", kind: "computer", you: false, host: false, ready: true };
    });
  };
  // The game's seats: the maker's team first, then (people on both teams) the other.
  const seatIds = go
    ? [...go.ids, ...(go.away ? [...Array(ROOM.seats - go.ids.length).fill(""), ...go.away] : [])]
    : [];
  const member = (id: string) => st?.members.findIndex((m) => m.id === id) ?? -1;
  return {
    at: st ? st.at : "door",
    code: st?.code ?? "",
    seats: team(st?.versus ? mySide : 0),
    versus: st?.versus ?? false,
    others: st?.versus ? team(mySide === 0 ? 1 : 0) : [],
    side: mySide,
    host: st?.leader ?? false,
    by: st?.by ?? "",
    team: st?.foe ?? PARK_TEAMS[0]!.id,
    game:
      go && st && wire.current
        ? {
            code: st.code,
            go,
            me,
            names: seatIds.map((id) => (id ? (shown[member(id)] ?? "A player") : "Computer")),
            outfits: seatIds.map((id) => (id ? st.members[member(id)]?.outfit : undefined)),
            seat: seatIds.indexOf(me.id),
            wire: wire.current,
          }
        : null,
    playedOne: played >= 0,
    make: () => open(newCode(), true),
    join: (code) => open(code, false),
    pick: (team) => act((r) => r.pick(team)),
    setVersus: (on) => act((r) => r.setVersus(on)),
    swap: () => act((r) => r.swap()),
    ready: (on) => act((r) => r.ready(on)),
    start: () => act((r) => r.start(newSeed())),
    done: () => {
      if (st?.go) setPlayed(st.go.seed);
      act((r) => r.again());
    },
    leave,
  };
}
