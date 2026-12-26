import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isShowcase, SHOWCASE_NAMES, SHOWCASE_TEAM, SHOWCASE_USER_ID, showcaseTeams } from "../src/lib/showcase";
import { awardOnce } from "../src/lib/points.server";

describe("the promo videos' account", () => {
  it("names every team itself, once each", () => {
    for (const n of [4, 10, 12, 14, 20]) {
      const t = showcaseTeams(n, 2);
      expect(t).toHaveLength(n);
      expect(t[2]!.name).toBe(SHOWCASE_TEAM);
      expect(new Set(t.map((x) => x.name)).size).toBe(n);
      for (const x of t) expect(x.abbr).toMatch(/^[A-Z0-9]{1,4}$/);
    }
    expect(new Set(SHOWCASE_NAMES).size).toBe(SHOWCASE_NAMES.length);
  });
  it("earns nothing, and touches nothing to find that out", async () => {
    const db = new Proxy({}, { get: () => { throw new Error("no reads or writes"); } });
    expect(await awardOnce(db, SHOWCASE_USER_ID, 50, "x", "y", "z")).toBe(0);
    expect(isShowcase("someone-else")).toBe(false);
  });
  it("is signed in only by GitHub's own token, and the session is never printed", () => {
    const hook = readFileSync("src/routes/api/public/hooks/post-render.ts", "utf8");
    expect(hook.indexOf('b.action === "showcase"')).toBeGreaterThan(hook.indexOf("if (denied) return denied"));
    expect(hook).toMatch(/action === "showcase"[\s\S]{0,260}x-job-token[\s\S]{0,60}401/);
    for (const f of ["scripts/post-render/showcase.mjs", "scripts/post-render/look.mjs", "src/lib/showcase.server.ts"]) {
      for (const line of readFileSync(f, "utf8").split("\n")) if (/console\./.test(line)) expect(line).not.toMatch(/session|refresh|access_token/);
    }
  });
});
