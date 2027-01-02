import { describe, expect, it, vi } from "vitest";
import { STREET_VOICES } from "@/lib/city/says";
import { TALK } from "@/lib/city/talk-words";
import { around, faceBox, inView, kindOf, place, sized, split, strayed } from "./speech";

/** Every sentence anybody on the street has. */
const said = new Set<string>();
const walk = (v: unknown, key = "") => {
  if (typeof v === "string") (v.includes(" ") && !["id", "name", "at"].includes(key) ? said.add(v) : 0);
  else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, Array.isArray(v) ? key : k);
};
walk(STREET_VOICES);
walk(TALK);

describe("the street's bubbles", () => {
  // (Three lines at 390 wide hold 72 letters of the City's lettering: measured in a browser, all 351 bubbles.)
  it("never has more than three short lines in one", () => {
    expect(said.size).toBeGreaterThan(300);
    for (const s of said) for (const part of split(s)) expect(part.length, part).toBeLessThanOrEqual(74);
  });
  it("knows a question, a shout and a whisper", () => {
    expect([kindOf("You in?"), kindOf("Heads!"), kindOf("Psst. Over here."), kindOf("Sit.")]).toEqual(["ask", "shout", "whisper", "say"]);
  });
});

describe("a bubble, him and whoever says it", () => {
  const lies = (p: { x: number; y: number }, w: number, h: number, [l, t, r, b]: readonly [number, number, number, number]) => p.x < r && p.x + w > l && p.y < b && p.y + h > t;
  it("lies on none of him, wherever the speaker stands", () => {
    const him = around([196, 330], [196, 640]), [w, h] = [200, 66];
    for (const mx of [30, 130, 196, 260, 370])
      for (const my of [300, 380, 470, 560]) {
        const p = place({ mouth: [mx, my], head: my - 24, signs: 0, w, h, W: 393, H: 852, no: [...him, faceBox([mx, my], my - 24)] });
        expect(lies(p, w, h, him[0]!), `${mx},${my}`).toBe(false);
      }
  });
  it("keeps the small mark off the speaker's own face", () => {
    for (const [mx, my, top] of [[90, 420, 370], [300, 500, 440], [200, 260, 230]] as const) {
      const face = faceBox([mx, my], top);
      const p = place({ mouth: [mx, my], head: top, signs: top - 60, w: 58, h: 40, W: 393, H: 852, no: [...around([196, 520], [196, 760]), face] });
      expect(lies(p, 58, 40, face), `${mx},${my}`).toBe(false);
    }
  });
});

describe("a bubble only for who is in the picture", () => {
  it("not at the very edge or past it", () => {
    expect(inView([196, 300], 393, 852)).toBe(true);
    for (const at of [[4, 300], [390, 300], [-20, 300], [196, -5], [196, 848]] as const) expect(inView(at, 393, 852)).toBe(false);
  });
});

describe("a bubble's paper", () => {
  it("is told the words' room again when it changes, and never while they are not shown", () => {
    let told: () => void = () => undefined;
    vi.stubGlobal("ResizeObserver", class {
      constructor(say: () => void) {
        told = say;
      }
      observe() {}
    });
    const words = { offsetWidth: 220, offsetHeight: 65 };
    const got: [number, number][] = [];
    sized(words as unknown as HTMLElement, (w, h) => got.push([w, h]));
    told();
    // (The letters' face arrives: one line more.)
    [words.offsetWidth, words.offsetHeight] = [200, 87];
    told();
    [words.offsetWidth, words.offsetHeight] = [0, 0];
    told();
    expect(got).toEqual([[220, 65], [200, 87]]);
    vi.unstubAllGlobals();
  });
});

describe("a bubble that is up", () => {
  const put = { x: 100, y: 200, w: 200, h: 80, mx: 200, my: 340 };
  it("stays while they move a little, and goes once they are far from where they were or out of the picture", () => {
    expect(strayed(put, [230, 345], undefined, 390, 844)).toBe(false);
    expect(strayed(put, [300, 340], undefined, 390, 844)).toBe(true);
    expect(strayed({ ...put, mx: 380 }, [400, 340], undefined, 390, 844)).toBe(true);
  });
  it("goes when he has walked under it", () => {
    expect(strayed(put, [200, 340], [90, 190, 310, 600], 390, 844)).toBe(true);
    expect(strayed(put, [200, 340], [90, 300, 310, 600], 390, 844)).toBe(false);
  });
});
