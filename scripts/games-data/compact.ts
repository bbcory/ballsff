/**
 * Compact pack writer: leaves out empty player fields (the loader fills them
 * back in, see fillPlayers in pack.ts) and stat columns that are zero in every
 * row of a sport (college feeds have no plus-minus, college football no
 * targets). rowStat reads a missing column as 0, so nothing changes in play.
 *
 *   bun scripts/games-data/compact.ts <pack.json> [...]
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { GamesPack } from "../../src/lib/games/pack";

const DEFAULTS: Record<string, unknown> = { n: "", p: "", j: "", h: "", ht: 0, wt: 0, col: "", dy: 0, dr: 0, dp: 0, by: 0 };

export function compactPack(pack: GamesPack): GamesPack {
  const players = pack.players.map((p) => {
    const out: Record<string, unknown> = { id: p.id };
    for (const [k, v] of Object.entries(p)) {
      if (k === "id") continue;
      if (k === "e") {
        if (v !== p.id) out[k] = v;
        continue;
      }
      if (DEFAULTS[k] !== v) out[k] = v;
    }
    return out;
  });
  const keep = pack.cols.map((_, k) => pack.rows.some((r) => (r[k + 2] ?? 0) !== 0));
  const cols = pack.cols.filter((_, k) => keep[k]);
  const rows = pack.rows.map((r) => [r[0]!, r[1]!, ...r.slice(2).filter((_, k) => keep[k])]);
  return { ...pack, players: players as unknown as GamesPack["players"], cols, rows };
}

if (import.meta.main) {
  for (const file of process.argv.slice(2)) {
    const before = readFileSync(file, "utf8");
    const pack = JSON.parse(before) as GamesPack;
    const out = JSON.stringify(compactPack(pack));
    writeFileSync(file, out);
    console.log(`${file}: ${(before.length / 1e6).toFixed(1)} MB → ${(out.length / 1e6).toFixed(1)} MB (dropped ${pack.cols.length - compactPack(pack).cols.length} empty columns)`);
  }
}
