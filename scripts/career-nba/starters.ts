/**
 * Career · Basketball: works out the six starter builds per position from their recipes (tables.ts) and saves
 * them to src/lib/career/nba/engine/starters-data.ts, so the builder screen opens at once.
 * Run again after changing a recipe, the pool, a cost or a body number: bun scripts/career-nba/starters.ts
 * (tables.test.ts fails if the saved copy is stale.)
 */
import fs from "node:fs";
import { CAREER_POSITIONS, HOOPS_ATTRS } from "../../src/lib/career/contract";

const file = "src/lib/career/nba/engine/starters-data.ts";
const head = `/**
 * Career · Basketball — the starter builds, worked out by scripts/career-nba/starters.ts from the recipes in
 * tables.ts (never by hand): [height, weight, wingspan, ${HOOPS_ATTRS.join(", ")}].
 */
import type { HoopsPos } from "../../contract";

export const STARTERS: Record<HoopsPos, number[][]> = `;
// The tables import the saved copy, so it has to exist (even empty) before they load.
if (!fs.existsSync(file)) fs.writeFileSync(file, `${head}{ PG: [], SG: [], SF: [], PF: [], C: [] };\n`);
const { freshStarters } = await import("../../src/lib/career/nba/engine/tables");
const rows = CAREER_POSITIONS.nba.map((pos) => `  ${pos}: [\n${freshStarters(pos).map((b) => `    [${[b.body.ht, b.body.wt, b.body.arm, ...HOOPS_ATTRS.map((k) => b.ceil[k])].join(", ")}],`).join("\n")}\n  ],`);
fs.writeFileSync(file, `${head}{\n${rows.join("\n")}\n};\n`);
console.log("saved", file);
