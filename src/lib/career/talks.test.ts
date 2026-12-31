import { describe, expect, it } from "vitest";
import {
  read,
  talk,
  TALKS,
  type Act,
  type Club,
  type Facts,
  type Rules,
  type Table,
  type Terms,
} from "./talks";

const RULES: Rules = { kind: "open", min: 1_000, max: 60_000, years: [1, 5], gtdMax: 1, step: 100 };
const rnd = (seed: number, i: number) => {
  const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
function facts(seed: number): Facts {
  const club = (t: number): Club => ({
    t,
    name: `Team ${t}`,
    color: "#000",
    own: false,
    need: rnd(seed, t + 1),
    room: rnd(seed, t + 9),
    standing: 1 + Math.floor(rnd(seed, t + 17) * 3),
  });
  const n = Math.floor(rnd(seed, 40) * 5);
  return {
    seed,
    price: 3_000 + rnd(seed, 41) * 20_000,
    share: 0.45,
    form: rnd(seed, 42) * 2 - 1,
    age: 23 + Math.floor(rnd(seed, 43) * 12),
    hurt: rnd(seed, 44) < 0.2 ? 0.6 : 0,
    awards: 0,
    waited: 0,
    askedTrade: false,
    clubs: Array.from({ length: n }, (_, i) => club(i)),
    reserve: [club(20)],
  };
}
/** What a signed deal is worth to him: the money a year, a guaranteed share counting for some. */
const worth = (x: Terms) => x.perYear * (1 + 0.3 * (x.guaranteed / (x.years * x.perYear)));
const best = (t: Table) => [...t.offers].sort((a, b) => b.total - a.total)[0];

type Bot = (f: Facts) => Table;
const finish = (f: Facts, acts: Act[]): Table => {
  const t = talk(f, RULES, acts);
  if (t.signed) return t;
  const b = best(t);
  return talk(f, RULES, [...acts, b ? { do: "take", t: b.t } : { do: "minimum" }]);
};
const haggle = (f: Facts, ask: (o: Table["offers"][number]) => Terms): Table => {
  const acts: Act[] = [];
  for (let i = 0; i < 20; i++) {
    const o = talk(f, RULES, acts).offers.find((x) => !x.final);
    if (!o) break;
    acts.push({ do: "counter", t: o.t, terms: ask(o) });
  }
  return finish(f, acts);
};
const BOTS: Record<"sensible" | "high" | "first" | "waiter" | "agent", Bot> = {
  sensible: (f) => haggle(f, (o) => o.suggested),
  high: (f) =>
    haggle(f, (o) => ({
      years: 5,
      perYear: o.terms.perYear * 1.4,
      guaranteed: o.terms.perYear * 1.4 * 5,
    })),
  first: (f) => {
    const o = talk(f, RULES).offers[0];
    return finish(f, o ? [{ do: "take", t: o.t }] : []);
  },
  waiter: (f) => finish(f, [{ do: "wait" }, { do: "wait" }]),
  agent: (f) => finish(f, [{ do: "agent" }]),
};

describe("contract talks", () => {
  const seeds = Array.from({ length: 1500 }, (_, i) => i + 1);
  const got = Object.fromEntries(
    Object.entries(BOTS).map(([k, bot]) => [
      k,
      seeds.map((s) => worth(bot(facts(s)).signed!.terms) / facts(s).price),
    ]),
  ) as Record<keyof typeof BOTS, number[]>;
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const beats = (a: number[], b: number[]) =>
    a.filter((v, i) => v > b[i]! + 1e-9).length / a.length;

  it("is on in this branch", () => expect(TALKS.on).toBe(true));
  it("no single trick does best: each does worse on average than haggling sensibly", () => {
    for (const k of ["high", "first", "waiter"] as const)
      expect(mean(got[k])).toBeLessThan(mean(got.sensible) - 0.01);
  });
  it("and none is wrong every time", () => {
    for (const k of ["high", "waiter"] as const)
      expect(beats(got[k], got.sensible)).toBeGreaterThan(0.03);
    expect(beats(got.sensible, got.first)).toBeLessThan(0.95);
  });
  it("letting the agent do it is about as good and never loses an offer", () => {
    expect(mean(got.agent)).toBeGreaterThan(mean(got.first));
    for (const s of seeds.slice(0, 300))
      expect(talk(facts(s), RULES, [{ do: "agent" }]).signed !== undefined).toBe(
        facts(s).clubs.length > 0,
      );
  });
  it("same taps, same table", () => {
    const f = facts(7),
      acts: Act[] = [{ do: "wait" }, { do: "agent" }];
    expect(talk(f, RULES, acts)).toEqual(talk(structuredClone(f), RULES, structuredClone(acts)));
  });
  it("leverage shows in the money", () => {
    const club = (t: number): Club => ({
      t,
      name: `Team ${t}`,
      color: "#000",
      own: false,
      need: 0.6,
      room: 0.8,
      standing: 1,
    });
    const star: Facts = {
      ...facts(3),
      price: 20_000,
      form: 0.8,
      hurt: 0,
      awards: 2,
      clubs: [club(1), club(2), club(3)],
    };
    for (const o of talk(star, RULES).offers) expect(o.terms.perYear).toBeGreaterThan(20_000);
    const hurt: Facts = {
      ...facts(3),
      price: 20_000,
      form: 0,
      hurt: 0.6,
      awards: 0,
      clubs: [club(1)],
    };
    expect(talk(hurt, RULES).offers[0]!.terms.perYear).toBeLessThan(16_000);
  });
  it("a rookie deal is only signed", () => {
    const rookie: Rules = { ...RULES, kind: "rookie", years: [4, 4] };
    const f = { ...facts(3), clubs: facts(3).reserve!, price: 5_000 };
    const t = talk(f, rookie, [
      { do: "counter", t: 20, terms: { years: 4, perYear: 9_000, guaranteed: 0 } },
    ]);
    expect(t.offers[0]).toMatchObject({
      final: true,
      roundsLeft: 0,
      terms: { years: 4, perYear: 5_000 },
    });
    expect(t.ways).toEqual([]);
  });
  it("nobody calling is never a dead end, and a far ask reads risky", () => {
    const f = { ...facts(3), clubs: [] };
    expect(talk(f, RULES).ways).toEqual(["tryout", "minimum"]);
    expect(talk(f, RULES, [{ do: "minimum" }]).signed!.terms.perYear).toBe(1_000);
    const g = { ...facts(3), clubs: facts(3).reserve! };
    const t = talk(g, RULES),
      o = t.offers[0]!;
    expect(read(t, o.t, o.suggested)).toBe("fair");
    expect(read(t, o.t, { ...o.terms, perYear: o.terms.perYear * 1.4 })).toBe("risky");
  });
});

describe("a club at the most it may pay", () => {
  it("says so, never comes up by nothing and never walks over it", () => {
    const club = { t: 1, name: "A", color: "#000", own: false, need: 0.2, room: 0.2, standing: 2, most: 5049 };
    const facts = { seed: 3, price: 20000, share: 1, form: 0, age: 27, hurt: 0, awards: 0, waited: 0, askedTrade: false, clubs: [club] };
    const rules = { kind: "open" as const, min: 1000, max: 40000, years: [1, 4] as [number, number], gtdMax: 1, step: 100 };
    const before = talk(facts, rules).offers[0]!;
    expect(before.terms.perYear).toBe(5000);
    expect(before.firm).toBe(true);
    const after = talk(facts, rules, [{ do: "counter", t: 1, terms: { ...before.terms, perYear: 9000 } }]);
    expect(after.offers[0]!.terms.perYear).toBe(5000);
    expect(after.answer?.outcome).toBe("held");
    expect(after.answer?.say).toMatch(/all the rules/);
  });
});
