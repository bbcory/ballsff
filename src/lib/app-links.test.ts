import { describe, expect, it } from "vitest";
import { inviteCodeFrom, inviteLink, shareLink } from "./app-links";

describe("share links", () => {
  it("always use the public bbsports.app address", () => {
    expect(shareLink("/live/123?sport=nfl")).toBe("https://bbsports.app/live/123?sport=nfl");
    expect(shareLink("lab")).toBe("https://bbsports.app/lab");
  });
  it("invite links carry a clean code", () => {
    expect(inviteLink(" ab12cd ")).toBe("https://bbsports.app/join?code=AB12CD");
  });
  it("reads the code back out of a join path", () => {
    expect(inviteCodeFrom("/join?code=ab12cd")).toBe("AB12CD");
    expect(inviteCodeFrom("/lab?code=AB12CD")).toBeNull();
    expect(inviteCodeFrom("/join?code=<x>")).toBeNull();
    expect(inviteCodeFrom(null)).toBeNull();
  });
});
