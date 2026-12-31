import { describe, expect, it } from "vitest";
import { talk, type Facts, type Rules } from "./talks";

const club = (t: number) => ({ t, name: `Club ${t}`, color: "#000", own: false, need: 0.6, room: 0.5, standing: 1 });
const rules: Rules = { kind: "open", min: 1000, max: 60000, years: [1, 5], gtdMax: 0.9, step: 100 };
const facts = (seed: number, scout?: "close" | "rough"): Facts => ({ seed, price: 20000, share: 0.5, form: 0, age: 27, hurt: 0, awards: 0, waited: 0, askedTrade: false, clubs: [club(1), club(2)], ...(scout ? { scout } : {}) });
const said = (s: string) => Number(/\$([\d.]+)M/.exec(s)?.[1] ?? 0) * 1000;

describe("what the agent has heard", () => {
  it("is silent without him, and never touches an offer", () => {
    expect(talk(facts(1), rules).offers[0]!.heard).toBeUndefined();
    expect(talk(facts(1, "close"), rules).offers.map((o) => o.terms)).toEqual(talk(facts(1), rules).offers.map((o) => o.terms));
  });
  it("from the honest one, asking what he names is near enough to be heard out", () => {
    let near = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const o = talk(facts(seed, "close"), rules).offers[0]!;
      const at = said(o.heard!);
      if (!at) continue;
      const out = talk(facts(seed, "close"), rules, [{ do: "counter", t: o.t, terms: { ...o.terms, perYear: at } }]);
      expect(out.answer!.outcome, o.heard).not.toBe("pulled");
      if (out.answer!.outcome !== "held") near++;
    }
    expect(near).toBeGreaterThan(20);
  });
});
