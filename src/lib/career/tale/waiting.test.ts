import { describe, expect, it } from "vitest";
import type { CareerSave } from "../contract";
import type { TalePack } from "./types";
import { answered, offered, thin, WAITING } from "./waiting";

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
  it("lets the story's own go once their chapter is over", () => {
    const main = { moments: [m("k1", { must: true }), m("k2", { must: true }), m("k3", { must: true }), m("k4", { must: true })] } as unknown as TalePack;
    const four = save([q("k1", 1), q("k2", 2), q("k3", 3), q("k4", 4)], { "base.waiting": 0, "base.chapter": "before", "base.chapterAt": 0 });
    expect(ids(thin([main], four, "predraft", true))).toEqual(["k2", "k3", "k4"]);
  });
  it("lets the playing days go at retirement", () => {
    const both = { moments: [m("k", { must: true }), m("end", { must: true, stage: ["retired"] })] } as unknown as TalePack;
    expect(ids(thin([both], save([q("k", 1), q("end", 9)]), "retired", false))).toEqual(["end"]);
  });
  it("offers one of those that waited, then no other until the career moves", () => {
    const s = save([q("a", 1), q("b", 2), q("c", 9)]);
    expect(s.story.queue.map((x) => offered(s, x as never))).toEqual([true, true, true]);
    const read = answered(s);
    expect(read.story.queue.map((x) => offered(read, x as never))).toEqual([false, false, true]);
    const later = { ...read, story: { ...read.story, step: 10 } };
    expect(offered(later, later.story.queue[0] as never)).toBe(true);
  });
  it("lets an old pile go one a game, not all at once", () => {
    const old = save([q("a", 1), q("b", 2), q("c", 3), q("d", 4), q("e", 5)], {});
    expect(ids(thin([pack], old, "pro", false))).toHaveLength(5);
    const after = thin([pack], old, "pro", true);
    expect(ids(after)).toEqual(["b", "c", "d", "e"]);
    expect(after.tale!.notes["base.waiting"]).toBe(9);
  });
});
