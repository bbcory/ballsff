// Teammates who could be taken for each other: same hair, same beard, same band, close in skin, height and weight.
//   bun scripts/athlete/roster-twins.ts
import { readFileSync } from "node:fs";
import { appearanceOf, knownLook } from "../../src/lib/rebuild/nba/play/appearance";
import { footballLook, knownFootballLook } from "../../src/lib/rebuild/play/looks";
const read = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}.json`, "utf8")) as { teams: { ab: string }[]; players: any[] };
const lum = (h: string) => [1, 3, 5].reduce((t, i, k) => t + parseInt(h.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][k]!, 0);
for (const [league, f] of [["nba", "nba.v1"], ["nfl", "nfl.v7"]] as const) {
  const d = read(f);
  let pairs = 0;
  const out: string[] = [];
  d.teams.forEach((t, T) => {
    const men = d.players.filter((p) => p.t === T).sort((a, b) => b.ovr - a.ovr).slice(0, league === "nba" ? 10 : 30).map((p) => {
      const a = league === "nba" ? appearanceOf(p) : null;
      const l = a ? null : footballLook(p);
      return { p, k: a ? `${a.hair.style}/${a.hair.color}/${a.face.style}/${a.band.kind}${a.band.color}` : `${JSON.stringify(l!.hero.hair)}/${l!.hero.beard!.style}`, s: lum(a?.skin ?? l!.skin) };
    });
    for (let i = 0; i < men.length; i++) for (let j = i + 1; j < men.length; j++) {
      const [a, b] = [men[i]!, men[j]!];
      if (league === "nfl" && a.p.p !== b.p.p) continue;
      if (a.k === b.k && Math.abs(a.s - b.s) < 14 && Math.abs(a.p.ht - b.p.ht) < 3 && Math.abs(a.p.wt - b.p.wt) < 18) (pairs++, out.push(`${t.ab} ${a.p.n} / ${b.p.n} (${a.k.replace(/#15110f\//, "")})`));
    }
  });
  const on = d.players.filter((p) => p.t >= 0), known = league === "nba" ? knownLook : knownFootballLook;
  console.log(`${league}: read ${d.players.filter((p) => known(p.id)).length} of ${d.players.length} (on a team ${on.filter((p) => known(p.id)).length} of ${on.length}); without: ${d.players.filter((p) => !known(p.id)).map((p) => p.n).join(", ")}`);
  console.log(`  ${pairs} pairs alike:\n  ${out.join("\n  ")}`);
}
