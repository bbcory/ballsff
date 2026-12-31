import { expect, it } from "vitest";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { lotEnd } from "./lot-end";

const sim = (result: object | null) => ({ result, ents: [["me", "o", "WR"], ["qb", "o", "QB"], ["cb", "d", "CB"], ["lb", "d", "LB"]].map(([id, side, role]) => ({ id, side, role, p: { ovr: 80 } })) }) as unknown as PlaySim;
it("they run to the man who made the last play, on whichever side won", () => {
  expect(lotEnd(sim({ kind: "comp", yards: 14, td: true, target: "me" }), "me", true, false, [26, 20])).toMatchObject({ won: "o", hero: "me", big: true });
  expect(lotEnd(sim({ kind: "int", yards: 0, td: false, by: "cb", target: "me" }), "me", false, false, [12, 26])).toMatchObject({ won: "d", hero: "cb", big: false });
  expect(lotEnd(sim({ kind: "int", yards: 0, td: true, defTd: true, by: "lb" }), "lb", true, true, [26, 24])).toMatchObject({ won: "d", me: "lb", hero: "lb" });
});
it("won, but not by his last down: he is the one, for it was his game", () => expect(lotEnd(sim({ kind: "inc", yards: 0, td: false }), "me", true, false, [26, 0])).toMatchObject({ won: "o", hero: "me" }));
it("no last down, no scene", () => expect(lotEnd(sim(null), "me", true, false, [26, 0])).toBeNull());
