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
  /** Always three. */
  seats: RoomSeat[];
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
    names: string[];
    outfits: (string | undefined)[];
    wire: Wire;
  } | null;
  /** A game has been played in this room already. */
  playedOne: boolean;
  make(): void;
  join(code: string): void;
  pick(team: string): void;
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
  const go = st?.go && st.go.seed !== played && st.go.ids.includes(me.id) ? st.go : null;
  return {
    at: st ? st.at : "door",
    code: st?.code ?? "",
    seats: Array.from({ length: ROOM.seats }, (_, k): RoomSeat => {
      const m = st?.members[k];
      return m
        ? {
            name: shown[k] ?? m.name,
            kind: "person",
            you: m.id === me.id,
            host: k === 0,
            ready: m.ready === true,
            ...(m.outfit ? { outfit: m.outfit } : {}),
          }
        : { name: "Computer", kind: "computer", you: false, host: false, ready: true };
    }),
    host: st?.leader ?? false,
    by: st?.by ?? "",
    team: st?.foe ?? PARK_TEAMS[0]!.id,
    game:
      go && st && wire.current
        ? {
            code: st.code,
            go,
            me,
            names: go.ids.map(
              (id) => shown[st.members.findIndex((m) => m.id === id)] ?? "A player",
            ),
            outfits: go.ids.map((id) => st.members.find((m) => m.id === id)?.outfit),
            wire: wire.current,
          }
        : null,
    playedOne: played >= 0,
    make: () => open(newCode(), true),
    join: (code) => open(code, false),
    pick: (team) => act((r) => r.pick(team)),
    ready: (on) => act((r) => r.ready(on)),
    start: () => act((r) => r.start(newSeed())),
    done: () => {
      if (st?.go) setPlayed(st.go.seed);
      act((r) => r.again());
    },
    leave,
  };
}
