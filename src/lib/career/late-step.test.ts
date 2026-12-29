// A step that ran off the page (football's declare, draft, long skips) comes back late. What it may write over: only the
// very career it began with.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { CareerSave } from "./contract";
import { careerDoor } from "./door";
import { deleteCareer, loadCareer, writeCareer, writeNew, writeStep, type CareerCard } from "./store";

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
  /** One screen's way in (door.ts), as use-career opens it. */
  const screen = (loaded: CareerSave) => careerDoor(loaded, (began, next) => writeStep(began, next, card));
  it("one screen: every move lands, even several at once", async () => {
    const write = screen(await begin());
    expect(await Promise.all([write(save(200, 7, "a")), write(save(201, 7, "b")), write(save(202, 7, "c"))])).toEqual([true, true, true]);
    expect((await kept())?.note).toBe("c");
  });
  it("an old second tab is refused on any write, and the career stays", async () => {
    const began = await begin();
    const one = screen(began), two = screen(began);
    expect(await one(save(200, 7, "played"))).toBe(true);
    expect(await two(save(300, 7, "stale"))).toBe(false);
    // (And stays refused until it reads the career again.)
    expect(await two(save(301, 7, "stale again"))).toBe(false);
    expect((await kept())?.note).toBe("played");
    expect(await screen((await kept())!)(save(400, 7, "caught up"))).toBe(true);
  });
  it("an old tab can't bring back a deleted career, or write on the new one in its spot", async () => {
    const write = screen(await begin());
    await deleteCareer("nfl", 1);
    expect(await write(save(200))).toBe(false);
    expect(await kept()).toBeNull();
    const late = screen(await begin());
    await deleteCareer("nfl", 1);
    await writeCareer(save(100, 8, "new"), card);
    expect(await late(save(200, 7))).toBe(false);
    expect((await kept())?.note).toBe("new");
  });
  it("a write the phone refuses leaves the next one able to land", async () => {
    const began = await begin();
    let full = true;
    const write = careerDoor(began, async (b, next) => {
      if (full) throw new Error("full");
      return writeStep(b, next, card);
    });
    await expect(write(save(200, 7, "lost"))).rejects.toThrow("full");
    full = false;
    expect(await write(save(201, 7, "kept"))).toBe(true);
  });
  it("a new career only goes into an empty spot", async () => {
    await begin();
    expect(await writeNew(save(500, 9, "other tab"), card)).toBe(false);
    await deleteCareer("nfl", 1);
    expect(await writeNew(save(500, 9, "new"), card)).toBe(true);
    expect((await kept())?.note).toBe("new");
  });
  it("draft night owed to him is still owed after the app is closed, and not once he has seen it", async () => {
    const write = screen(await begin());
    await write({ ...save(200), nightDue: true });
    expect((await kept())?.nightDue).toBe(true);
    await screen((await kept())!)({ ...save(300), nightDue: false });
    expect((await kept())?.nightDue).toBe(false);
  });
});
