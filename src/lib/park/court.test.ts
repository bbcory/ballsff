import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ownerOf } from "./court";
import { oneMan } from "./game/one";
import { PARK_TEAMS } from "./game/teams";

const sources = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? sources(join(dir, d.name)) : /\.tsx?$/.test(d.name) && !d.name.includes(".test.") ? [join(dir, d.name)] : []));

describe("one team, one name on its court", () => {
  it("every game names a team's court through ownerOf, never by hand", () => {
    const calls = sources("src/components").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/setParkCourt\(([^;]*)\)/g)].map((m) => ({ f, args: m[1]! })));
    const owned = calls.filter((c) => c.args.split(",").length > 2);
    expect(owned.length).toBeGreaterThanOrEqual(4);
    for (const c of owned) expect(c.args, c.f).toMatch(/,\s*ownerOf\(/);
  });

  it("one on one: every man met plays for one of the park's teams, and the court takes that team's name", () => {
    for (let n = 1; n <= 30; n++) {
      const team = oneMan(n).team;
      const real = PARK_TEAMS.find((t) => t.id === team.id);
      expect([ownerOf(team).name, ownerOf(team).ab], `man ${n}`).toEqual([real?.name ?? team.name, real?.ab ?? team.ab]);
    }
  });
});
