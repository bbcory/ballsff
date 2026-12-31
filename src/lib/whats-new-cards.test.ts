import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardsFor, onFrontPage, UPDATE_CARDS } from "./whats-new-cards";

const cards = { id: "next-11", cards: [{ title: "One", line: "A line.", picture: "/whats-new/one.jpg" }] };
const at = { arcade: true, cards, seen: null, played: true, path: "/" };

describe("what's new cards", () => {
  it("shows once per update, to somebody who has played, in the new look", () => {
    expect(cardsFor(at)).toBe("show");
    expect(cardsFor({ ...at, seen: "next-10" })).toBe("show");
    expect(cardsFor({ ...at, seen: "next-11" })).toBe("no");
    expect(cardsFor({ ...at, arcade: false })).toBe("no");
    expect(cardsFor({ ...at, cards: null })).toBe("no");
  });
  it("says nothing to somebody who hasn't played yet", () => {
    expect(cardsFor({ ...at, played: false })).toBe("newcomer");
  });
  it("never over a draft or a game", () => {
    for (const p of ["/", "/rebuild", "/rebuild/"]) expect(onFrontPage(p), p).toBe(true);
    for (const p of ["/rebuild/0", "/rebuild/online", "/games/career", "/games/play", "/games/room/x", "/draft/x", "/live/x", "/park"]) expect(cardsFor({ ...at, path: p }), p).toBe("no");
  });
  it("this update's cards are three at most, short, with their pictures here", () => {
    for (const c of UPDATE_CARDS?.cards ?? []) {
      expect(existsSync(`public${c.picture}`), c.picture).toBe(true);
      expect(c.title.length).toBeLessThanOrEqual(28);
      expect(c.line.length).toBeLessThanOrEqual(90);
    }
    expect(UPDATE_CARDS?.cards.length ?? 0).toBeLessThanOrEqual(3);
  });
});
