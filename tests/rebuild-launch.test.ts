/** Where the Rebuild launch pop-up may appear (Dec 21, 2026). */
import { describe, expect, it } from "vitest";
import { rebuildLaunchShowsOn } from "@/components/launch/rebuild-launch";

describe("Rebuild launch pop-up", () => {
  it("shows on ordinary screens and the Games front page", () => {
    for (const p of ["/live", "/games", "/lab", "/status", "/scores", "/"]) expect(rebuildLaunchShowsOn(p), p).toBe(true);
  });
  it("never interrupts a game, Cards (its own launch), Rebuild itself, a draft or sign-in", () => {
    for (const p of ["/games/nba/grid", "/games/play", "/games/room/abc", "/games/duel/x", "/cards", "/cards/packs", "/rebuild", "/rebuild/0", "/rebuild/online", "/draft", "/login", "/start"])
      expect(rebuildLaunchShowsOn(p), p).toBe(false);
  });
});
