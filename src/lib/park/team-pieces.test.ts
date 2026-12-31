import { describe, expect, it } from "vitest";
import { pieceWon, TEAM_PIECES } from "./team-pieces";

describe("team pieces", () => {
  it("is one per team, sixteen different names", () => {
    expect(TEAM_PIECES).toHaveLength(16);
    expect(new Set(TEAM_PIECES.map((p) => p.name)).size).toBe(16);
    expect(TEAM_PIECES.every((p) => /^#[0-9a-f]{6}$/i.test(p.c) && /^#[0-9a-f]{6}$/i.test(p.c2))).toBe(true);
  });
  it("is won by the first win only", () => {
    const t = TEAM_PIECES[0]!.team;
    expect(pieceWon(t, 1)?.team).toBe(t);
    expect(pieceWon(t, 2)).toBeUndefined();
  });
});
