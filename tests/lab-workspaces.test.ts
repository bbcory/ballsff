import { describe, expect, it } from "vitest";
import { LAB_TOOLS } from "../src/components/lab/lab-tools";
import { LAB_WORKSPACES, STANDALONE_TOOLS, workspaceForPath, workspaceTools } from "../src/components/lab/lab-workspaces";

describe("unified Lab tool access", () => {
  it("keeps every tool reachable exactly once through a workspace or standalone entry", () => {
    const keys = [...LAB_WORKSPACES.flatMap((w) => workspaceTools(w).map((t) => t.key)), ...STANDALONE_TOOLS.map((t) => t.key)];
    expect(keys.sort()).toEqual(LAB_TOOLS.map((t) => t.key).sort());
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("sorts tools by the decision they help with, keeping their URLs", () => {
    expect(["/lab/start-sit", "/lab/rankings", "/lab/range"].map((p) => workspaceForPath(p)?.key)).toEqual(["week", "week", "week"]);
    expect(["/lab/waivers", "/lab/risers", "/lab/kickers"].map((p) => workspaceForPath(p)?.key)).toEqual(["pickups", "pickups", "pickups"]);
    expect(workspaceForPath("/lab/trade-targets")?.key).toBe("trades");
    expect(workspaceForPath("/lab/byes")?.key).toBe("longterm");
    expect(workspaceForPath("/lab/weather")?.key).toBe("matchups");
    expect(workspaceForPath("/lab/leaders")?.key).toBe("stats");
  });
  it("leaves no tool outside a section", () => {
    expect(STANDALONE_TOOLS).toEqual([]);
  });
});
