import { describe, expect, it } from "vitest";
import {
  contactAllowed,
  validIntroduction,
  visibleSocial,
  sameGame,
  WATCH_MINUTES,
} from "../src/lib/social-rules";
describe("social privacy and requests", () => {
  it("mutual friends message immediately", () => {
    expect(contactAllowed(true, false, false, false)).toBe(true);
  });
  it("nonfriends require recipient acceptance", () => {
    expect(contactAllowed(false, false, false, false)).toBe(false);
    expect(contactAllowed(false, false, true, false)).toBe(true);
  });
  it("blocking overrides friendship and acceptance", () => {
    expect(contactAllowed(true, true, true, true)).toBe(false);
  });
  it("limits a request to one nonempty 500-character introduction", () => {
    expect(validIntroduction("a".repeat(500))).toBe(true);
    expect(validIntroduction("a".repeat(501))).toBe(false);
    expect(validIntroduction("   ")).toBe(false);
  });
  it("friends-only activity requires mutual friendship", () => {
    expect(visibleSocial("friends", false, false)).toBe(false);
    expect(visibleSocial("friends", false, true)).toBe(true);
  });
  it("blocks override public visibility", () => {
    expect(visibleSocial("public", false, true, true)).toBe(false);
    expect(visibleSocial("private", false, true)).toBe(false);
  });
  it("watching expires after fifteen minutes", () => expect(WATCH_MINUTES).toBe(15));
  it("conversation scopes include sport and competition", () => {
    const game = { sport: "soccer", competition: "eng.1", gameId: "123" };
    expect(sameGame(game, { ...game })).toBe(true);
    expect(sameGame(game, { ...game, competition: "esp.1" })).toBe(false);
    expect(sameGame(game, { ...game, sport: "nba" })).toBe(false);
  });
});
