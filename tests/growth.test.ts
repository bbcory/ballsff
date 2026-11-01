import { describe, expect, it } from "vitest";
import { gameShareUrl, guestScoring, safeReturnPath } from "../src/lib/growth";

describe("public growth boundaries", () => {
  it("guest presets do not replace a league's scoring", () => {
    expect(guestScoring("tep")).toEqual({ rec: 1, tePrem: 0.5, passTd: 4, superflex: false, teams: 12 });
    expect(guestScoring({ tePrem: 2 })).toEqual(guestScoring("ppr"));
  });
  it("preserves internal invitations through login but refuses external redirects", () => {
    expect(safeReturnPath("/join?code=ABCD")).toBe("/join?code=ABCD");
    for (const path of ["//evil.test", "https://evil.test", "/\\evil.test", "/%2f/evil.test", "/api/public/hooks/refresh-live", "/login"]) expect(safeReturnPath(path)).toBeNull();
  });
  it("shares the precise sport and competition without account or invite state", () => {
    expect(gameShareUrl("ncaaf", "123", "fcs")).toBe("https://bbsports.app/live/123?sport=ncaaf&competition=fcs");
  });
});