import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOWN, TOWN_FRAME, TOWN_KEY, TOWN_PAGE, ownCode, townOn } from "./town";

describe("the town as a screen of the game", () => {
  it("has its door only with the arcade look, and only with its own switch on", () => {
    expect(TOWN.on).toBe(true);
    expect(townOn(true)).toBe(true);
    expect(townOn(false)).toBe(false);
    TOWN.on = false;
    try {
      expect(townOn(true)).toBe(false);
    } finally {
      TOWN.on = true;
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
