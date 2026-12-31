import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newSave } from "./league";
import type { NbaPack } from "./pack";
import { autoPlan, playValue } from "./rotation";
import { youthPlan, youthValue } from "./youth";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;

describe("a rebuilding basketball team plays its young men", () => {
  it("starts a man under 24 within three points of the veteran, not one further off", () => {
    const s = newSave(pack, { slot: 0, team: 3, seed: 5, start: "opening" });
    const list = s.players.filter((p) => p.t === 0).map((p) => ({ ...p, age: 26, fat: 0 }));
    const [vet, ...others] = autoPlan(list).ids.map((id) => list.find((p) => p.id === id)!);
    const kid = others[6]!;
    Object.assign(vet!, { age: 31, p: "PG", ovr: 90, want: 30 });
    Object.assign(kid, { age: 21, p: "PG", ovr: 87, want: 18 });
    expect(youthValue(list)(kid)).toBeGreaterThan(youthValue(list)(vet!));
    expect(autoPlan(list).min[kid.id]!).toBeLessThanOrEqual(autoPlan(list).min[vet!.id]!);
    expect(youthPlan(list).ids.slice(0, 5)).toContain(kid.id);
    expect(youthPlan(list).min[kid.id]!).toBeGreaterThanOrEqual(youthPlan(list).min[vet!.id]!);
    kid.ovr = 60;
    expect(youthValue(list)(kid)).toBe(playValue(kid));
  });
});
