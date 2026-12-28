/** A scene that waits in the town: which one, that an answer there comes to the same as one given in the career, and that nothing is lost. */
import { beforeEach, describe, expect, it } from "vitest";
import { reply } from "../core";
import type { CareerSave } from "../contract";
import { CHAIR } from "../nba/tale/chair";
import { PACK } from "../nba/tale/index";
import { begin, run, stageOf, testKit } from "../nba/world/testkit";
import { show, startTale, taleNow } from "./engine";
import { IN_TOWN, forget, soapOnMirror, takeUp, tellTown, toldInTown, waitingInTown } from "./in-town";
import { SHARED } from "./shared";

const ID = "nba.town.two-chairs";
const k = { ...testKit(), tale: [PACK, SHARED, CHAIR] };
const first = (() => {
  const s = { ...begin(k, { seed: 41, pos: "SG", up: 6 }), storyMode: "full" as const };
  return s.tale ? s : startTale(k.tale, s);
})();
const pro = run(k, first, (x) => stageOf(k, x) === "pro");
const moment = CHAIR.moments.find((m) => m.id === ID)!;
const waits: CareerSave = { ...pro, story: { ...pro.story, queue: [...pro.story.queue, show(moment, taleNow(k, CHAIR, pro), "November")] } };
const answer = (pick: string) => ({ sport: waits.sport, slot: waits.slot, seed: waits.seed, id: ID, pick });
const say = (s: CareerSave, id: string, pick: string) => reply(k, s, id, pick);

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  Object.assign(globalThis, { localStorage: { getItem: (x: string) => kept.get(x) ?? null, setItem: (x: string, v: string) => void kept.set(x, v), removeItem: (x: string) => void kept.delete(x) } });
});

describe("a scene in the town", () => {
  it("only names scenes there are, with something to answer", () => {
    for (const id of Object.keys(IN_TOWN)) expect(CHAIR.moments.find((m) => m.id === id)?.choices?.length, id).toBeGreaterThan(0);
  });
  it("waits while it waits in the career, and not once it is answered", () => {
    expect(waitingInTown(waits)?.room).toBe("FRESH CUTS");
    expect(waitingInTown(pro)).toBeNull();
    expect(waitingInTown({ ...waits, storyMode: "off" })).toBeNull();
    expect(waitingInTown(waits, [answer("hard")])).toBeNull();
    // (Somebody else's answer is not his.)
    expect(waitingInTown(waits, [{ ...answer("hard"), seed: 1 }])).not.toBeNull();
    expect(waitingInTown(say(waits, ID, "hard"))).toBeNull();
  });
  it("comes to the same as an answer in the career", () => {
    for (const c of moment.choices!) {
      const { save, done } = takeUp(waits, [answer(c.id), { ...answer(c.id), slot: 2 }], say);
      expect(save).toEqual(say(waits, ID, c.id));
      expect(done).toEqual([answer(c.id)]);
    }
  });
  it("leaves an answer given in the career meanwhile alone", () => {
    const s = say(waits, ID, "cut");
    expect(takeUp(s, [answer("hard")], say).save).toBe(s);
  });
  it("keeps the word on the mirror", () => {
    expect(soapOnMirror(waits)).toBe(false);
    expect(soapOnMirror(waits, [answer("alright")])).toBe(true);
    expect(soapOnMirror(say(waits, ID, "alright"))).toBe(true);
    expect(soapOnMirror(say(waits, ID, "hard"))).toBe(false);
  });
  it("keeps an answer until the career has it, and only that long", () => {
    tellTown(answer("hard"));
    tellTown(answer("cut"));
    tellTown({ ...answer("hard"), seed: 5 });
    expect(toldInTown()).toHaveLength(2);
    forget([answer("cut")]);
    expect(toldInTown()).toEqual([{ ...answer("hard"), seed: 5 }]);
    kept.set("bb-town-said", "{broken");
    expect(toldInTown()).toEqual([]);
  });
});
