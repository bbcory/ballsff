import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The last coat is put on by replacing lines of the athlete's paint: if one of them moves, it does nothing and says nothing.
describe("the last coat on a player", () => {
  const paint = readFileSync("src/components/rebuild/athlete/arcade.ts", "utf8");
  it("finds what it replaces in the arcade paint", () => {
    for (const line of ["float roughnessFactor = rough;", "#include <opaque_fragment>", 'm.userData["paint"]']) expect(paint).toContain(line);
    expect(paint).toContain("float rim = smoothstep( 0.58, 0.84, 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ) ) * ( 0.3 + 0.7 * saturate( normal.y + 0.25 ) );");
  });
});
