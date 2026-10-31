import { describe, expect, it } from "vitest";
import { GRAPH_METRICS, graphPoints, graphSeries } from "../src/lib/lab-graphs";
import type { LabPlayer } from "../src/lib/lab";
import type { LabIntel } from "../src/lib/lab-boards";
const player = { id: "stable-id", name: "Receiver", pos: "WR", team: "BUF" } as LabPlayer;
const intel = { week: 5, lastWeek: 4, usage: { "stable-id": [
  { w: 1, tgt: 8, car: 0, ppr: 16, x: { xfp: 12 } },
  { w: 2, tgt: null, car: 0, ppr: 40, x: {} },
  { w: 4, tgt: 4, car: 0, ppr: 8, x: { xfp: 6 } },
  { w: 5, tgt: 99, car: 0, ppr: 99, x: { xfp: 99 } },
] }, extra: {} } as unknown as LabIntel;
const metric = (key: string) => { const m = GRAPH_METRICS.find((v) => v.key === key); if (!m) throw new Error(key); return m; };
describe("truthful interactive graph data", () => {
  it("pairs both axes on the same games and excludes the current incomplete week", () => {
    expect(graphPoints([player], intel, metric("targets"), "WR", 0, 2)).toMatchObject([{ id: "stable-id", x: 6, y: 12, games: 2, weeks: [1, 4] }]);
  });
  it("leaves missing weeks as gaps rather than invented zero targets", () => {
    expect(graphSeries(intel, player.id, metric("targets"), 0).map((p) => p.value)).toEqual([8, null, null, 4]);
  });
  it("uses calendar weeks for the last-three window, not the player's last three appearances", () => {
    expect(graphPoints([player], intel, metric("targets"), "WR", 3, 2)).toEqual([]);
  });
  it("never substitutes EPA or actual points when expected fantasy points are absent", () => {
    expect(graphPoints([player], intel, metric("expected"), "WR", 0, 2)).toMatchObject([{ x: 9, y: 12, games: 2 }]);
  });
  it("requires source records for separation, routes and red-zone metrics", () => {
    for (const key of ["separation", "routes", "redzone"]) expect(graphPoints([player], intel, metric(key), "WR", 0, 1)).toEqual([]);
  });
  it("keeps the sample filter and personal roster filter enforceable", () => {
    expect(graphPoints([player], intel, metric("targets"), "WR", 0, 3)).toEqual([]);
    expect(graphPoints([player], intel, metric("targets"), "WR", 0, 2, new Set(["other-id"]))).toEqual([]);
  });
});