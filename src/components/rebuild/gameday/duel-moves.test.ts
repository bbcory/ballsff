import { describe, expect, it } from "vitest";
import { DUEL } from "@/lib/rebuild/play/duel";
import nfl_duel from "../athlete/packs/nfl-duel";
import { duelMoves, loads, missOf, stanceOf } from "./duel-moves";

const RIGHT = { side: 1, up: true } as const, SQUARE = { side: 0, up: true } as const, OFF = { side: 0, up: false } as const;
const ids = (ev: string, s: Parameters<typeof duelMoves>[1] = RIGHT) => duelMoves(ev, s).map((x) => `${x.who} ${x.id} ${x.way}`);

describe("receiver against corner, as it is drawn", () => {
  it("shows three stances that are three shapes", () => {
    expect([RIGHT, SQUARE, OFF].map((s) => stanceOf(s).id)).toEqual(["cbShade", "cbPress", "cbOff"]);
    expect(stanceOf({ side: -1, up: true }).way).toBe(-1);
  });
  it("shows the hands before they come, and only when he is square in his face", () => {
    expect(loads(SQUARE, 0.6, 0.6 - DUEL.tell - 0.01)).toBe(false);
    expect(loads(SQUARE, 0.6, 0.6 - DUEL.tell + 0.01)).toBe(true);
    expect(loads(RIGHT, 0.6, 0.55)).toBe(false);
    expect(loads(OFF, 0.6, 0.55)).toBe(false);
  });
  it("sends the corner the wrong way when the break wins, and has him there when it doesn't", () => {
    expect(ids("oo:break:open:-1:2")).toEqual(["me dlBreak -1", "foe cbTrip 1"]);
    expect(ids("oo:break:open:1:1")).toEqual(["me dlBreak 1", "foe cbBite -1"]);
    expect(ids("oo:break:covered:1:0")).toEqual(["me dlStuck 1", "foe cbSit 0"]);
  });
  it("knows the line", () => {
    expect(ids("oo:line:by:-1:2")).toEqual(["me dlSide -1", "foe cbBite 1"]);
    expect(ids("oo:line:by:1:2", SQUARE)[0]).toBe("me dlKnock 1");
    expect(ids("oo:line:jammed:0:0")).toEqual(["me dlJam 0"]);
    expect(ids("oo:line:even:0:0", OFF)).toEqual(["me dlGo 0"]);
  });
  it("lets a person's corner be judged by his own answer only", () => {
    expect(duelMoves("oo:break:open:1:1", RIGHT, true).map((m) => m.id)).toEqual(["dlBreak"]);
    expect(duelMoves("oo:d:bit:1:0", RIGHT, true)).toEqual([{ who: "foe", id: "cbBite", way: 1 }]);
    expect(duelMoves("oo:hips:1", RIGHT, true).map((m) => m.id)).toEqual(["cbTurn"]);
  });
  it("gives a fake and the real thing the same head", () => {
    expect(duelMoves("oo:lean:1:0", RIGHT, true)).toEqual(duelMoves("oo:lean:1:1", RIGHT, true));
  });
  it("says nothing about a catch he made or a ball he never went for", () => {
    expect(missOf("oo:catch:1:1:2", true)).toBeNull();
    expect(missOf("oo:catch:0:1:0", false)).toBeNull();
    expect(missOf("oo:catch:0:1:0", true)?.id).toBe("dmUp");
    expect(missOf("oo:catch:0:3:1", true)?.id).toBe("dmToes");
  });
  it("only names moves that are drawn", () => {
    const all = ["line:by:1:2", "line:even:1:0", "line:even:0:0", "line:jammed:0:0", "hips:1", "break:open:1:2", "break:open:0:1", "break:covered:1:0", "break:step:1:0", "trip:1", "lean:1:1", "d:read:1:2", "d:bit:1:0", "d:wrong:1:0"];
    for (const s of [RIGHT, SQUARE, OFF]) for (const e of all) for (const m of duelMoves(`oo:${e}`, s)) expect(nfl_duel.like).toHaveProperty(m.id);
    for (const k of [0, 1, 2, 3]) expect(nfl_duel.like).toHaveProperty(missOf(`oo:catch:0:${k}:1`, true)!.id);
  });
});
