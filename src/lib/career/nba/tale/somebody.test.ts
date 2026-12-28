/** Chapter 3, "Somebody": every scene can come up, every answer is offered, in careers of a small made-up league; and none of it in a career that didn't begin with chapter 2. */
import { describe, expect, it } from "vitest";
import type { CareerSave } from "../../contract";
import { checkPack } from "../../tale/check";
import { LED, seasonOf } from "../../tale/season";
import { startTale, taleStep, type TaleKit } from "../../tale/engine";
import type { TalePack } from "../../tale/types";
import { make, told, turn } from "./fake-league";
import { withMates } from "./roster";
import { SOMEBODY } from "./somebody";
/* eslint-disable @typescript-eslint/no-explicit-any */

const BEFORE = [
  told("tay.pharmacy", [["two"], ["step"], ["not"]]), told("coach.house", [["me"], ["ok"], ["quiet"]]), told("office.deadline", [["am"], ["trade"]]), told("town.wall", [["draft"], ["grey"]]),
  told("agent.can", [["no"], ["sign", "can"]]), told("chair.how", [["retire"], ["want", "one-more"], ["spoke", "spoke-up"], ["letter", "letter"]]), told("junie.left", [["show", "junie-1"], ["not"]]), told("town.board", [["back"], ["off", "off-board"]]),
];
const PACK: TalePack = { ...SOMEBODY, moments: [...BEFORE, ...SOMEBODY.moments] };

describe("chapter 3", () => {
  it("has nothing wrong with it", () => {
    const own = checkPack(PACK, { careers: Number(process.env["CAREERS"] ?? 900), make, turn, given: [] }).filter((x) => !BEFORE.some((b) => x.startsWith(b.id) || x.startsWith(`${b.thread}:`)));
    expect(own).toEqual([]);
  }, 400_000);

  it("never plays in a career that didn't begin with chapter 2, nor in one from before the season's lead", () => {
    const k = { world: { now: () => ({ stage: "pro", when: "", season: 2030, team: null, todos: [] }) }, tale: [SOMEBODY] } as unknown as TaleKit, s = make(1);
    const plain = { ...startTale([SOMEBODY], s), world: { ...(s.world as any), tale: { ...(s.world as any).tale, chair: undefined } } } as CareerSave;
    expect(taleStep([SOMEBODY], k, plain, {}).came).toBe(0);
    const old = startTale([SOMEBODY], s), notes = Object.fromEntries(Object.entries(old.tale!.notes).filter(([x]) => x !== LED));
    expect(taleStep([SOMEBODY], k, { ...old, tale: { ...old.tale!, notes } }, {}).came).toBe(0);
    expect(seasonOf(old.tale)).toBeNull();
  });

  it("puts Sunny and Dez on the floor of whichever team they are with, and leaves both teams as strong", () => {
    const man = (id: string, p: string) => ({ id, n: id, p, ovr: 70 }), roster = (x: string) => Array.from({ length: 13 }, (_, i) => man(`${x}${i}`, ["PG", "SG", "SF", "PF", "C"][i % 5]!)), ask = { us: { roster: roster("u") }, them: { roster: roster("t") } } as any;
    const ids = (r: any) => r.roster.map((p: any) => p.id).filter((x: string) => x.startsWith("ch-")).sort(), at = { us: 3, them: 7 };
    const both = withMates(ask, { rt: 3, dez: "other", dt: 7, nt: 7 }, 10, "u0", "PG", at);
    expect([ids(both.us), ids(both.them)]).toEqual([[], ["ch-dez", "ch-nickel"]]);
    expect(both.them.roster.length).toBe(13);
    expect(both.them.roster.map((p: any) => p.ovr)).toEqual(ask.them.roster.map((p: any) => p.ovr));
    const here = withMates(ask, { rt: 3, dez: "coach", nt: 3 }, 10, "u0", "PG", at);
    expect([ids(here.us), ids(here.them)]).toEqual([["ch-nickel"], []]);
    expect(ids(withMates(ask, { rt: 3, dez: "coach", nt: -1 }, 10, "u0", "PG", at).us)).toEqual([]);
    // The first season is as it was.
    expect(ids(withMates(ask, {}, 10, "u0", "PG", at).us)).toEqual(["ch-dez", "ch-nickel"]);
  });
});
