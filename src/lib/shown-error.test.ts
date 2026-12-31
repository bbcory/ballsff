import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NOT_CONNECTED, NOT_LOADED, NOT_SAVED, REASONS, shownError, SIGNED_OUT } from "./shown-error";

const filled = (m: string) => m.replace(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g, (_, x: string) => (/error.*message|\.text\(\)/.test(x) ? 'violates row-level security policy for table "x"' : "12"));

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
  // A gap in a sentence is filled when it is thrown: a number here, or the database's own words where the gap is its message.
  return [...new Set([...found].map(filled))].sort();
}

describe("what a person reads when something fails", () => {
  it("database words, data blocks, codes and addresses are not shown", () => {
    for (const bad of [
      'duplicate key value violates unique constraint "picks_pkey"',
      'new row violates row-level security policy for table "rosters"',
      "Cannot read properties of undefined (reading 'map')",
      "value feed said HTTP 503",
      "SOME_NEW_CODE",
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
  it("a code with a fixed reason is said as that reason, in the card screens' own words", () => {
    const screens = readFileSync("src/lib/cards.functions.ts", "utf8");
    for (const [code, words] of Object.entries(REASONS)) {
      expect(shownError(code), code).toBe(words);
      const theirs = screens.match(new RegExp(`^  ${code}: "(.*)",\\r?$`, "m"))?.[1];
      // (The card screen's own line for this one tells a member to ask Lovable: a member isn't told that.)
      if (theirs && code !== "GIFTS_NOT_READY") expect(words, code).toBe(theirs);
    }
  });
  it("what was being done is still said, and reading is not called saving", () => {
    const db = 'violates row-level security policy for table "x"';
    expect(shownError(`Couldn't save the order: ${db}`)).toBe("Couldn't save the order. Try again.");
    expect(shownError(`Couldn't send to 4: ${db}. 2 sent before that.`)).toBe("Couldn't send to 4. Try again. 2 sent before that.");
    expect(shownError(`Couldn't read the ladder setting: ${db}`)).toBe(NOT_LOADED);
    expect(shownError(`Unable to load BB projections: ${db}`)).toBe(NOT_LOADED);
    expect(shownError("Gift packs are still being set up. Ask Lovable to apply pending database migrations.")).toBe("Gift packs aren't ready yet.");
    for (const m of ["BUFFER_API_KEY isn't set in Lovable Cloud secrets.", "PFF_API_KEY is not configured", 'Ask Lovable to "apply pending database migrations" first.']) expect(shownError(m), m).toBe("That isn't set up yet. Tell the site admin.");
    expect(shownError("Game not found.")).toBe("We couldn't find that game.");
    expect(shownError("That trade does not exist.")).toBe("That trade isn't there anymore.");
  });
  it("never leaves code words, over every message in the app", () => {
    const messages = all();
    expect(messages.length).toBeGreaterThan(1000);
    const changed = messages.map((m) => [m, shownError(m)] as const).filter(([a, b]) => a !== b);
    for (const [, b] of changed) expect(b).not.toMatch(/violates|\bundefined\b|[a-z]_[a-z]+_|https?:/);
    if (process.env["SHOWN_LIST"]) writeFileSync(process.env["SHOWN_LIST"], `${messages.length} messages, ${changed.length} change\n\nCHANGE\n${changed.map(([a, b]) => `${a}\n    -> ${b}`).join("\n")}\n\nSTAY\n${messages.filter((m) => shownError(m) === m).join("\n")}\n`);
  }, 120_000);
});
