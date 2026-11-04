import { describe, expect, it } from "vitest";
import { LAB_TOOLS } from "../src/components/lab/lab-tools";
import { LAB_WORKSPACES, STANDALONE_TOOLS, workspaceForPath, workspaceTools } from "../src/components/lab/lab-workspaces";

describe("unified Lab tool access", () => {
  it("keeps every tool reachable exactly once through a workspace or standalone entry", () => {
    const keys = [...LAB_WORKSPACES.flatMap((w) => workspaceTools(w).map((t) => t.key)), ...STANDALONE_TOOLS.map((t) => t.key)];
    expect(keys.sort()).toEqual(LAB_TOOLS.map((t) => t.key).sort());
    expect(new Set(keys).size).toBe(keys.length);
  });
  it("groups recorded changes and forecasts without changing their existing URLs", () => {
    expect(["/lab/trends", "/lab/risers", "/lab/breakouts", "/lab/trade-targets"].map((p) => workspaceForPath(p)?.key)).toEqual(["discovery", "discovery", "discovery", "discovery"]);
    expect(workspaceForPath("/lab/byes")?.key).toBe("schedule");
    expect(workspaceForPath("/lab/boom-bust")?.key).toBe("outcomes");
    expect(workspaceForPath("/lab/kickers")?.key).toBe("streaming");
    expect(workspaceForPath("/lab/weather")?.key).toBe("matchups");
    expect(workspaceForPath("/lab/leaders")?.key).toBe("rankings");
  });
});