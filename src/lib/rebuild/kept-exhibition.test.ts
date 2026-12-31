import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { exhibitionSave } from "./exhibition";
import { carryOn, KEPT_KEY, KEPT_MS, keepGame } from "./kept-exhibition";
import { answerCall, completeCall, startCall } from "./live";
import { REBUILD_PACK_VERSION, type RebuildPack } from "./pack";

const pack = JSON.parse(readFileSync(`public/rebuild-data/nfl.v${REBUILD_PACK_VERSION}.json`, "utf8")) as RebuildPack;
const phone = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const played = (n: number) => {
  const save = exhibitionSave(pack, 0, 1, 77);
  const s = startCall(save, "moments")!;
  for (let i = 0; i < n && s.game.waiting; i++) answerCall(save, s, null);
  return { save, s };
};

describe("a football game kept on the phone", () => {
  it("goes on from the same snap with the same score", () => {
    const { save, s } = played(6);
    const store = phone();
    keepGame(save, 77, 0, 1, store);
    const k = carryOn(pack, store)!;
    expect([k.score[0], k.score[1]]).toEqual([s.game.score[s.side], s.game.score[s.side ? 0 : 1]]);
    expect([k.q, k.clock]).toEqual([s.game.q, s.game.clock]);
    const again = startCall(k.save, "moments")!;
    expect(again.game.waiting).toEqual(s.game.waiting);
    expect(again.game.plays).toEqual(s.game.plays);
  });
  it("closing with a down in the air doesn't give the down back", () => {
    const { save, s } = played(3);
    save.call!.snapped = save.call!.answers.length;
    const was = s.game.plays.length;
    const store = phone();
    keepGame(save, 77, 0, 1, store);
    const k = carryOn(pack, store)!;
    const again = startCall(k.save, "moments")!;
    expect(k.save.call!.answers.length).toBe(4);
    expect(again.game.plays.length).toBeGreaterThan(was);
  });
  it("drops an old or broken one quietly, and a finished one", () => {
    const { save } = played(2);
    const store = phone();
    keepGame(save, 77, 0, 1, store, 1000);
    expect(carryOn(pack, store, 1000 + KEPT_MS)).toBeNull();
    expect(store.getItem(KEPT_KEY)).toBeNull();
    store.setItem(KEPT_KEY, "{nonsense");
    expect(carryOn(pack, store)).toBeNull();
    expect(store.getItem(KEPT_KEY)).toBeNull();
    const done = played(500);
    store.setItem(KEPT_KEY, "x");
    keepGame(done.save, 77, 0, 1, store);
    if (done.s.game.over) expect(store.getItem(KEPT_KEY) === null || carryOn(pack, store) === null).toBe(true);
  });
  it("is gone once the game has ended, the way the screen ends it", () => {
    const { save, s } = played(2);
    const store = phone();
    keepGame(save, 77, 0, 1, store);
    let over = false;
    for (let i = 0; i < 2000 && !over; i++) over = answerCall(save, s, null);
    expect(over).toBe(true);
    completeCall(save, s);
    keepGame(save, 77, 0, 1, store);
    expect(store.getItem(KEPT_KEY)).toBeNull();
  });
  it("carries on a game that ends in overtime, and drops it at the final", () => {
    let seed = 0;
    let n = 0;
    for (let s = 1; s < 3000 && !seed; s++) {
      const full = exhibitionSave(pack, 0, 1, s);
      const f = startCall(full, "moments")!;
      let k = 0;
      let over = false;
      while (!over && f.game.waiting && k < 3000) (over = answerCall(full, f, null)), k++;
      if (over && f.game.q > 4) (seed = s), (n = k);
    }
    expect(seed).toBeGreaterThan(0);
    // Kept at the last call before the end.
    const save = exhibitionSave(pack, 0, 1, seed);
    const s = startCall(save, "moments")!;
    for (let k = 0; k < n - 1; k++) answerCall(save, s, null);
    const store = phone();
    keepGame(save, seed, 0, 1, store);
    const kept = carryOn(pack, store)!;
    const again = startCall(kept.save, "moments")!;
    expect(answerCall(kept.save, again, null)).toBe(true);
    expect(again.game.q).toBeGreaterThan(4);
    completeCall(kept.save, again);
    keepGame(kept.save, seed, 0, 1, store);
    expect(store.getItem(KEPT_KEY)).toBeNull();
  }, 300_000);
});
