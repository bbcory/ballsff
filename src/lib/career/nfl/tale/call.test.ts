import { describe, expect, it } from "vitest";
import { checkPack, fakeCareer } from "../../tale/check";
import type { TalePack } from "../../tale/types";
import { boothAgent, CALL, CALL_LATER } from "./call";
import { PACK } from "./index";

const DONE = ["showcase", "combine", "workout", "agent"];
type Fake = { stage: "predraft" | "pro"; seed: number; wk: number; hist: unknown[]; cast: unknown[]; guys: unknown[]; night?: { me?: true; name?: string; pick: number }[]; tale: { arcade: true; names: { rival: { name: string } } }; col: { ab: string }; pre: { done: string[]; interviews: Record<string, number>; said: Record<string, string>; workouts: string[]; agent?: string; combine?: Record<string, number> }; pro: { t: number; league: { teams: { ab: string; n: string }[] } } };
/** A player of each position, at the start of his draft spring. */
const make = (seed: number) => {
  const s = fakeCareer(seed, "nfl");
  const world: Fake = { stage: "predraft", seed, wk: 0, hist: [{ stage: "college", record: "7-5" }], cast: [], guys: seed % 7 === 0 ? [] : [{ id: "guy-tull", at: { stage: "pro" } }], tale: { arcade: true, names: { rival: { name: "Emory Tull" } } }, col: { ab: "SDSU" }, pre: { done: [], interviews: {}, said: {}, workouts: [] }, pro: { t: -1, league: { teams: ["AAA", "BBB", "CCC", "DDD"].map((ab) => ({ ab, n: ab })) } } };
  return { ...s, player: { ...s.player, pos: ["QB", "RB", "WR", "CB", "EDGE"][seed % 5]! }, world } as never;
};
const pack: TalePack = {
  people: () => PACK.people(make(1)).concat({ id: "parent", name: "Mom", close: 5, respect: 5, where: "home", memory: [] }),
  moments: CALL,
  quiet: [],
  later: CALL_LATER,
  world: (s) => s,
};

describe("chapter 1, The Call", () => {
  it("is a sound pack", { timeout: 120_000 }, () => {
    const out = checkPack(pack, {
      careers: 600,
      make,
      turn: (s, rng) => {
        const w = structuredClone(s.world) as unknown as Fake;
        const p = w.pre;
        const facts = [...s.facts];
        const add = (k: string, v?: string | number) => void facts.push({ k, ...(v === undefined ? {} : { v }), t: "", s: 2030, at: s.story.step } as never);
        const i = w.wk++;
        if (i === 1) p.done.push("showcase");
        if (i === 3) {
          p.combine = { forty: 4.3 + rng.next() * 0.6, bench: rng.int(30) };
          p.done.push("combine");
        }
        const ab = ["AAA", "BBB", "CCC"][i - 4];
        if (ab) {
          p.interviews[ab] = 60;
          p.said[ab] = ["own", "team", "sell"][rng.int(3)]!;
        }
        if (i === 7) {
          p.workouts.push("AAA");
          p.done.push("workout");
        }
        if (i === 8) {
          p.agent = rng.next() < 0.5 ? boothAgent(w.seed) : "other";
          p.done.push("agent");
        }
        if (i === 9) {
          w.stage = "pro";
          w.pro.t = rng.int(4);
          if (rng.next() < 0.2) add("draft.undrafted");
          else {
            const pick = 1 + rng.int(250);
            w.night = [{ me: true, pick }, { name: "Emory Tull", pick: 1 + rng.int(60) }];
            add("draft.pick", pick);
            add("draft.round", Math.ceil(pick / 36));
          }
        }
        // (A friend who has stopped answering.)
        const friend = s.tale!.people["friend"]!;
        const tale = s.seed % 4 === 0 ? { ...s.tale!, people: { ...s.tale!.people, friend: { ...friend, silent: true } } } : s.tale!;
        return { save: { ...s, tale, facts, world: w as never } };
      },
    });
    expect(out).toEqual([]);
  });
  it("is in no career without the arcade look", () => {
    const s = make(1) as unknown as { world: Record<string, unknown> };
    const n = { save: { ...s, world: { ...s.world, tale: {} } }, tale: { v: 1, people: {}, marks: {}, seen: {}, open: [], threads: {}, notes: {} }, stage: "predraft", step: 1, games: 0 };
    expect(CALL.filter((m) => m.if(n as never))).toEqual([]);
  });
});
