import { describe, expect, it } from "vitest";
import { playerInitials, playerPhotoSources } from "../src/lib/player-photo";

describe("Creator player identity", () => {
  it("prefers a stable ESPN portrait over a broken stored image", () => {
    expect(playerPhotoSources({ espnId: "4432138", headshot: "https://broken.example/photo.png" })[0]).toBe("https://a.espncdn.com/i/headshots/nfl/players/full/4432138.png");
  });
  it("resolves a missing photo from ESPN ID and never treats internal IDs as ESPN IDs", () => {
    expect(playerPhotoSources({ espnId: "4432138", headshot: null })).toHaveLength(2);
    expect(playerPhotoSources({ espnId: "internal-uuid", headshot: null })).toEqual([]);
  });
  it("uses a team mark for defenses, without fabricating a player portrait", () => {
    expect(playerPhotoSources({ pos: "DEF", team: "BUF", espnId: "1" })).toEqual(["https://a.espncdn.com/i/teamlogos/nfl/500/buf.png"]);
    expect(playerInitials("Malik Nabers")).toBe("MN");
  });
});