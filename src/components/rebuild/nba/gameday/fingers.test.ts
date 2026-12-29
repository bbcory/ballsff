import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

/** A phone numbers its fingers as it likes, below zero too: "no finger" is null, never -1. Read from the code (the screen is too big to stand up here). */
it("the stick's walk tip starts with no finger, not with a finger number", () => {
  const code = readFileSync(new URL("./practice.tsx", import.meta.url), "utf8");
  for (const name of ["stickId", "walked"]) {
    expect(code).toContain(`const ${name} = useRef<number | null>(null);`);
    expect(code).not.toContain(`${name}.current = -1`);
  }
});
