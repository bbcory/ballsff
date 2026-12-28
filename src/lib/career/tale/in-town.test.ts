/** A scene that waits in the town: which one, that an answer there comes to the same as one given in the career, and that nothing is lost. */
import { beforeEach, describe, expect, it } from "vitest";
import { reply } from "../core";
import type { CareerSave } from "../contract";
import { CHAIR } from "../nba/tale/chair";
import { PACK } from "../nba/tale/index";
import { begin, run, stageOf, testKit } from "../nba/world/testkit";
import { show, startTale, taleNow } from "./engine";
import { IN_TOWN, forget, louBoard, soapOnMirror, takeUp, tellTown, toldInTown, waitingInTown } from "./in-town";
import { PACK as FOOTBALL } from "../nfl/tale/index";
import { YEARS } from "../nfl/tale/years";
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
const say = (s: CareerSave, id: string, pick?: string) => reply(k, s, id, pick);

const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  Object.assign(globalThis, { localStorage: { getItem: (x: string) => kept.get(x) ?? null, setItem: (x: string, v: string) => void kept.set(x, v), removeItem: (x: string) => void kept.delete(x) } });
});

describe("a scene in the town", () => {
  it("only names scenes there are", () => {
    const all = [...CHAIR.moments, ...FOOTBALL.moments, ...YEARS.moments];
    for (const id of Object.keys(IN_TOWN)) expect(all.some((m) => m.id === id), id).toBe(true);
  });
  it("never puts a scene of football's there that the story must have: whoever only plays games misses nothing", () => {
    for (const m of [...FOOTBALL.moments, ...YEARS.moments].filter((x) => IN_TOWN[x.id])) {
      expect(m.must, m.id).toBeUndefined();
      expect(m.when, m.id).toBe("between");
      expect(m.stage, m.id).toEqual(["pro"]);
    }
  });
  it("football: Lou's board has his name once Lou sells it, and \"resting\" under it until somebody orders it again", () => {
    const seen = (s: Record<string, { at: number; pick?: string }>) => ({ ...pro, sport: "nfl" as const, story: { ...pro.story, queue: [] }, tale: { ...pro.tale!, seen: s } }), his = `THE ${pro.player.last}`.toUpperCase();
    expect(louBoard(seen({ "nfl.tape.sandwich": { at: 1, pick: "what" } }))).toBeNull();
    expect(louBoard(seen({ "nfl.board.resting": { at: 1, pick: "sut" } }))).toEqual({ words: his, big: false });
    const down = seen({ "nfl.board.resting": { at: 1, pick: "down" } });
    expect(louBoard(down)).toEqual({ words: his, big: false, under: "resting" });
    expect(louBoard(down, [{ sport: "nfl", slot: down.slot, seed: down.seed, id: "nfl.byname.small", pick: "sold" }])).toEqual({ words: his, big: false });
  });
  it("waits while it waits in the career, and not once it is answered", () => {
    const here = (s: CareerSave, told = [] as Parameters<typeof waitingInTown>[1]) => waitingInTown(s, told).map((w) => w.room).filter((r) => r === "FRESH CUTS").length;
    expect(here(waits)).toBe(1);
    expect(here(pro)).toBe(0);
    expect(waitingInTown({ ...waits, storyMode: "off" })).toEqual([]);
    expect(here(waits, [answer("hard")])).toBe(0);
    // (Somebody else's answer is not his.)
    expect(here(waits, [{ ...answer("hard"), seed: 1 }])).toBe(1);
    expect(here(say(waits, ID, "hard"))).toBe(0);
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
  it("goes through a scene that asks nothing, and Lou's board follows", () => {
    const at = (s: CareerSave, id: string): CareerSave => ({ ...s, tale: { ...s.tale!, seen: { ...s.tale!.seen, [id]: { at: 1 } } }, story: { ...s.story, queue: [show(CHAIR.moments.find((m) => m.id === id)!, taleNow(k, CHAIR, s), "")] } });
    const gone = at(pro, "nba.town.board"), told = { ...answer("back"), id: "nba.town.board" };
    const his = `THE ${pro.player.last}`.toUpperCase();
    expect(louBoard(gone)?.words).toBe(his);
    expect(louBoard(gone, [told])?.words).toBe("THE SUNNY");
    const after = takeUp(gone, [told], say).save;
    expect(louBoard(after)?.words).toBe("THE SUNNY");
    const back = at(after, "nba.town.earned-back"), been = { ...answer(""), id: "nba.town.earned-back" };
    expect(louBoard(back)?.words).toBe("THE SUNNY");
    expect(louBoard(back, [been])).toEqual({ words: his, big: true });
    expect(takeUp(back, [been], say).save).toEqual(say(back, "nba.town.earned-back"));
    expect(louBoard(takeUp(back, [been], say).save)?.big).toBe(true);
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
