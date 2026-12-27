import { describe, expect, it } from "vitest";
import { keepPasser, keptPasser } from "./passer";

describe("TWO ON TWO, who throws", () => {
  it("is nobody until he chooses, then stays, and rubbish is nobody", () => {
    const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(keptPasser(s)).toBeNull();
    keepPasser("old", s);
    expect(keptPasser(s)).toBe("old");
    m.set("bb.park.two.qb", "nobody");
    expect(keptPasser(s)).toBeNull();
  });
});
