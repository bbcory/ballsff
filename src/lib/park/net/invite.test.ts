import { describe, expect, it } from "vitest";
import {
  cameByLink,
  cleanCode,
  dropInvite,
  inviteLink,
  inviteText,
  invited,
  KEPT_FOR,
  readInvite,
  resetInvite,
  takeInvite,
} from "./invite";
import { newCode } from "./room";

describe("the invitation", () => {
  it("a link carries the code and the game, and comes back as it went", () => {
    const code = newCode();
    for (const game of ["hoops", "foot"] as const) {
      const link = inviteLink(code, game);
      expect(link.startsWith("https://bbsports.app/rebuild?at=gameday&sport=")).toBe(true);
      expect(readInvite(new URL(link).search)).toEqual({ code, game });
      // The message has the link and the bare code both.
      expect(inviteText(code, game)).toContain(link);
      expect(inviteText(code, game).endsWith(code)).toBe(true);
    }
  });
  it("only five letters are a code", () => {
    expect(cleanCode(" abcde ")).toBe("ABCDE");
    for (const bad of ["ABCD", "ABCDEF", "AB1DE", "<b>AB", "", null, 5])
      expect(cleanCode(bad)).toBe("");
    expect(readInvite("?park=javascript:1")).toBeNull();
    expect(readInvite("?at=gameday")).toBeNull();
  });
  it("ONE ON ONE at the Cage against a friend has a link of its own: it opens basketball, and says it is that game", () => {
    const code = newCode(), link = inviteLink(code, "one");
    expect(link).toContain("sport=nba&pg=one");
    expect(readInvite(new URL(link).search)).toEqual({ code, game: "hoops", one: true });
    expect(readInvite(new URL(inviteLink(code, "hoops")).search)).toEqual({ code, game: "hoops" });
    expect(inviteText(code, "one")).toContain(link);
    expect(inviteText(code, "one").endsWith(code)).toBe(true);
  });
  it("TWO ON TWO together has a link of its own: it opens football, and says which of its two games", () => {
    const code = newCode(), link = inviteLink(code, "two");
    expect(link).toContain("sport=nfl&pg=two");
    expect(readInvite(new URL(link).search)).toEqual({ code, game: "foot", two: true });
    expect(readInvite(new URL(inviteLink(code, "foot")).search)).toEqual({ code, game: "foot" });
    expect(inviteText(code, "two")).toContain(link);
    expect(inviteText(code, "two").endsWith(code)).toBe(true);
  });
  it("is taken once, and only by the screen of its own game", () => {
    resetInvite("?park=QWERT&pg=foot");
    expect(invited()).toEqual({ code: "QWERT", game: "foot" });
    expect(takeInvite("hoops")).toBe("");
    expect(cameByLink()).toBe(false);
    expect(takeInvite("foot")).toBe("QWERT");
    expect(cameByLink()).toBe(true);
    expect(cameByLink()).toBe(false);
    expect(takeInvite("foot")).toBe("");
    expect(invited()).toBeNull();
    resetInvite("");
    expect(takeInvite("hoops")).toBe("");
    resetInvite("?park=QWERT");
    dropInvite();
    expect(invited()).toBeNull();
    expect(takeInvite("hoops")).toBe("");
  });
  it("is still there when the page is loaded anew for signing in, until it is used or given up", () => {
    const box = new Map<string, string>();
    const sessionStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
    const page = (search: string) => ({ location: { href: `https://bbsports.app/rebuild${search}`, search }, history: { state: null, replaceState: () => undefined }, sessionStorage });
    const g = globalThis as { window?: unknown };
    const before = g.window;
    try {
      for (const [game, pg] of [["foot", "foot"], ["foot", "two"], ["hoops", "one"]] as const) {
        g.window = page(`?park=QWERT&pg=${pg}`);
        resetInvite();
        const first = invited();
        g.window = page("?at=gameday");
        resetInvite();
        expect(invited()).toEqual(first);
        expect(takeInvite(game)).toBe("QWERT");
        resetInvite();
        expect(invited()).toBeNull();
      }
      g.window = page("?park=QWERT&pg=foot");
      resetInvite();
      dropInvite();
      g.window = page("");
      resetInvite();
      expect(invited()).toBeNull();
      // Not for ever.
      box.set("bb.park.invite", JSON.stringify({ q: "?park=QWERT&pg=foot", t: Date.now() - KEPT_FOR - 1 }));
      resetInvite();
      expect(invited()).toBeNull();
    } finally {
      g.window = before;
      resetInvite("");
    }
  });
  it("leaves the address the moment it is read, and nothing else of the address goes with it", () => {
    const went: string[] = [];
    const w = {
      location: {
        href: "https://bbsports.app/rebuild?at=gameday&sport=nfl&pg=foot&park=QWERT",
        search: "?at=gameday&sport=nfl&pg=foot&park=QWERT",
      },
      history: {
        state: null,
        replaceState: (_s: unknown, _t: string, to: string) => went.push(to),
      },
    };
    const g = globalThis as { window?: unknown };
    const before = g.window;
    g.window = w;
    try {
      resetInvite();
      expect(invited()).toEqual({ code: "QWERT", game: "foot" });
      expect(went).toEqual(["/rebuild?at=gameday&sport=nfl"]);
    } finally {
      g.window = before;
      resetInvite("");
    }
  });
});
