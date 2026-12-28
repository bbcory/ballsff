import * as THREE from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { louStand, setLou } from "./lou-stand";

/** A canvas that only counts what is written on it. */
const canvas = () => {
  const seen = { written: 0 };
  const c = new Proxy({} as Record<string, unknown>, {
    get: (o, k: string) => o[k] ?? (k === "measureText" ? () => ({ width: 10 }) : () => void (k === "fillText" && seen.written++)),
    set: (o, k: string, v) => ((o[k] = v), true),
  });
  return { width: 0, height: 0, getContext: () => c, seen };
};

afterAll(() => vi.unstubAllGlobals());

describe("Lou's board", () => {
  it("is written only on the stand that stands now, so a street thrown away is not held by it", () => {
    const made: ReturnType<typeof canvas>[] = [];
    vi.stubGlobal("document", { createElement: () => (made.push(canvas()), made.at(-1)) });
    const stand = () => louStand({ slab: () => null, group: new THREE.Group(), night: false, sx0: 0, sx1: 6, sz0: -4, sz1: 4 });
    stand();
    stand();
    const before = made.map((m) => m.seen.written);
    setLou("Cory");
    expect(made[0]!.seen.written).toBe(before[0]);
    expect(made[1]!.seen.written).toBeGreaterThan(before[1]!);
  });
});
