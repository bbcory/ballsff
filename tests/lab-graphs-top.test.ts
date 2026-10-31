import { describe, expect, it } from "vitest";
import { topGraphPoints, type GraphPoint } from "@/lib/lab-graphs";
const pt = (id: string, avg: number): GraphPoint => ({ id, name: id, pos: "WR", team: "X", x: 1, y: avg, avg, games: 3, weeks: [] });
const pts = Array.from({ length: 40 }, (_, i) => pt(`p${i}`, 40 - i));
describe("topGraphPoints", () => {
  it("keeps the top 30 by PPR per game", () => { const r = topGraphPoints(pts, 30); expect(r).toHaveLength(30); expect(r.at(-1)!.id).toBe("p29"); });
  it("pins a selected player outside the top with his rank", () => { const r = topGraphPoints(pts, 30, "p35"); expect(r).toHaveLength(31); expect(r.at(-1)).toMatchObject({ id: "p35", rank: 36 }); });
  it("0 shows everyone", () => expect(topGraphPoints(pts, 0)).toHaveLength(40));
});
