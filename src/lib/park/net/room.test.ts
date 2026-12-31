import { describe, expect, it } from "vitest";
import { GYM_ROOM, gymFromRoom, gymNext, runOut } from "./gym";
import { makeRng } from "@/lib/games/rng";
import { PretendLine } from "./line";
import { cardMark, cleanCode, newCode, ParkRoom, ROOM, roomChannel, shownNames } from "./room";

/** A few phones on a pretend line, each with a room. */
function table(ms = 75, lost = 0.1, seed = 4) {
  const line = new PretendLine(makeRng(seed), { ms, lost });
  const rooms: (ParkRoom | null)[] = [];
  /** Phones put away: they run nothing, hear nothing and say nothing. */
  const asleep = new Set<number>();
  let now = 0;
  return {
    line,
    rooms,
    sleep: (k: number) => void asleep.add(k),
    wake: (k: number) => void asleep.delete(k),
    open(k: number, name: string, make: boolean, code = "HOOPS") {
      const wire = line.wire(k);
      const r = new ParkRoom({
        wire: {
          ...wire,
          send: (c, m) => void (asleep.has(k) || wire.send(c, m)),
          join: (c, on) => wire.join(c, (m) => void (asleep.has(k) || on(m))),
          leave: (c) => wire.leave(c),
        },
        code,
        me: { id: `id${k}`, name },
        make,
        foe: "sunday",
      });
      rooms[k] = r;
      return r;
    },
    close(k: number) {
      rooms[k]?.close();
      rooms[k] = null;
      line.gone(k);
    },
    run(seconds: number) {
      const end = now + seconds * 1000;
      for (; now < end; now += 100) {
        line.advance(now);
        for (const [k, r] of rooms.entries()) if (!asleep.has(k)) r?.tick(now);
      }
    },
  };
}
const names = (r: ParkRoom) => r.state().members.map((m) => m.name);

describe("the room before a game", () => {
  it("a code is five letters nobody can misread, and what is typed is tidied into one", () => {
    const rng = makeRng(1);
    for (let k = 0; k < 200; k++) expect(newCode(rng.next)).toMatch(/^[A-HJ-NP-Z]{5}$/);
    expect(cleanCode(" hoops ")).toBe("HPS");
    expect(cleanCode("ab-cd e")).toBe("ABCDE");
    expect(cleanCode("abcdefgh")).toBe("ABCDE");
    expect(roomChannel("ABCDE")).toBe("park-room-ABCDE");
  });

  it("one makes it, two join with the code, everybody sees the same three in the same seats", () => {
    const t = table();
    const a = t.open(0, "Cory", true);
    t.run(2);
    expect(a.state().at).toBe("in");
    const b = t.open(1, "Sam", false);
    t.run(3);
    const c = t.open(2, "Jo", false);
    t.run(4);
    for (const r of [a, b, c]) {
      expect(r.state().at).toBe("in");
      expect(names(r)).toEqual(["Cory", "Sam", "Jo"]);
      expect(r.state().by).toBe("Cory");
    }
    expect([a, b, c].map((r) => r.state().leader)).toEqual([true, false, false]);
  });

  it("the leader picks the team and starts: every phone gets the same game, and only the leader can", () => {
    const t = table();
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(3);
    b.pick("other");
    expect(b.start(5)).toBeNull();
    a.pick("cage");
    t.run(3);
    expect(b.state().foe).toBe("cage");
    const go = a.start(77);
    expect(go).toEqual({ seed: 77, ids: ["id0", "id1"], foe: "cage", pass: 1 });
    t.run(4);
    expect(b.state().go).toEqual(go);
  });

  it("a fourth is told the room is full, a late one that they are already playing, a wrong code that there is no such game", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    t.open(1, "B", false);
    t.open(2, "C", false);
    t.run(3);
    const d = t.open(3, "D", false);
    const w = t.open(4, "W", false, "WRONG");
    t.run(5);
    expect(d.state().at).toBe("full");
    expect(w.state().at).toBe("none");
    expect(names(a)).toEqual(["A", "B", "C"]);
    t.close(2);
    t.run(2);
    a.start(9);
    t.run(1);
    const e = t.open(5, "E", false);
    t.run(4);
    expect(e.state().at).toBe("started");
  });

  it("somebody who leaves is off the list at once; one whose phone says nothing is shown away, and keeps his place", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    t.open(1, "B", false);
    const c = t.open(2, "C", false);
    t.run(3);
    expect(names(a)).toEqual(["A", "B", "C"]);
    t.close(1);
    t.run(1);
    expect(names(a)).toEqual(["A", "C"]);
    expect(names(c)).toEqual(["A", "C"]);
    // (The phone is simply gone: no goodbye.)
    t.line.gone(2);
    t.rooms[2] = null;
    t.run(5);
    expect(names(a)).toEqual(["A", "C"]);
    expect(a.state().members[1]!.away).toBe(true);
    t.run(ROOM.awayFor / 1000);
    expect(names(a)).toEqual(["A"]);
  });

  it("nobody is dropped by a bad line: thirty seconds at one message in five lost", () => {
    const t = table(150, 0.2, 9);
    const a = t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    const c = t.open(2, "C", false);
    t.run(30);
    for (const r of [a, b, c]) {
      expect(r.state().at).toBe("in");
      expect(names(r)).toEqual(["A", "B", "C"]);
    }
  });

  it("the leader leaving ends the room for the others, with a word", () => {
    const t = table(75, 0);
    t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    t.run(3);
    t.close(0);
    t.run(1);
    expect(b.state().at).toBe("gone");
    // And a leader whose phone simply dies: away first, and the same after five minutes.
    const t2 = table(75, 0);
    t2.open(0, "A", true);
    t2.run(2);
    const b2 = t2.open(1, "B", false);
    t2.run(3);
    t2.line.gone(0);
    t2.rooms[0] = null;
    t2.run(ROOM.awayFor / 1000 + 2);
    expect(b2.state().at).toBe("gone");
  });

  /** Two phones in one room before the game. */
  const two = (lost = 0.1) => {
    const t = table(75, lost);
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    b.ready(true);
    t.run(4);
    expect(names(b)).toEqual(["Cory", "Sam"]);
    return { t, a, b };
  };

  it.each([20, 240])("the maker puts the phone away for %i seconds to text the code: the room stays, and he is simply back", (s) => {
    const { t, a, b } = two();
    t.sleep(0);
    t.run(s);
    expect(b.state().at).toBe("in");
    expect(b.state().members[0]!.away).toBe(true);
    t.wake(0);
    t.run(4);
    expect(a.state().at).toBe("in");
    expect(names(a)).toEqual(["Cory", "Sam"]);
    expect(b.state().members.some((m) => m.away)).toBe(false);
    expect(a.state().members.some((m) => m.away)).toBe(false);
    expect(a.start(9)?.ids).toEqual(["id0", "id1"]);
  });

  it.each([20, 240])("a friend puts the phone away for %i seconds: shown away, not in a game started then, and back", (s) => {
    const { t, a, b } = two();
    t.sleep(1);
    t.run(s);
    expect(names(a)).toEqual(["Cory", "Sam"]);
    expect(a.state().members[1]!.away).toBe(true);
    t.wake(1);
    t.run(4);
    expect(a.state().members[1]!.away).toBeUndefined();
    expect(b.state().at).toBe("in");
    t.sleep(1);
    t.run(10);
    expect(a.start(9)?.ids).toEqual(["id0"]);
  });

  it("six minutes away is too long: the others' room is closed, and the maker's list is without a friend", () => {
    const { t, b } = two();
    t.sleep(0);
    t.run(360);
    expect(b.state().at).toBe("gone");
    const two2 = two();
    two2.t.sleep(1);
    two2.t.run(360);
    expect(names(two2.a)).toEqual(["Cory"]);
  });

  it("a friend who types the code while the maker is in another app is let in when the maker is back", () => {
    const t = table();
    t.open(0, "Cory", true);
    t.run(2);
    t.sleep(0);
    const b = t.open(1, "Sam", false);
    t.run(30);
    expect(b.state().at).toBe("none");
    t.wake(0);
    t.run(3);
    expect(b.state().at).toBe("in");
    expect(names(b)).toEqual(["Cory", "Sam"]);
  });

  it("football: the friend's app was closed and opened again: the new one gets the seat of the one away", () => {
    const t = table(75, 0);
    const a = t.open(0, "Cory", true);
    a.pick("lot-night");
    t.run(2);
    t.open(1, "Sam", false);
    t.run(3);
    t.line.gone(1);
    t.rooms[1] = null;
    t.run(10);
    const again = t.open(2, "Sam", false);
    t.run(3);
    expect(again.state().at).toBe("in");
    expect(a.state().members.map((m) => m.id)).toEqual(["id0", "id2"]);
  });

  it("a code that is already somebody's room is not taken twice", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(3);
    const z = t.open(1, "Z", true);
    t.run(3);
    expect(z.state().at).toBe("taken");
    expect(a.state().at).toBe("in");
    expect(names(a)).toEqual(["A"]);
  });

  it("while a game is played the room is silent and nobody is dropped; afterwards the leader starts another", () => {
    const t = table(75, 0.1);
    const a = t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    t.run(3);
    a.start(1);
    t.run(ROOM.startFor + 2);
    expect(b.state().go?.seed).toBe(1);
    const sent = t.line.sent;
    t.run(60);
    expect(t.line.sent).toBe(sent);
    expect(b.state().at).toBe("in");
    // The game is over: both are back.
    b.again();
    a.again();
    t.run(3);
    expect(names(a)).toEqual(["A", "B"]);
    expect(a.state().go).toBeNull();
    expect(b.state().go).toBeNull();
    a.start(2);
    t.run(3);
    expect(b.state().go?.seed).toBe(2);
  });

  it("everybody sees who is ready and what everybody wears", () => {
    const t = table(75, 0.1);
    const a = t.open(0, "A", true);
    t.run(2);
    const line = t.line;
    const b = new ParkRoom({
      wire: line.wire(1),
      code: "HOOPS",
      me: { id: "id1", name: "B", outfit: '{"top":"hoodie"}' },
      make: false,
      foe: "sunday",
    });
    t.rooms[1] = b;
    t.run(3);
    expect(a.state().members[1]).toEqual({
      id: "id1",
      name: "B",
      ready: false,
      outfit: '{"top":"hoodie"}',
    });
    b.ready(true);
    a.ready(true);
    t.run(3);
    expect(a.state().members.map((m) => m.ready)).toEqual([true, true]);
    expect(b.state().members.map((m) => m.ready)).toEqual([true, true]);
    b.ready(false);
    t.run(3);
    expect(a.state().members.map((m) => m.ready)).toEqual([true, false]);
  });

  it("junk on the line changes nothing", () => {
    const t = table(0, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    t.run(3);
    const bad = t.line.wire(7);
    bad.join(roomChannel("HOOPS"), () => undefined);
    t.run(1);
    for (const m of [
      null,
      5,
      "x",
      {},
      { y: "R" },
      {
        y: "R",
        id: "evil",
        n: "E",
        v: 99,
        m: [{ id: "evil", name: "E" }],
        f: "x",
        go: { seed: 1, ids: ["evil"], foe: "x" },
      },
      { y: "R", id: "id0", v: 1e9, m: "no", f: "x" },
      { y: "H", id: 4 },
      { y: "B", id: "id0x" },
    ])
      bad.send(roomChannel("HOOPS"), m);
    t.run(3);
    expect(names(a)).toEqual(["A", "B"]);
    expect(names(b)).toEqual(["A", "B"]);
    expect(b.state().at).toBe("in");
    expect(b.state().go).toBeNull();
    expect(b.state().by).toBe("A");
  });

  it("two phones signed in to the same account: both get in, each its own seat, and the second is told apart by a number", () => {
    const t = table(40, 0);
    const a = t.open(0, "Cory", true);
    const b = t.open(1, "Cory", false);
    t.run(6);
    expect(a.state().at).toBe("in");
    expect(b.state().at).toBe("in");
    expect(a.state().members.map((m) => m.id)).toEqual(["id0", "id1"]);
    expect(b.state().members.map((m) => m.id)).toEqual(["id0", "id1"]);
    expect(shownNames(a.state().members)).toEqual(["Cory", "Cory 2"]);
    a.start(5);
    t.run(2);
    expect(b.state().go?.ids).toEqual(["id0", "id1"]);
  });

  it("the start is said at once: a leader whose page stands still while the game loads doesn't lose the others", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    t.run(3);
    a.start(9);
    // The leader's page is busy loading the game for twelve seconds: its room isn't looked at once.
    t.rooms[0] = null;
    t.run(12);
    expect(b.state().go?.seed).toBe(9);
    expect(b.state().at).toBe("in");
    t.rooms[0] = a;
    t.run(3);
    expect(b.state().at).toBe("in");
  });

  it("a room page going away never ends a game that has started, for anybody", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    const b = t.open(1, "B", false);
    const c = t.open(2, "C", false);
    t.run(3);
    a.start(4);
    t.run(1);
    expect([b.state().go?.seed, c.state().go?.seed]).toEqual([4, 4]);
    // One friend's room goes away in the middle of the game, then the maker's own (it says goodbye as it goes).
    t.close(2);
    t.run(5);
    t.close(0);
    t.run(120);
    // The one who is left still has his game: the same start, still "in", nothing for a screen to close on.
    expect(b.state().at).toBe("in");
    expect(b.state().go).toEqual({ seed: 4, ids: ["id0", "id1", "id2"], foe: "sunday", pass: 1 });
    // Back in the room after the game, with the maker gone: the room is his now, under the same code.
    b.again();
    t.run(ROOM.awayFor / 1000 + 2);
    expect(b.state().at).toBe("in");
    expect(b.state().leader).toBe(true);
    expect(names(b)).toEqual(["B"]);
  });

  it("people on both teams: the maker switches it on, the second phone lands on the other team, up to three a side", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    a.setVersus(true);
    const b = t.open(1, "B", false);
    t.run(3);
    const sides = (r: ParkRoom) => r.state().members.map((m) => `${m.name}${m.side ?? 0}`);
    expect(b.state().versus).toBe(true);
    expect(sides(a)).toEqual(["A0", "B1"]);
    expect(sides(b)).toEqual(["A0", "B1"]);
    // Four more join: they fill the two teams in turn, and a seventh is told it is full.
    const more = [2, 3, 4, 5].map((k) => {
      const r = t.open(k, `P${k}`, false);
      t.run(2);
      return r;
    });
    expect(sides(a)).toEqual(["A0", "B1", "P20", "P31", "P40", "P51"]);
    const late = t.open(6, "Late", false);
    t.run(4);
    expect(late.state().at).toBe("full");
    // One asks for the other team: no, it is full. One leaves, then yes.
    more[0]!.swap();
    t.run(3);
    expect(sides(a)[2]).toBe("P20");
    // (And the "no" stays a no: he isn't moved later, when he has stopped asking.)
    t.close(5);
    t.run(8);
    expect(sides(a)).toEqual(["A0", "B1", "P20", "P31", "P40"]);
    more[0]!.swap();
    t.run(3);
    expect(sides(a)).toEqual(["A0", "B1", "P21", "P31", "P40"]);
    expect(sides(more[2]!)).toEqual(sides(a));
    // Too many for one squad: it can't be switched back to squad against the computer.
    a.setVersus(false);
    expect(a.state().versus).toBe(true);
    // The start names who plays for which team, the same on every phone.
    a.start(7);
    t.run(2);
    const go = { seed: 7, ids: ["id0", "id4"], foe: "sunday", away: ["id1", "id2", "id3"], pass: 1 };
    expect(a.state().go).toEqual(go);
    expect(b.state().go).toEqual(go);
    expect(more[2]!.state().go).toEqual(go);
  });

  it("football: the room holds two, one a side, a third is told it is full, and it can't be made a squad again", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    a.pick("lot-night");
    const b = t.open(1, "B", false);
    t.run(3);
    const sides = (r: ParkRoom) => r.state().members.map((m) => `${m.name}${m.side ?? 0}`);
    expect(a.state().versus).toBe(true);
    expect(sides(a)).toEqual(["A0", "B1"]);
    expect(sides(b)).toEqual(["A0", "B1"]);
    const late = t.open(2, "Late", false);
    t.run(4);
    expect(late.state().at).toBe("full");
    // The friend can't change sides, the maker can't make it one squad.
    b.swap();
    a.setVersus(false);
    t.run(3);
    expect(sides(a)).toEqual(["A0", "B1"]);
    expect(a.state().versus).toBe(true);
    a.start(9);
    t.run(2);
    const go = { seed: 9, ids: ["id0"], foe: "lot-night", away: ["id1"], pass: 1 };
    expect(a.state().go).toEqual(go);
    expect(b.state().go).toEqual(go);
  });
  it("football: the start names the player each person brought, and both phones hold the very same ones", () => {
    const line = new PretendLine(makeRng(4), { ms: 75, lost: 0.1 });
    const cards = [
      { j: "7", a: { spd: 90 } },
      { j: "88", a: { spd: 81 } },
    ];
    const rooms = [0, 1].map(
      (k) =>
        new ParkRoom({
          wire: line.wire(k),
          code: "HOOPS",
          me: { id: `id${k}`, name: `P${k}`, card: cards[k] },
          make: k === 0,
          foe: "lot-night",
        }),
    );
    let now = 0;
    const run = (seconds: number) => {
      for (const end = now + seconds * 1000; now < end; now += 100) {
        line.advance(now);
        for (const r of rooms) r.tick(now);
      }
    };
    run(6);
    const marks = (r: ParkRoom) =>
      [0, 1].map((side) => cardMark(r.state().members.find((m) => (m.side ?? 0) === side)?.card));
    expect(marks(rooms[0]!)).toEqual([cardMark(cards[0]), cardMark(cards[1])]);
    expect(marks(rooms[1]!)).toEqual(marks(rooms[0]!));
    expect(marks(rooms[0]!).every((m) => m > 0)).toBe(true);
    expect(cardMark(undefined)).toBe(0);
    expect(cardMark({ j: "8" })).not.toBe(cardMark({ j: "7" }));
    rooms[0]!.start(3, false, marks(rooms[0]!));
    run(2);
    expect(rooms[1]!.state().go?.run).toEqual(marks(rooms[0]!));
  });
  it("football asked for when a friend is already in the room: he goes to the other team", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    const b = t.open(1, "B", false);
    t.run(3);
    a.pick("lot-night");
    t.run(3);
    expect(b.state().members.map((m) => `${m.name}${m.side ?? 0}`)).toEqual(["A0", "B1"]);
  });

  it("people on both teams switched off again: everybody is back on one squad, and the start has no other team", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.run(2);
    a.setVersus(true);
    const b = t.open(1, "B", false);
    t.run(3);
    a.setVersus(false);
    t.run(2);
    expect(b.state().versus).toBe(false);
    expect(b.state().members.map((m) => m.side ?? 0)).toEqual([0, 0]);
    a.start(8);
    t.run(2);
    expect(b.state().go).toEqual({ seed: 8, ids: ["id0", "id1"], foe: "sunday", pass: 1 });
  });

  it("a code typed after the game has begun says so, even long after the start", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    t.open(1, "B", false);
    t.run(3);
    a.start(9);
    t.run(30);
    const late = t.open(2, "Late", false);
    t.run(4);
    expect(late.state().at).toBe("started");
  });
});

describe("the room after a game", () => {
  const three = (lost = 0.1) => {
    const t = table(75, lost);
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(2);
    const c = t.open(2, "Jo", false);
    t.run(4);
    b.ready(true);
    c.ready(true);
    t.run(3);
    a.start(5);
    t.run(20);
    expect([b, c].map((r) => r.state().go?.seed)).toEqual([5, 5]);
    return { t, a, b, c };
  };

  it("everybody comes back to the same room and code, is asked again whether he is in, and the maker starts the next one", () => {
    const { t, a, b, c } = three();
    for (const r of [a, b, c]) r.again();
    t.run(4);
    for (const r of [a, b, c]) {
      expect(r.state().at).toBe("in");
      expect(r.state().go).toBeNull();
      expect(names(r)).toEqual(["Cory", "Sam", "Jo"]);
      expect(r.state().members.map((m) => m.ready === true)).toEqual([false, false, false]);
    }
    b.ready(true);
    c.ready(true);
    t.run(3);
    expect(a.state().members.map((m) => m.ready === true)).toEqual([false, true, true]);
    a.start(6);
    t.run(3);
    expect([b, c].map((r) => r.state().go?.seed)).toEqual([6, 6]);
  });

  it("the maker doesn't wait for ever: he can start with those who said they are in, and the other stays in the room", () => {
    const { t, a, b, c } = three();
    for (const r of [a, b, c]) r.again();
    t.run(3);
    b.ready(true);
    t.run(3);
    a.start(8, true);
    t.run(3);
    const go = { seed: 8, ids: ["id0", "id1"], foe: "sunday", pass: 1 };
    expect(b.state().go).toEqual(go);
    expect(c.state().go).toEqual(go);
    expect(c.state().at).toBe("in");
    // After that game he is still one of the three.
    a.again();
    b.again();
    t.run(4);
    expect(names(a)).toEqual(["Cory", "Sam", "Jo"]);
    expect(c.state().go).toBeNull();
  });

  it("somebody who left frees his place, and a new friend can take it with the same code", () => {
    const { t, a, b } = three();
    t.close(2);
    a.again();
    b.again();
    t.run(7);
    expect(names(a)).toEqual(["Cory", "Sam"]);
    expect(names(b)).toEqual(["Cory", "Sam"]);
    const d = t.open(3, "Max", false);
    t.run(4);
    expect(d.state().at).toBe("in");
    expect(names(b)).toEqual(["Cory", "Sam", "Max"]);
  });

  it("the maker left during the game: the next on the list is the maker now, same code, and starts the next game", () => {
    const { t, b, c } = three();
    t.close(0);
    t.run(10);
    // The game told both that the maker's phone was gone.
    b.again(true);
    c.again(true);
    t.run(6);
    expect(b.state().leader).toBe(true);
    expect(c.state().leader).toBe(false);
    for (const r of [b, c]) {
      expect(r.state().at).toBe("in");
      expect(r.state().by).toBe("Sam");
      expect(r.state().go).toBeNull();
      expect(names(r)).toEqual(["Sam", "Jo"]);
    }
    c.ready(true);
    t.run(3);
    b.start(7);
    t.run(3);
    expect(c.state().go).toEqual({ seed: 7, ids: ["id1", "id2"], foe: "sunday", pass: 1 });
    // And a new friend finds the room under the old code.
    b.again();
    c.again();
    t.run(3);
    const d = t.open(3, "Max", false);
    t.run(4);
    expect(names(c)).toEqual(["Sam", "Jo", "Max"]);
  });

  it("the others are told the maker left, by name, also once one of them is the maker; silence alone says nothing", () => {
    const { t, a, b, c } = three();
    for (const r of [a, b, c]) r.again();
    t.run(4);
    expect(b.state().makerLeft).toBeUndefined();
    t.close(0);
    t.run(5);
    expect(b.state().makerLeft).toBe("Cory");
    expect(c.state().makerLeft).toBe("Cory");
  });

  it("the maker leaves from the card after the game: the room goes on with the next person as the maker", () => {
    const { t, a, b, c } = three();
    for (const r of [a, b, c]) r.again();
    t.run(4);
    t.close(0);
    t.run(5);
    expect(b.state().leader).toBe(true);
    for (const r of [b, c]) {
      expect(r.state().at).toBe("in");
      expect(names(r)).toEqual(["Sam", "Jo"]);
    }
  });

  it("the friend's line gone while the game ended: when it is back he has the maker's end, whoever runs the room by then", () => {
    for (const seed of [1, 2, 3, 4, 5, 6])
      for (const who of [0, 1]) {
        const t = table(75, 0.05, seed);
        const a = t.open(0, "Cory", true);
        t.run(2);
        const b = t.open(1, "Sam", false);
        t.run(3);
        a.start(5);
        t.run(ROOM.startFor + 2);
        t.line.cut(who, true);
        a.again(false, { seed: 5, score: [6, 0], stats: null });
        b.again();
        t.run(20);
        t.line.cut(who, false);
        t.run(8);
        expect(b.state().ended, `seed ${seed}, line ${who}`).toMatchObject({ seed: 5, score: [6, 0] });
      }
  });

  it("nobody told them the maker was gone: they find out by the silence, a little later, and only one becomes the maker", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const t = table(75, 0.1, seed);
      const a = t.open(0, "Cory", true);
      t.run(2);
      const b = t.open(1, "Sam", false);
      t.run(2);
      const c = t.open(2, "Jo", false);
      t.run(4);
      a.start(5);
      t.run(15);
      t.close(0);
      b.again();
      c.again();
      t.run(14);
      const leaders = [b, c].filter((r) => r.state().leader);
      expect(leaders.length).toBe(1);
      for (const r of [b, c]) {
        expect(r.state().at).toBe("in");
        expect(r.state().by).toBe(leaders[0]!.state().by);
        expect(names(r).sort()).toEqual(["Jo", "Sam"]);
      }
    }
  });

  it("the maker's phone was only cut off for a while: it comes back as one of the others, not as a second maker", () => {
    const { t, a, b, c } = three(0);
    t.line.cut(0, true);
    b.again(true);
    c.again(true);
    a.again();
    t.run(8);
    expect(b.state().leader).toBe(true);
    t.line.cut(0, false);
    t.run(6);
    expect(a.state().leader).toBe(false);
    expect([a, b, c].filter((r) => r.state().leader).length).toBe(1);
    for (const r of [a, b, c]) expect(names(r)).toEqual(["Sam", "Jo", "Cory"]);
  });

  it("before any game the maker leaving still closes the room: nobody takes over a game that was never played", () => {
    const t = table(75, 0);
    t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(3);
    t.close(0);
    t.run(3);
    expect(b.state().at).toBe("gone");
  });
});

describe("a service that is slow to join the phone to the channel", () => {
  // The real wire: nothing is sent or heard until the service says the channel is joined.
  const slow = (t: ReturnType<typeof table>, k: number) => {
    const w = t.line.wire(k);
    const gate = { up: false };
    return {
      gate,
      wire: {
        join: (c: string, hear: (m: unknown) => void) => w.join(c, (m) => gate.up && hear(m)),
        leave: (c: string) => w.leave(c),
        send: (c: string, m: unknown) => void (gate.up && w.send(c, m)),
        up: () => gate.up,
      },
    };
  };

  it("six seconds to get on the line is not 'no game with that code': he is in the room once it is up", () => {
    const t = table(75, 0.1);
    const a = t.open(0, "Cory", true);
    t.run(3);
    const s = slow(t, 1);
    const b = new ParkRoom({
      wire: s.wire,
      code: "HOOPS",
      me: { id: "id1", name: "Sam" },
      make: false,
      foe: "sunday",
    });
    t.rooms[1] = b;
    t.run(6);
    expect(b.state().at).toBe("looking");
    s.gate.up = true;
    t.run(3);
    expect(b.state().at).toBe("in");
    expect(names(a)).toEqual(["Cory", "Sam"]);
  });

  it("never on the line: it says it can't reach the service, not that the code is wrong, and gets in if it comes up after all", () => {
    const t = table(75, 0);
    t.open(0, "Cory", true);
    t.run(3);
    const s = slow(t, 1);
    const b = new ParkRoom({
      wire: s.wire,
      code: "HOOPS",
      me: { id: "id1", name: "Sam" },
      make: false,
      foe: "sunday",
    });
    t.rooms[1] = b;
    t.run(11);
    expect(b.state().at).toBe("looking");
    t.run(2);
    expect(b.state().at).toBe("offline");
    s.gate.up = true;
    t.run(3);
    expect(b.state().at).toBe("in");
  });

  it("the maker's own phone not on the line: no code that can't work is shown; it says so", () => {
    const t = table(75, 0);
    const s = slow(t, 0);
    const a = new ParkRoom({
      wire: s.wire,
      code: "HOOPS",
      me: { id: "id0", name: "Cory" },
      make: true,
      foe: "sunday",
    });
    t.rooms[0] = a;
    t.run(5);
    expect(a.state().at).toBe("looking");
    t.run(8);
    expect(a.state().at).toBe("offline");
    s.gate.up = true;
    t.run(3);
    expect(a.state().at).toBe("in");
  });
});

describe("everybody's own player in the room", () => {
  const card = (k: number) => ({ j: String(k), ht: 70 + k, a: { iq: 80 } });
  const cards = (r: ParkRoom) =>
    r.state().members.map((m) => (m.card as { j: string } | undefined)?.j ?? "-");

  it("each phone tells its player once on coming in, and every phone ends up with everybody's, lost messages or not", () => {
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const t = table(75, 0.3, seed);
      const rooms = [0, 1, 2].map((k) => {
        const r = new ParkRoom({
          wire: t.line.wire(k),
          code: "HOOPS",
          me: {
            id: `id${k}`,
            name: ["Cory", "Sam", "Jo"][k]!,
            ...(k === 2 ? {} : { card: card(k + 1) }),
          },
          make: k === 0,
          foe: "sunday",
        });
        t.rooms[k] = r;
        t.run(2);
        return r;
      });
      t.run(8);
      // Jo has no player of his own: the others know that, and nobody keeps asking.
      for (const r of rooms) {
        expect(names(r)).toEqual(["Cory", "Sam", "Jo"]);
        expect(cards(r)).toEqual(["1", "2", "-"]);
      }
    }
  });

  it("it is said once, not on every beat: a quiet room sends no more cards", () => {
    const t = table(75, 0);
    let said = 0;
    const count = (k: number) => {
      const w = t.line.wire(k);
      return {
        ...w,
        send: (c: string, m: unknown) => (
          (m as { y?: string }).y === "M" ? said++ : 0,
          w.send(c, m)
        ),
      };
    };
    for (const k of [0, 1]) {
      t.rooms[k] = new ParkRoom({
        wire: count(k),
        code: "HOOPS",
        me: { id: `id${k}`, name: "P", card: card(k + 1) },
        make: k === 0,
        foe: "sunday",
      });
      t.run(2);
    }
    t.run(30);
    expect(cards(t.rooms[1]!)).toEqual(["1", "2"]);
    // Each told once on coming in, and the maker once more to the one who came after him.
    expect(said).toBeLessThanOrEqual(3);
  });

  it("a card too big, or not a plain thing, is not carried", () => {
    const t = table(75, 0);
    const big = { j: "x".repeat(ROOM.card) };
    const a = new ParkRoom({
      wire: t.line.wire(0),
      code: "HOOPS",
      me: { id: "id0", name: "A", card: big },
      make: true,
      foe: "sunday",
    });
    t.rooms[0] = a;
    t.run(2);
    const b = new ParkRoom({
      wire: t.line.wire(1),
      code: "HOOPS",
      me: { id: "id1", name: "B", card: "a string" },
      make: false,
      foe: "sunday",
    });
    t.rooms[1] = b;
    t.run(5);
    expect(cards(a)).toEqual(["-", "-"]);
    expect(cards(b)).toEqual(["-", "-"]);
    // A card pushed straight onto the line with a mark that isn't its own is dropped too.
    t.line.wire(2).join(roomChannel("HOOPS"), () => undefined);
    t.line.wire(2).send(roomChannel("HOOPS"), { y: "M", id: "id1", c: "zzzz", k: card(9) });
    t.run(2);
    expect(cards(a)).toEqual(["-", "-"]);
  });
});

describe("how long a friend who said yes waits on the card after the maker starts", () => {
  // The start is said twice at once and on each of the next eight beats, so one lost message costs a beat, not the game.
  const waits = (lost: number) => {
    const all: number[] = [];
    for (let seed = 1; seed <= 200; seed++) {
      const t = table(75, lost, seed);
      const a = t.open(0, "Cory", true);
      t.run(2);
      const b = t.open(1, "Sam", false);
      t.run(4);
      b.ready(true);
      t.run(3);
      // (On the worst lines the maker has sometimes lost him before the start: that is another story, not this wait.)
      if (b.state().at !== "in" || a.state().members.length !== 2) continue;
      a.start(seed);
      let ms = 0;
      for (; ms < 12_000 && b.state().go?.seed !== seed; ms += 100) t.run(0.1);
      all.push(ms);
    }
    all.sort((x, y) => x - y);
    return { n: all.length, usual: all[all.length >> 1]!, worst: all[all.length - 1]! };
  };

  it("one message in ten lost: a fifth of a second as a rule, never more than about a second", () => {
    const w = waits(0.1);
    expect(w.n).toBeGreaterThan(190);
    expect(w.usual).toBeLessThanOrEqual(200);
    expect(w.worst).toBeLessThanOrEqual(1300);
  });

  it("a very bad line, one in two lost: as a rule at once, and he always gets it (the worst of 200 took 11 seconds)", () => {
    const w = waits(0.5);
    expect(w.n).toBeGreaterThan(150);
    expect(w.usual).toBeLessThanOrEqual(300);
    expect(w.worst).toBeLessThan(12_000);
  });

  it("every start lost on the way to him: the maker, already playing, says it again when he hears him still in the room", () => {
    const t = table(75, 0);
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(4);
    b.ready(true);
    t.run(2);
    // Sam hears nothing at all for twelve seconds, well past the ten times the start is said.
    t.line.cut(1, true);
    a.start(7);
    t.run(12);
    expect(b.state().go).toBeNull();
    expect(b.state().at).toBe("in");
    t.line.cut(1, false);
    t.run(2.5);
    expect(b.state().go?.seed).toBe(7);
    expect(b.state().leader).toBe(false);
  });
});

describe("friends in the Old Gym, in the room", () => {
  it("the room carries the run; winner stays, a new maker carries it on from what his own phone holds, and nobody changes man", () => {
    const t = table(75, 0.1);
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(2);
    const c = t.open(2, "Jo", false);
    t.run(4);
    a.pick(GYM_ROOM);
    b.ready(true);
    c.ready(true);
    t.run(3);
    const ids = a.state().members.map((m) => m.id);
    a.start(9, false, runOut(gymNext(a.state().last, false, ids, 9)));
    t.run(20);
    // Every phone builds the same ten men from what the room said, with three people in the five.
    const sides = [a, b, c].map((r) => gymFromRoom(r.state().go!));
    expect(new Set(sides.map((x) => JSON.stringify([x.squad, x.gym, x.seats]))).size).toBe(1);
    expect(sides[0]!.seats.length).toBe(3);
    const man = (r: ParkRoom, id: string, s = gymFromRoom(r.state().go!)) =>
      s.squad[s.seats[r.state().go!.ids.indexOf(id)]!]!.id;
    const [samWas, joWas] = [man(b, ids[1]!), man(c, ids[2]!)];
    // They won. The maker leaves from the card; the next person is the maker.
    for (const r of [a, b, c]) r.again();
    t.run(4);
    t.close(0);
    t.run(5);
    expect(b.state().leader).toBe(true);
    // His own phone still holds the game just played, though the room is open again.
    expect(b.state().go).toBeNull();
    expect(b.state().last?.seed).toBe(9);
    c.ready(true);
    t.run(3);
    const now = b.state().members.map((m) => m.id);
    const next = gymNext(b.state().last, true, now, 10);
    expect(next.run.wins).toBe(1);
    b.start(10, false, runOut(next));
    t.run(20);
    const again = [b, c].map((r) => gymFromRoom(r.state().go!));
    expect(new Set(again.map((x) => JSON.stringify([x.squad, x.gym, x.seats]))).size).toBe(1);
    // The same five stay on (two people now, the computer the rest) against another five, and Sam and Jo are who they were.
    expect(again[0]!.squad.map((p) => p.id)).toEqual(sides[0]!.squad.map((p) => p.id));
    expect(again[0]!.gym!.them.map((p) => p.id)).not.toEqual(sides[0]!.gym!.them.map((p) => p.id));
    expect([man(b, ids[1]!), man(c, ids[2]!)]).toEqual([samWas, joWas]);
  });

  it("a run that isn't a few whole numbers is not carried", () => {
    const t = table(75, 0);
    const a = t.open(0, "Cory", true);
    t.run(2);
    const b = t.open(1, "Sam", false);
    t.run(3);
    a.start(4, false, [1.5, Number.NaN]);
    expect(a.state().go?.run).toBeUndefined();
    a.again();
    t.run(3);
    a.start(5, false, [0, 3, -1, 0, 1, 3]);
    t.run(6);
    expect(b.state().go?.seed).toBe(5);
    expect(b.state().go?.run).toBeUndefined();
  });
});

describe("the passing word", () => {
  it("is in the start only when every phone playing said it, and reaches them all", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    const b = t.open(1, "B", false);
    t.run(3);
    expect(a.start(77)?.pass).toBe(1);
    t.run(1);
    expect(b.state().go?.pass).toBe(1);
  });
  it("an older app says nothing: everybody plays the old way", () => {
    const t = table(75, 0);
    const a = t.open(0, "A", true);
    // A phone that joins with an old app: the same hello, without the word.
    const wire = t.line.wire(1);
    wire.join(roomChannel("HOOPS"), () => undefined);
    // (The maker's room listens a moment before anybody is let in.)
    t.run(3);
    wire.send(roomChannel("HOOPS"), { y: "H", id: "old", n: "Old", r: 1 });
    t.run(1);
    const go = a.start(77)!;
    expect(go.ids).toEqual(["id0", "old"]);
    expect(go.pass).toBeUndefined();
  });
});
