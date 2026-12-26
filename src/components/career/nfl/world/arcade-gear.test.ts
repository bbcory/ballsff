import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { street } from "@/components/rebuild/athlete/arcade";
import { FIXES, gearPaintOn } from "./arcade-gear";

afterEach(() => void delete street.paint);
describe("the gear's lines in everybody's paint", () => {
  it("still finds the two lines it changes", () => {
    const paint = readFileSync("src/components/rebuild/athlete/arcade.ts", "utf8");
    for (const [line] of FIXES) expect(paint.split(line).length, line).toBe(2);
    const out = street.paint?.fix?.(paint);
    expect(out).toBeUndefined();
    const off = gearPaintOn();
    expect(street.paint!.fix!(paint)).not.toBe(paint);
    expect(Object.keys(street.paint!.uniforms())).toEqual(["finK", "handK"]);
    off();
  });
  it("puts back what was there, and leaves alone what somebody set since", () => {
    const park = { key: "park", head: "", body: "", uniforms: () => ({}) };
    street.paint = park;
    const off = gearPaintOn();
    expect(street.paint.key).toBe("gear");
    // (A second one on top changes nothing and takes nothing away.)
    gearPaintOn()();
    expect(street.paint.key).toBe("gear");
    off();
    expect(street.paint).toBe(park);
    const again = gearPaintOn();
    street.paint = park;
    again();
    expect(street.paint).toBe(park);
  });
});
