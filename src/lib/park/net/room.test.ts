import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { PretendLine } from "./line";
import { cleanCode, newCode, ParkRoom, ROOM, roomChannel, shownNames } from "./room";

/** A few phones on a pretend line, each with a room. */
function table(ms = 75, lost = 0.1, seed = 4) {
  const line = new PretendLine(makeRng(seed), { ms, lost });
  const rooms: (ParkRoom | null)[] = [];
  let now = 0;
  return {
    line,
    rooms,
    open(k: number, name: string, make: boolean, code = "HOOPS") {
      const r = new ParkRoom({
        wire: line.wire(k),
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
        for (const r of rooms) r?.tick(now);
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
    expect(go).toEqual({ seed: 77, ids: ["id0", "id1"], foe: "cage" });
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

  it("somebody who leaves is off the list at once, somebody whose phone dies within five seconds", () => {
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
    // And a leader whose phone simply dies: the same, after six seconds.
    const t2 = table(75, 0);
    t2.open(0, "A", true);
    t2.run(2);
    const b2 = t2.open(1, "B", false);
    t2.run(3);
    t2.line.gone(0);
    t2.rooms[0] = null;
    t2.run(ROOM.leaderQuiet / 1000 + 2);
    expect(b2.state().at).toBe("gone");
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
    expect(b.state().go).toEqual({ seed: 4, ids: ["id0", "id1", "id2"], foe: "sunday" });
    // Only when he comes back to the room after the game is he told the maker has gone.
    b.again();
    t.run(ROOM.leaderQuiet / 1000 + 2);
    expect(b.state().at).toBe("gone");
  });
});
