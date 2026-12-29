import { afterEach, describe, expect, it, vi } from "vitest";
import { arcadeFor, arcadeGate, arcadeOn, isTestHost, setArcade } from "./arcade";

function at(hostname: string, search = "", kept: Record<string, string> = {}) {
  const m = new Map(Object.entries(kept));
  const localStorage = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  vi.stubGlobal("window", { location: { hostname, search }, localStorage });
  return m;
}
afterEach(() => vi.unstubAllGlobals());
const APPS = ["ballsff.lovable.app", "id-preview--abc.lovable.app", "bbsports.com", "192.168.1.5.evil.com", "localhost.evil.com"];

describe("who can have the arcade look", () => {
  it("nobody by default, and never by a link or by the old setting", () => {
    for (const h of APPS) {
      at(h);
      expect(arcadeOn(), h).toBe(false);
      at(h, "?arcade=1", { "bb-arcade": "1" });
      expect(arcadeOn(), h).toBe(false);
    }
  });
  it("the site admin, only once they turn it on", () => {
    at(APPS[0]!);
    arcadeFor(true);
    expect(arcadeOn()).toBe(false);
    setArcade(true);
    expect(arcadeOn()).toBe(true);
    setArcade(false);
    expect(arcadeOn()).toBe(false);
  });
  it("signing out, or somebody else signing in, takes it away and forgets the choice", () => {
    const m = at(APPS[0]!, "", { "bb-arcade": "1", "bb-arcade-admin": "1" });
    expect(arcadeOn()).toBe(true);
    arcadeFor(false);
    expect(arcadeOn()).toBe(false);
    expect(m.size).toBe(0);
    arcadeFor(true);
    expect(arcadeOn()).toBe(false);
  });
  it("an account that is slow to load only locks it; the choice is there again when it has", () => {
    at(APPS[0]!, "", { "bb-arcade": "1", "bb-arcade-admin": "1" });
    arcadeFor(false, false);
    expect(arcadeOn()).toBe(false);
    arcadeFor(true);
    expect(arcadeOn()).toBe(true);
  });
  it("test pages on this PC and the home Wi-Fi still go by the link", () => {
    for (const h of ["localhost", "127.0.0.1", "192.168.1.235"]) {
      expect(isTestHost(h)).toBe(true);
      at(h, "?arcade=1");
      expect(arcadeOn()).toBe(true);
      at(h, "?arcade=0", { "bb-arcade": "1" });
      expect(arcadeOn()).toBe(false);
      const m = at(h, "", { "bb-arcade": "1" });
      arcadeFor(false);
      expect(m.get("bb-arcade")).toBe("1");
    }
    for (const h of APPS) expect(isTestHost(h), h).toBe(false);
  });
});

describe("a tester (the same rule as the admin: `isBeta`)", () => {
  it("off until turned on; then on; taken off the list it goes, is forgotten and the page loads again, once", () => {
    const m = at(APPS[0]!);
    expect(arcadeGate(true, true)).toBe(false);
    expect(arcadeOn()).toBe(false);
    setArcade(true);
    expect(arcadeGate(true, true)).toBe(false);
    expect(arcadeOn()).toBe(true);
    expect(arcadeGate(false, true)).toBe(true);
    expect(arcadeOn()).toBe(false);
    expect(m.size).toBe(0);
    expect(arcadeGate(false, true)).toBe(false);
    arcadeGate(true, true);
    expect(arcadeOn()).toBe(false);
  });
  it("no connection: locked, never forgotten, no reload", () => {
    at(APPS[0]!, "", { "bb-arcade": "1", "bb-arcade-admin": "1" });
    expect(arcadeGate(false, false)).toBe(false);
    expect(arcadeOn()).toBe(false);
    arcadeGate(true, true);
    expect(arcadeOn()).toBe(true);
  });
  it("a visitor or an ordinary account gets nothing, and nothing is loaded again", () => {
    at(APPS[0]!, "?arcade=1", { "bb-arcade": "1" });
    expect(arcadeGate(false, true)).toBe(false);
    expect(arcadeOn()).toBe(false);
  });
});
