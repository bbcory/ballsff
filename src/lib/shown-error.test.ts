import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_CONNECTED, NOT_SAVED, shownError, SIGNED_OUT } from "./shown-error";

/** Every message written in the app, as far as a reader of the source can find them. */
function all(): string[] {
  const found = new Set<string>();
  const walk = (d: string) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.tsx?$/.test(f.name) && !/\.test\.|shown-/.test(f.name)) {
        const s = readFileSync(p, "utf8");
        for (const m of s.matchAll(/(?:toast\.(?:error|warning)\(|throw new Error\(|set(?:Err|Error)\(|\berror:\s*|\bwhy:\s*)\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)) if (m[2]!.trim().length >= 3) found.add(m[2]!.trim());
      }
    }
  };
  walk("src");
  return [...found].sort();
}

describe("what a person reads when something fails", () => {
  it("database words, data blocks, codes and addresses are not shown", () => {
    for (const bad of [
      'duplicate key value violates unique constraint "picks_pkey"',
      'new row violates row-level security policy for table "rosters"',
      "Cannot read properties of undefined (reading 'map')",
      "value feed said HTTP 503",
      "NO_ACTIVE_SET",
      "JWT expired",
      "Request to https://api.example.com/x failed",
    ])
      expect(shownError(bad), bad).toBe(NOT_SAVED);
    expect(shownError("Failed to fetch")).toBe(NOT_CONNECTED);
    expect(shownError("Unauthorized: Invalid token")).toBe(SIGNED_OUT);
    expect(shownError('[\n  {\n    "code": "too_big",\n    "path": ["name"]\n  }\n]')).toMatch(/form/);
  });
  it("what was written for people goes through, and the written part of a mixed one stays", () => {
    for (const good of ["You can pin up to 3. Unpin one first.", "Your roster is full (15). Send someone down first.", "Couldn't copy. Write it down instead.", "SWID should look like {XXXXXXXX-XXXX-...}"]) expect(shownError(good), good).toBe(good);
    expect(shownError('violates constraint "x_y". Your changes are still here: tap Save to try again.')).toBe(`${NOT_SAVED} Your changes are still here: tap Save to try again.`);
  });
  it("never leaves code words, over every message in the app", () => {
    const messages = all();
    expect(messages.length).toBeGreaterThan(1000);
    const changed = messages.map((m) => [m, shownError(m)] as const).filter(([a, b]) => a !== b);
    for (const [, b] of changed) expect(b).not.toMatch(/violates|\bundefined\b|[a-z]_[a-z]+_|https?:/);
    if (process.env["SHOWN_LIST"]) writeFileSync(process.env["SHOWN_LIST"], `${messages.length} messages, ${changed.length} change\n\nCHANGE\n${changed.map(([a, b]) => `${a}\n    -> ${b}`).join("\n")}\n\nSTAY\n${messages.filter((m) => shownError(m) === m).join("\n")}\n`);
  });
});
