import { describe, expect, it } from "vitest";
import { KNOCKOUTS, koGround, readKo } from "./knockouts";

const land = (name: string, at: Parameters<typeof koGround>[1]) => {
  const g = koGround(name, at);
  const [l, f] = [KNOCKOUTS[name]!.go[0] * (g.flip ? -1 : 1) * g.far, KNOCKOUTS[name]!.go[1] * g.far];
  return { g, x: at.x + (-Math.cos(g.face) * l + Math.sin(g.face) * f) * at.tall, y: at.y + (Math.sin(g.face) * l + Math.cos(g.face) * f) * at.tall };
};
describe("knockout hits on the field", () => {
  it("reads the event", () => {
    expect(readKo("ko:koPinch:LB1:RB:S1:low")).toEqual({ name: "koPinch", by: "LB1", on: "RB", second: "S1" });
    expect(readKo("ko:koFlat:LB1:RB:-:high")?.second).toBeNull();
    expect(readKo("bighit:LB1:RB")).toBeNull();
  });
  it("turns the pair to where the hitter came from", () => {
    for (const name in KNOCKOUTS)
      for (const going of [0, 1, -2])
        for (const from of [-2.8, -1.2, -0.3, 0.3, 1.2, 2.8]) {
          const g = koGround(name, { going, from, x: 26, y: 5, los: 40, tall: 2.9 });
          const drawn = g.face + (g.flip ? 1 : -1) * KNOCKOUTS[name]!.from;
          expect(Math.cos(drawn - (going + from))).toBeCloseTo(1, 5);
        }
  });
  it("never lands him past the spot, over a goal line, out of bounds, or more than about two yards off", () => {
    for (const name in KNOCKOUTS)
      for (let a = 0; a < 24; a++)
        for (let b = -11; b < 12; b++)
          for (const [x, y, los] of [[26, 5, 40], [1, 3, 30], [52.4, 8, 60], [20, 1.5, 98], [30, -2, 3]] as const) {
            const p = land(name, { going: (a * Math.PI) / 12, from: (b * Math.PI) / 12, x, y, los, tall: 2.9 });
            expect(p.y - y).toBeLessThan(0.36);
            expect(p.y + los).toBeGreaterThan(0.79);
            expect(p.y + los).toBeLessThan(99.51);
            expect(p.x).toBeGreaterThan(0.79);
            expect(p.x).toBeLessThan(52.51);
            expect(Math.hypot(p.x - x, p.y - y)).toBeLessThan(2.3);
          }
  });
});
