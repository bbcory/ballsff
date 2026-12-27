import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOWN, TOWN_FRAME, TOWN_KEY, TOWN_PAGE, ownCode, townOn } from "./town";

describe("the town as a screen of the game", () => {
  it("is off, and has no door without the arcade look", () => {
    expect(TOWN.on).toBe(false);
    expect(townOn(true)).toBe(false);
    expect(townOn(false)).toBe(false);
    TOWN.on = true;
    try {
      expect(townOn(true)).toBe(true);
      expect(townOn(false)).toBe(false);
    } finally {
      TOWN.on = false;
    }
  });
  it("runs only the app's own code", () => {
    const page = "https://bbsports.app/park-town.html";
    expect(ownCode("/assets/boot-1a2b.js", page)).toBe(true);
    expect(ownCode("https://bbsports.app/assets/boot-1a2b.js", page)).toBe(true);
    expect(ownCode("https://elsewhere.example/x.js", page)).toBe(false);
    expect(ownCode("//elsewhere.example/x.js", page)).toBe(false);
    expect(ownCode("data:text/javascript,1", page)).toBe(false);
    expect(ownCode("", page)).toBe(false);
    expect(ownCode(undefined, page)).toBe(false);
  });
  it("the page takes its code from Park's screen only, never from its own address", () => {
    const html = readFileSync(`public${TOWN_PAGE}`, "utf8");
    expect(html).toContain(`parent.${TOWN_KEY}`);
    expect(html).toContain(`"${TOWN_FRAME}"`);
    expect(html).not.toMatch(/location\.(search|hash)/);
    expect(html).toContain('<canvas id="c">');
  });
});
