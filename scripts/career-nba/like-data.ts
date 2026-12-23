/**
 * Career · Basketball: writes src/lib/career/nba/engine/like-data.ts, the real players a build is compared with
 * ("plays like"). Read from the Rebuild pack so the comparison uses the app's own ratings.
 * Run: bun scripts/career-nba/like-data.ts
 */
import fs from "node:fs";

const pack = JSON.parse(fs.readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as { players: { n: string; p: string; ht: number; ovr: number; a: Record<string, number> }[] };
const K = ["ins", "mid", "tp", "ft", "hnd", "pas", "orb", "drb", "idf", "pdf", "stl", "blk", "ath", "iq"];
const rows = pack.players
  .filter((p) => p.ovr >= 77)
  .sort((a, b) => b.ovr - a.ovr)
  .slice(0, 170)
  .map((p) => `  [${JSON.stringify(p.n)}, "${p.p}", ${p.ht}, ${K.map((k) => p.a[k]).join(", ")}],`);
const out = `/**
 * Career · Basketball — real players a build is compared with. Written by scripts/career-nba/like-data.ts from
 * the Rebuild pack (never by hand): [name, position, height, ${K.join(", ")}].
 */
export type LikeRow = [string, string, number, ...number[]];
export const LIKE: LikeRow[] = [
${rows.join("\n")}
];
`;
fs.writeFileSync("src/lib/career/nba/engine/like-data.ts", out);
console.log(rows.length, "players");
