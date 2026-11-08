import { describe, expect, it } from "vitest";
import { STORE_LIMITS, STORE_LISTING, STORE_PANELS, STORE_SIZES, fitCover, listingOverruns, panelLayout, storeFileName, wrapLines } from "../src/lib/store-kit";

describe("store kit layout", () => {
  it("keeps the phone frame inside every App Store size", () => {
    for (const size of STORE_SIZES) {
      const L = panelLayout(size);
      expect(L.frame.x).toBeGreaterThan(0);
      expect(L.frame.x + L.frame.w).toBeLessThanOrEqual(size.w);
      expect(L.frame.y).toBeGreaterThan(L.sub.y);
      // The phone runs off the bottom on purpose (classic store look) but the screen must start well inside.
      expect(L.screen.y).toBeLessThan(size.h * 0.4);
      expect(L.screen.w).toBe(L.frame.w - L.frame.border * 2);
    }
  });

  it("cover-fits a phone screenshot with no gaps and the status bar kept", () => {
    const fit = fitCover({ w: 1179, h: 2556 }, { w: 1000, h: 2166 });
    expect(fit.y).toBe(0);
    expect(fit.w).toBeGreaterThanOrEqual(1000);
    expect(fit.h).toBeGreaterThanOrEqual(2166);
    const wide = fitCover({ w: 2000, h: 1000 }, { w: 100, h: 200 });
    expect(wide.h).toBe(200);
    expect(wide.x).toBeLessThan(0);
  });

  it("wraps by measured width and caps the line count", () => {
    const measure = (s: string) => s.length * 10;
    expect(wrapLines("Ask the Big Baller", 100, measure, 2)).toEqual(["Ask the", "Big Baller"]);
    const capped = wrapLines("one two three four five six seven", 90, measure, 2);
    expect(capped).toHaveLength(2);
    expect(capped[1].endsWith("…")).toBe(true);
    expect(wrapLines("supercalifragilistic", 50, measure)).toEqual(["supercalifragilistic"]);
  });

  it("names files in upload order", () => {
    expect(storeFileName(STORE_PANELS[0], STORE_SIZES[0], 0)).toBe("bb-sports-iphone69-01-baller.png");
  });
});

describe("store listing", () => {
  it("leads with the Big Baller and keeps ids unique", () => {
    expect(STORE_PANELS[0].id).toBe("baller");
    expect(new Set(STORE_PANELS.map((p) => p.id)).size).toBe(STORE_PANELS.length);
    expect(STORE_PANELS.length).toBeLessThanOrEqual(10);
  });

  it("fits every App Store Connect field limit", () => {
    expect(listingOverruns()).toEqual([]);
    expect(STORE_LISTING.name.length).toBeLessThanOrEqual(STORE_LIMITS.name);
    expect(STORE_LISTING.subtitle.length).toBeLessThanOrEqual(STORE_LIMITS.subtitle);
    expect(STORE_LISTING.promo.length).toBeLessThanOrEqual(STORE_LIMITS.promo);
    expect(STORE_LISTING.keywords.length).toBeLessThanOrEqual(STORE_LIMITS.keywords);
  });

  it("keywords are comma-separated with no spaces or name words", () => {
    expect(STORE_LISTING.keywords).not.toMatch(/, | ,/);
    for (const w of ["sports", "fantasy"]) expect(STORE_LISTING.keywords.split(",")).not.toContain(w);
  });

  it("never uses betting language", () => {
    const all = `${STORE_LISTING.description} ${STORE_LISTING.promo} ${STORE_LISTING.whatsNew} ${STORE_PANELS.map((p) => p.sub).join(" ")}`.toLowerCase();
    for (const bad of ["bet", "bets", "betting", "wager", "parlay", "spread", "cash", "casino", "gamble", "gambling"]) expect(all).not.toMatch(new RegExp(`\\b${bad}\\b`));
  });
});
