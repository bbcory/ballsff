import { describe, expect, it } from "vitest";
import { myOutfit } from "@/components/park/clothes/mine";
import { makeRng } from "@/lib/games/rng";
import { CITY_FRIENDS, cleanGate, cleanThem, friendsOn, GATE, gateHear, gateNow, noGate, testWire, walkingFrom } from "./city-friends";
import { PretendLine } from "./line";
import { CITY_ROOM, ParkRoom } from "./room";

describe("the City with a friend", () => {
  it("is off, and only the site admin would see it", () => {
    expect(CITY_FRIENDS.on).toBe(false);
    expect(friendsOn(true)).toBe(false);
    expect(friendsOn(false, "", false, true)).toBe(false);
    expect(friendsOn(true, "", false, true)).toBe(true);
    expect(friendsOn(false, "?friends=1", false)).toBe(false);
    // (A tester: not until the testers line is on, and never with the switch off.)
    expect(CITY_FRIENDS.testers).toBe(false);
    expect(friendsOn(false, "", false, true, true)).toBe(false);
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
    expect(cleanThem({ w: 9, you: { wear: myOutfit() } })).toBeNull();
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
    expect(gateNow(g, 1500)).toEqual({ at: "cage", friend: true, join: null });
    expect(gateNow(g, 1000 + GATE.quiet + 1)!.friend).toBe(false);
    g = gateHear(g, go, 2, 2000);
    expect(gateNow(g, 2000 + GATE.window - 1)!.join).toBe("HJKMN");
    expect(gateNow(g, 2000 + GATE.window)!.join).toBeNull();
    expect(gateHear({ ...g, asked: null, done: "HJKMN" }, go, 2, 3000).asked).toBeNull();
    expect(gateHear(g, go, 1, 3000)).toBe(g);
    expect(cleanGate({ y: "go", w: 1, gate: "cage", park: "../x" })).toBeNull();
    expect(cleanGate({ y: "go", w: 1, gate: "bank", park: "HJKMN" })).toBeNull();
    // (A Go in at the Lot asks nobody at the Cage.)
    expect(gateHear({ ...g, mine: "cage", asked: null }, cleanGate({ y: "go", w: 1, gate: "lot", park: "HJKMN" })!, 2, 0).asked).toBeNull();
    expect(gateNow({ ...noGate(), mine: "lot" }, 0)).toEqual({ at: "lot", friend: false, join: null });
    expect(cleanGate({ y: "at", w: 1, gate: "bank" })).toEqual({ y: "at", w: 1, gate: "" });
  });
  it("puts two phones in one room, numbered 1 and 2, and no third", () => {
    const line = new PretendLine(makeRng(7), { ms: 75, lost: 0.02 });
    const wires = [1, 2, 3].map((k) => line.wire(k));
    const rooms = wires.map((wire, k) => new ParkRoom({ wire, code: "HOOPS", me: { id: `id${k}`, name: `P${k}` }, make: k === 0, foe: CITY_ROOM }));
    for (let t = 0; t < 12000; t += 100) {
      line.advance(t);
      rooms.forEach((r, k) => (k < 2 || t > 6000) && r.tick(t));
    }
    const [a, b] = [0, 1].map((k) => walkingFrom(rooms[k]!.state(), `id${k}`, wires[k]!)!);
    expect([a!.w, a!.here, b!.w, b!.here]).toEqual([1, [2], 2, [1]]);
    expect(rooms[2]!.state().at).toBe("full");
  });
});
