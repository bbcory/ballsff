// A step that ran off the page (football's declare, draft, long skips) comes back late. What it may write over: only the
// very career it began with.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { CareerSave } from "./contract";
import { deleteCareer, loadCareer, writeCareer, writeStep, type CareerCard } from "./store";

/** As much of the phone's store as this needs: requests answer one after another, and a transaction ends after its last. */
function phone() {
  const stores = { saves: new Map<string, unknown>(), cards: new Map<string, unknown>() };
  // (Like the real one: two writing transactions on the same stores never overlap; the next waits for the first to end.)
  let line = Promise.resolve();
  const db = {
    close() {},
    transaction() {
      const jobs: (() => void)[] = [];
      const tx = {
        oncomplete: null as null | (() => void),
        onerror: null,
        onabort: null,
        objectStore(name: keyof typeof stores) {
          const m = stores[name];
          const ask = (does: () => unknown) => {
            const q = { result: undefined as unknown, onsuccess: null as null | (() => void) };
            jobs.push(() => ((q.result = does()), q.onsuccess?.()));
            return q;
          };
          return {
            get: (k: string) => ask(() => structuredClone(m.get(k))),
            put: (v: unknown, k: string) => ask(() => void m.set(k, structuredClone(v))),
            delete: (k: string) => ask(() => void m.delete(k)),
          };
        },
      };
      line = line.then(
        () =>
          new Promise<void>((done) => {
            const turn = () => {
              const job = jobs.shift();
              if (!job) return (tx.oncomplete?.(), done());
              job();
              queueMicrotask(turn);
            };
            queueMicrotask(turn);
          }),
      );
      return tx;
    },
  };
  return {
    open() {
      const q = { result: db, onsuccess: null as null | (() => void) };
      queueMicrotask(() => q.onsuccess?.());
      return q;
    },
  };
}

const save = (updated: number, seed = 7, note = "") => ({ v: 1, sport: "nfl", slot: 1, seed, updated, note }) as unknown as CareerSave;
const card = {} as CareerCard;
const kept = async () => (await loadCareer("nfl", 1)) as (CareerSave & { note: string }) | null;

describe("a late step", () => {
  beforeAll(() => void vi.stubGlobal("indexedDB", phone()));
  afterAll(() => void vi.unstubAllGlobals());
  const begin = async () => {
    const began = save(100);
    await deleteCareer("nfl", 1);
    await writeCareer(began, card);
    return began;
  };
  it("he only left and nothing changed: the step is kept", async () => {
    const began = await begin();
    expect(await writeStep(began, save(200, 7, "step"), card)).toBe(true);
    expect((await kept())?.note).toBe("step");
  });
  it("he came back and played on: his play stands", async () => {
    const began = await begin();
    await writeCareer(save(150, 7, "played"), card);
    expect(await writeStep(began, save(200, 7, "step"), card)).toBe(false);
    expect((await kept())?.note).toBe("played");
  });
  it("he deleted the career: it stays deleted", async () => {
    const began = await begin();
    await deleteCareer("nfl", 1);
    expect(await writeStep(began, save(200), card)).toBe(false);
    expect(await kept()).toBeNull();
  });
  it("a new one is in the spot: it isn't touched", async () => {
    const began = await begin();
    await deleteCareer("nfl", 1);
    // (Even with the same stamp.)
    await writeCareer(save(100, 8, "new"), card);
    expect(await writeStep(began, save(200, 7, "step"), card)).toBe(false);
    expect((await kept())?.note).toBe("new");
  });
  it("two tabs run it: the first to finish is kept, the second writes nothing", async () => {
    const began = await begin();
    const both = await Promise.all([writeStep(began, save(200, 7, "one"), card), writeStep(began, save(201, 7, "two"), card)]);
    expect(both).toEqual([true, false]);
    expect((await kept())?.note).toBe("one");
  });
});
