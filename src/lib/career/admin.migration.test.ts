/** Reads the migration as text. It does not run it: row security itself is only proven on a real database. */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0303_career_admin.sql", "utf8").replace(/^--(?!>).*$/gm, "");
const all = sql.split("--> statement-breakpoint").map((s) => s.trim());

describe("the career admin tables", () => {
  it("adds two tables and changes nothing else", () => {
    expect(all.filter((s) => s.startsWith("CREATE TABLE")).length).toBe(2);
    for (const s of all) expect(s).toMatch(/career_(builds|admin_actions)/);
  });
  it("can run twice", () => {
    for (const s of all.filter((s) => /^CREATE (UNIQUE )?(TABLE|INDEX)/.test(s))) expect(s).toContain("IF NOT EXISTS");
    all.forEach((s, i) => s.startsWith("CREATE POLICY") && expect(all[i - 1]).toMatch(/^DROP POLICY IF EXISTS/));
  });
  it("has row security on, people read only their own, and only the server writes", () => {
    expect(all.filter((s) => s.includes("ENABLE ROW LEVEL SECURITY")).length).toBe(2);
    const policies = all.filter((s) => s.startsWith("CREATE POLICY"));
    expect(policies.length).toBe(2);
    for (const p of policies) expect(p).toContain("FOR SELECT TO authenticated USING (auth.uid() = user_id)");
    for (const g of all.filter((s) => s.startsWith("GRANT"))) expect(g).toMatch(/^GRANT (SELECT ON \S+ TO authenticated|ALL ON \S+ TO service_role);$/);
    expect(all.filter((s) => /^REVOKE ALL .* FROM anon, authenticated;$/.test(s)).length).toBe(2);
  });
});
