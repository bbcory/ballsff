import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CareerPlayer } from "../../contract";
import { makeLeague, proPlace } from "../world/pro";
import { ROOM, seatRoom } from "./room";

describe("the rookie season's two made-up men", { timeout: 240_000 }, () => {
  it("are on his club, under everybody at his position, and move nobody", () => {
    const save = makeLeague(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 5, 2027);
    const mine = save.players.find((x) => x.t === 0 && x.p === "WR" && x.st === "act")!;
    mine.id = "me-t";
    const before = save.players.map((x) => `${x.id} ${x.t} ${x.st} ${x.ovr}`);
    const place = proPlace(save, { id: "me-t", pos: "WR" });
    const me = { id: "me-t", pos: "WR" } as CareerPlayer;
    seatRoom(save, me, 9);
    seatRoom(save, me, 9);
    expect(save.players.slice(0, before.length).map((x) => `${x.id} ${x.t} ${x.st} ${x.ovr}`)).toEqual(before);
    const added = save.players.slice(before.length);
    expect(added.map((x) => [x.id, x.t, x.p, x.st])).toEqual(ROOM.map((m) => [m.id, 0, "WR", m.st]));
    const others = save.players.slice(0, before.length).filter((x) => x.t === 0 && x.p === "WR");
    for (const x of added) expect(x.ovr).toBeLessThan(Math.min(...others.map((o) => o.ovr)));
    expect(proPlace(save, { id: "me-t", pos: "WR" })).toBe(place);
  });
});
