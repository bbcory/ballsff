import { describe, expect, it } from "vitest";
import { act } from "../../core";
import type { CareerSave } from "../../contract";
import { talk, type Act } from "../../talks";
import { begin, step, testKit } from "./testkit";
import type { HoopsWorld } from "./state";
import { HOOP_TALKS } from "./talks";

const k = testKit();
HOOP_TALKS.on = true;
const talksOf = (s: CareerSave) => k.world.talks!(s.world, s.player);

/** Careers walked until a contract is up: every one there is to talk over, for a few men. */
function tables(want: number) {
  const out: CareerSave[] = [];
  for (let seed = 1; seed <= 12 && out.length < want; seed++) {
    let s = begin(k, { seed, up: 10 });
    for (let i = 0; i < 1500 && k.world.now(s.world, s.player).stage !== "retired"; i++) {
      if (talksOf(s)) {
        out.push(s);
        break;
      }
      s = step(k, s, { skip: true });
    }
  }
  return out;
}

describe("contract talks, basketball", () => {
  const found = tables(4);
  it("there is something to talk about, inside the league's rules", () => {
    expect(found.length).toBeGreaterThan(0);
    for (const s of found) {
      const at = talksOf(s)!;
      const t = talk(at.facts, at.rules, []);
      expect(t.offers.length).toBeGreaterThan(0);
      for (const o of t.offers) {
        expect(o.terms.perYear).toBeGreaterThanOrEqual(at.rules.min);
        expect(o.terms.perYear).toBeLessThanOrEqual(at.rules.max);
        expect(o.terms.years).toBeLessThanOrEqual(5);
      }
    }
  });
  it("his agent signs, and the deal on the roster is the one agreed", () => {
    for (const s of found) {
      const said = act(k, s, "p:talk", { option: JSON.stringify([{ do: "agent" }] satisfies Act[]) }).save;
      const at = talksOf(said)!;
      const deal = talk(at.facts, at.rules, at.acts).signed!;
      expect(deal).toBeDefined();
      const done = act(k, said, "p:talk-sign", {}).save;
      const w = done.world as HoopsWorld;
      expect(w.pro!.talk).toBeUndefined();
      const me = w.lg.players.find((x) => x.id === done.player.id)!;
      expect(me.c!.y).toContain(Math.round(deal.terms.perYear));
    }
  });
});
