import { describe, expect, it } from "vitest";
import { CHAIR as PACK } from "../nba/tale/chair";
import type { CareerSave } from "../contract";
import { answerTale } from "./engine";

const lesson = { id: "nba.chair.young-man", choices: [{ id: "why", t: "Why?" }], beats: [], tale: { kind: "talk", thread: "nba.chair", with: [] } };
const save = (seen: string[]) => ({ story: { queue: [lesson] }, tale: { open: [], seen: Object.fromEntries(seen.map((id) => [id, { at: 1 }])) } }) as unknown as CareerSave;
const putOff = (seen: string[]) => answerTale([PACK], {} as never, save(seen), lesson.id).story.queue.map((q) => q.id);

describe("a lesson he put off", () => {
  it("waits for him while Dez can still give it", () => {
    expect(putOff([lesson.id])).toEqual([lesson.id]);
  });
  it("drops out once the knee has gone", () => {
    expect(putOff([lesson.id, "nba.chair.knee"])).toEqual([]);
  });
  it("names scenes that exist", () => {
    const ids = new Set(PACK.moments.map((m) => m.id));
    expect(PACK.moments.flatMap((m) => m.drops ?? []).filter((id) => !ids.has(id))).toEqual([]);
  });
});
