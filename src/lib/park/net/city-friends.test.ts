import { describe, expect, it } from "vitest";
import { myOutfit } from "@/components/park/clothes/mine";
import { makeRng } from "@/lib/games/rng";
import { bothTeams, CITY_LIMIT, usedOn, picksOne, CITY_FRIENDS, cleanGate, cleanSay, cleanThem, saidOver, friendsOn, GATE, gateHear, gateNow, noGate, SAYS, seatOf, testWire, walkingFrom } from "./city-friends";
import { PretendLine } from "./line";
import { CITY_ROOM, ParkRoom } from "./room";

describe("the City with a friend", () => {
  it("is on for the site admin and testers, nobody else", () => {
    expect(CITY_FRIENDS.on).toBe(true);
    expect(friendsOn(true)).toBe(true);
    expect(friendsOn(true, "", false, false)).toBe(false);
    expect(friendsOn(false, "", false, true)).toBe(false);
    expect(friendsOn(true, "", false, true)).toBe(true);
    expect(friendsOn(false, "?friends=1", false)).toBe(false);
    // (A tester: with the testers line on, and never with the switch off.)
    expect(CITY_FRIENDS.testers).toBe(true);
    expect(friendsOn(false, "", false, true, true)).toBe(true);
    expect(friendsOn(false, "", false, true, true, false)).toBe(false);
    expect(friendsOn(false, "", false, true, true, true)).toBe(true);
    expect(friendsOn(false, "", false, false, true, true)).toBe(false);
  });
  it("talks on test channels only", () => {
    const heard: string[] = [];
    const wire = testWire({ join: (c) => heard.push(c), leave: () => undefined, send: (c) => heard.push(c), up: () => true, close: () => undefined });
    wire.join("park-room-ABCDE", () => undefined);
    wire.send("legs-ABCDE", {});
    expect(heard).toEqual(["city-test-park-room-ABCDE", "city-test-legs-ABCDE"]);
  });
  it("takes a friend's look only as far as it makes sense", () => {
    const good = cleanThem({ w: 2, you: { ht: 500, wt: "heavy", num: "<b>", wear: myOutfit() } })!;
    expect([good.you.ht, good.you.wt, good.you.num]).toEqual([90, 212, "7"]);
    expect(cleanThem({ w: -1, you: { wear: myOutfit() } })).toBeNull();
    expect(cleanThem({ w: 1, you: { wear: 4 } })).toBeNull();
    expect(cleanThem(null)).toBeNull();
  });
  it("asks a friend at the Cage's gate in, for ten seconds, once", () => {
    let g = noGate();
    const go = cleanGate({ y: "go", w: 1, gate: "cage", park: "HJKMN" })!;
    expect(go).not.toBeNull();
    // (Not at the gate: not asked.)
    expect(gateHear(g, go, 2, 0).asked).toBeNull();
    g = gateHear({ ...g, mine: "cage" }, cleanGate({ y: "at", w: 1, gate: "cage" })!, 2, 1000);
    expect(gateNow(g, 1500)).toEqual({ at: "cage", friends: [1], join: null });
    expect(gateNow(g, 1000 + GATE.quiet + 1)!.friends).toEqual([]);
    // (Two at the gate are both named.)
    expect(gateNow(gateHear(g, cleanGate({ y: "at", w: 3, gate: "cage" })!, 2, 1200), 1500)!.friends).toEqual([1, 3]);
    g = gateHear(g, go, 2, 2000);
    expect(gateNow(g, 2000 + GATE.window - 1)!.join).toBe("HJKMN");
    expect(gateNow(g, 2000 + GATE.window)!.join).toBeNull();
    expect(gateHear({ ...g, asked: null, done: "HJKMN" }, go, 2, 3000).asked).toBeNull();
    expect(gateHear(g, go, 1, 3000)).toBe(g);
    expect(cleanGate({ y: "go", w: 1, gate: "cage", park: "../x" })).toBeNull();
    expect(cleanGate({ y: "go", w: 1, gate: "bank", park: "HJKMN" })).toBeNull();
    // (A Go in at the Lot asks nobody at the Cage.)
    expect(gateHear({ ...g, mine: "cage", asked: null }, cleanGate({ y: "go", w: 1, gate: "lot", park: "HJKMN" })!, 2, 0).asked).toBeNull();
    expect(gateNow({ ...noGate(), mine: "lot" }, 0)).toEqual({ at: "lot", friends: [], join: null });
    expect(cleanGate({ y: "at", w: 1, gate: "bank" })).toEqual({ y: "at", w: 1, gate: "" });
  });
  it("plays two against two when four go in at the Cage", () => {
    expect([0, 1, 2, 3].map((n) => bothTeams("cage", n))).toEqual([false, false, false, true]);
    expect(bothTeams("lot", 3)).toBe(false);
    const line = new PretendLine(makeRng(3), { ms: 75, lost: 0.02 });
    const rooms = [1, 2, 3, 4].map((k) => new ParkRoom({ wire: line.wire(k), code: "CAGES", me: { id: `id${k}`, name: `P${k}` }, make: k === 1, foe: "night" }));
    for (let t = 0; t < 14000; t += 100) {
      line.advance(t);
      // (The maker's screen says it the moment the room is theirs, before the others are heard.)
      if (rooms[0]!.state().at === "in") rooms[0]!.setVersus(true);
      rooms.forEach((r, k) => (k === 0 || t > 6000) && r.tick(t));
    }
    const sides = rooms[0]!.state().members.map((m) => m.side ?? 0);
    expect([sides.filter((s) => s === 0).length, sides.filter((s) => s === 1).length]).toEqual([2, 2]);
  });
  it("goes in as a pair at the Lot: the one picked is asked, and nobody else", () => {
    expect([1, 2, 3].map((n) => picksOne("lot", n))).toEqual([false, true, true]);
    expect(picksOne("cage", 3)).toBe(false);
    const go = cleanGate({ y: "go", w: 1, gate: "lot", park: "HJKMN", to: 2 })!;
    const at = { ...noGate(), mine: "lot" as const };
    expect(gateNow(gateHear(at, go, 2, 0), 1)).toMatchObject({ join: "HJKMN", from: 1 });
    expect(gateNow(gateHear(at, go, 3, 0), 1)!.join).toBeNull();
    expect(cleanGate({ y: "go", w: 1, gate: "lot", park: "HJKMN", to: "2" })).toBeNull();
  });
  it("takes only a number for a wave or a line, never words", () => {
    expect(SAYS[0]).toBe("");
    expect(cleanSay({ w: 5, n: 1, text: "x" })).toEqual({ w: 5, n: 1 });
    for (const bad of [{ w: 5, n: SAYS.length }, { w: 5, n: -1 }, { w: 5, n: "Nice" }, { w: 0, n: 1 }, null]) expect(cleanSay(bad)).toBeNull();
  });
  const four = () => {
    const line = new PretendLine(makeRng(7), { ms: 75, lost: 0.02 });
    const wires = [1, 2, 3, 4, 5].map((k) => line.wire(k));
    const rooms = wires.map((wire, k) => new ParkRoom({ wire, code: "HOOPS", me: { id: `id${k}`, name: `P${k}` }, make: k === 0, foe: CITY_ROOM }));
    let t = 0;
    const run = (to: number, who = (_k: number) => true) => {
      for (; t < to; t += 100) {
        line.advance(t);
        rooms.forEach((r, k) => who(k) && r.tick(t));
      }
    };
    run(12000, (k) => k < 4 || t > 6000);
    return { rooms, wires, run };
  };
  it("puts four phones in one room, each with their own number, and no fifth", () => {
    const { rooms, wires } = four();
    const seen = [0, 1, 2, 3].map((k) => walkingFrom(rooms[k]!.state(), `id${k}`, wires[k]!)!);
    expect(seen.map((s) => s.w)).toEqual([0, 1, 2, 3].map((k) => seatOf(`id${k}`)));
    expect(new Set(seen.map((s) => s.w)).size).toBe(4);
    expect([...seen[0]!.here].sort()).toEqual([1, 2, 3].map((k) => seatOf(`id${k}`)).sort());
    expect(seen[1]!.names[seatOf("id3")]).toBe("P3");
    // (Hidden on this phone only.)
    expect(walkingFrom(rooms[0]!.state(), "id0", wires[0]!, new Set(["id2"]))!.hidden).toEqual([seatOf("id2")]);
    expect(rooms[4]!.state().at).toBe("full");
  });
  it("lets only the maker remove somebody, who is told and stays out", () => {
    const { rooms, run } = four();
    rooms[1]!.remove("id2");
    run(16000, (k) => k < 4);
    expect(rooms[0]!.state().members).toHaveLength(4);
    rooms[0]!.remove("id2");
    run(30000, (k) => k < 4);
    expect(rooms[0]!.state().members.map((m) => m.id).sort()).toEqual(["id0", "id1", "id3"]);
    expect(rooms[1]!.state().members).toHaveLength(3);
    expect(rooms[2]!.state()).toMatchObject({ at: "gone", removed: true });
  });
});

describe("the stop on what the City with a friend can cost", () => {
  it("counts a day's time, and starts again the next day", () => {
    expect(usedOn(null, "Thu")).toBe(0);
    expect(usedOn("Thu|5000", "Thu")).toBe(5000);
    expect(usedOn("Wed|5000", "Thu")).toBe(0);
    expect(usedOn("Thu|x", "Thu")).toBe(0);
    expect(CITY_LIMIT.ms).toBe(2_400_000);
  });
  it("lets two phones on a street and tells a third it is full", () => {
    const line = new PretendLine(makeRng(3), { ms: 75, lost: 0 });
    const phone = (k: number) => new ParkRoom({ wire: line.wire(k), code: "HOOPS", me: { id: `id${k}`, name: `P${k}` }, make: k === 0, foe: CITY_ROOM, most: CITY_LIMIT.phones });
    const rooms = [phone(0), phone(1)];
    for (let now = 0; now < 7000; now += 100) {
      // (The third comes once the two are in.)
      if (now === 3000) rooms.push(phone(2));
      line.advance(now);
      for (const r of rooms) r.tick(now);
    }
    expect(rooms.map((r) => r.state().at)).toEqual(["in", "in", "full"]);
  });
});

describe("a friend whose City time ran out", () => {
  it("is heard only as exactly that, and is not taken for anything at the gate", () => {
    expect(saidOver({ y: "over", w: 2 })).toBe(true);
    for (const m of [null, {}, { y: "over" }, { y: "over", w: 0 }, { y: "at", w: 1, gate: "" }]) expect(saidOver(m)).toBe(false);
    // (An older app reads the gate's channel with this alone: it takes no notice.)
    expect(cleanGate({ y: "over", w: 2 })).toBeNull();
  });
});
