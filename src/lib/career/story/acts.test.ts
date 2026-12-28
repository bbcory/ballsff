import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ACTS, told } from "./acts";

/** Every answer any scene of either sport offers, as written. */
async function answers() {
  const files = ["src/lib/career/story", "src/lib/career/nba/world", "src/lib/career/nfl/world"].flatMap((d) =>
    readdirSync(d).filter((f) => /^(chapter-|scenes).*\.ts$/.test(f) && !f.includes(".test.")).map((f) => join(process.cwd(), d, f)),
  );
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (!v || typeof v !== "object") return;
    const c = (v as { choices?: unknown }).choices;
    if (Array.isArray(c)) for (const x of c as { t?: unknown }[]) if (typeof x.t === "string") out.add(x.t);
    Object.values(v).forEach(walk);
  };
  for (const f of files) Object.values((await import(/* @vite-ignore */ f)) as object).forEach(walk);
  return out;
}

describe("answers that are something he does", () => {
  it("each still finds its answer", async () => {
    const all = await answers();
    expect(all.size).toBeGreaterThan(900);
    expect([...ACTS].filter((t) => !all.has(t))).toEqual([]);
  });
  it("are never words in quotes", () => {
    expect([...ACTS].filter((t) => t.startsWith('"'))).toEqual([]);
  });
  it("are told as what he did", () => {
    expect(told("Keep it", "Keep it")).toBe("You keep it.");
    expect(told("Make {hsCoach} come sit next to you", "Make Coach Amos come sit next to you")).toBe("You make Coach Amos come sit next to you.");
    expect(told("Be all the way honest", "Be all the way honest")).toBe("You're all the way honest.");
  });
});
