import { describe, expect, it } from "vitest";
import { anchorsFromAdp, overallValueOrder } from "@/lib/overall-board";

describe("overall board market anchors", () => {
  it("pulls a points-leading QB down toward where QBs are drafted", () => {
    const items = [
      { id: "qb", position: "QB", points: 30 }, { id: "qb2", position: "QB", points: 10 },
      ...Array.from({ length: 6 }, (_, i) => ({ id: `rb${i}`, position: "RB", points: 22 - i })),
    ];
    const plain = overallValueOrder(items).map((x) => x.id);
    expect(plain[0]).toBe("qb");
    const anchors = anchorsFromAdp([...Array.from({ length: 6 }, () => ({ position: "RB", adp: 1 })), { position: "QB", adp: 50 }, { position: "QB", adp: 60 }]);
    expect(anchors.QB).toEqual([7, 8]);
    const ranked = overallValueOrder(items, anchors).map((x) => x.id);
    expect(ranked.indexOf("qb")).toBeGreaterThanOrEqual(3);
  });
});
