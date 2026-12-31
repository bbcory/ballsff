import { describe, expect, it } from "vitest";
import { watchSize } from "./watch-size";

function phone(w: number, h: number) {
  const on: Record<string, () => void> = {};
  const win = { innerWidth: w, innerHeight: h, addEventListener: (e: string, f: () => void) => void (on[e] = f) };
  return { win: win as unknown as Parameters<typeof watchSize>[0], turn: () => (([win.innerWidth, win.innerHeight] = [win.innerHeight, win.innerWidth]), on["resize"]?.()) };
}

describe("City: turned while it loads", () => {
  for (const [name, w, h] of [["upright to turned", 390, 844], ["turned to upright", 844, 390]] as const) {
    it(name, () => {
      const p = phone(w, h);
      // (The street is not there yet: nothing to give the size to.)
      let street: ((w: number, h: number) => void) | undefined;
      const size = watchSize(p.win, (a, b) => street?.(a, b));
      p.turn();
      let drawn = [w, h] as number[];
      street = (a, b) => (drawn = [a, b]);
      size();
      expect(drawn).toEqual([h, w]);
      // (And a turn after it is in, as before.)
      p.turn();
      expect(drawn).toEqual([w, h]);
    });
  }
});
