import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { letter } from "./bits";

it("turns his grade into a letter in one place only: the end of the game and the page after it say the same", () => {
  const own = (readdirSync("src/components/career", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/test/.test(f)).filter((f) => /letter = \(/.test(readFileSync(`src/components/career/${f}`, "utf8")));
  expect(own).toEqual(["bits.tsx"]);
  expect([95, 60, 48, 20].map(letter)).toEqual(["A+", "C+", "C-", "F"]);
});
