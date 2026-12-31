/**
 * Nobody loses coins or clothes by an update: what an older build left on the phone, written out here as it was stored, still opens. A change to
 * how any of it is kept has to keep these passing (add the new shape below, never rewrite an old one).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { myFits, myOutfit, sameOutfit } from "@/components/park/clothes/mine";
import { outfitText } from "@/components/park/clothes/wear";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { beat, best } from "../../../scripts/city/best";
import { keptCut } from "../../../scripts/city/keep-cut";
import { buy, didToday, purse } from "./coins";
import { todayIn } from "./today";

const phone = (had: Record<string, string>) => {
  const m = new Map(Object.entries(had));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
afterEach(() => vi.unstubAllGlobals());

describe("an older store on the phone opens", () => {
  const day = new Date(2027, 0, 5, 12);

  it("coins as first kept, before anybody was counted or anything was bought (3159acd7b)", () => {
    const p = phone({ "bb.city.coins": '{"coins":205,"day":20818,"did":["saw:lou"],"won":false}' });
    expect(purse(day, p)).toMatchObject({ coins: 205, owned: [], met: [] });
    expect(buy({ id: "drip1-cap", name: "Drop cap", set: { hat: "cap" } }, 90, day, p)).toBe("bought");
    expect(purse(day, p).coins).toBe(115);
  });
  it("coins with things bought (ec14241d4): the things stay, a day's pay adds to them", () => {
    const p = phone({ "bb.city.coins": '{"coins":40,"day":1,"did":[],"won":false,"met":[],"owned":[{"id":"shoe:All white","name":"All white","set":{"shoes":"court","shoe":"#f4f4f2"}}]}' });
    didToday(todayIn(day).things[0].id, false, day, p);
    expect(purse(day, p)).toMatchObject({ coins: 50, owned: [{ id: "shoe:All white" }] });
  });
  it("what he wears, his put-away fits, his bests and his kept cut", () => {
    const him = SQUAD_NOW["you"]!;
    const p = phone({ "bb-park-outfit": outfitText(him), "bb-park-fits": JSON.stringify([{ name: "Friday", outfit: outfitText(him) }, null, null]), "bb.city.best": '{"catch":4}', "bb-city-cut": "null" });
    vi.stubGlobal("window", { localStorage: p });
    expect(sameOutfit(myOutfit(), him)).toBe(true);
    expect(myFits()[0]?.name).toBe("Friday");
    expect(best("catch", p)).toBe(4);
    expect(best("board", p)).toBe(0);
    expect(beat("board", 3, p)).toBe(true);
    expect(best("catch", p)).toBe(4);
    expect(keptCut(p)).toBeNull();
  });
});
