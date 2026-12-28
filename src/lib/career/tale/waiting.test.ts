import { describe, expect, it } from "vitest";
import type { CareerSave } from "../contract";
import type { TalePack } from "./types";
import { thin, WAITING } from "./waiting";

const m = (id: string, more: object = {}) => ({ id, stage: ["pro"], ...more });
const pack = { moments: [m("a"), m("b"), m("c"), m("d"), m("e"), m("key", { must: true })] } as unknown as TalePack;
const q = (id: string, at: number) => ({ id, at, tale: {}, beats: [] });
const save = (queue: ReturnType<typeof q>[], notes: object = { "base.waiting": 0 }) =>
  ({ story: { step: 9, queue }, tale: { notes, open: queue.map((x) => x.id) } }) as unknown as CareerSave;
const ids = (s: CareerSave) => s.story.queue.map((x) => x.id);

describe("what waits to be read", () => {
  it("is three at most, the oldest everyday ones going, the story's own staying", () => {
    const out = thin([pack], save([q("key", 1), q("a", 2), q("b", 3), q("c", 4), q("d", 5)]), "pro", true);
    expect(ids(out)).toEqual(["key", "c", "d"]);
    expect(out.story.queue).toHaveLength(WAITING);
    expect(out.tale!.open).toEqual(["key", "c", "d"]);
  });
  it("lets an old pile go one a game, not all at once", () => {
    const old = save([q("a", 1), q("b", 2), q("c", 3), q("d", 4), q("e", 5)], {});
    expect(ids(thin([pack], old, "pro", false))).toHaveLength(5);
    const after = thin([pack], old, "pro", true);
    expect(ids(after)).toEqual(["b", "c", "d", "e"]);
    expect(after.tale!.notes["base.waiting"]).toBe(9);
  });
});
