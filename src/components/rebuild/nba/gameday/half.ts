/** What basketball's halftime card says, from the game as it stands. */
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { Half } from "@/components/rebuild/gameday/half-card";

/** A man's line from the part of the game played before this court opened (a franchise game starts where the bench left it). */
export type Earlier = { id: string | number; n: string; pts: number; fgm: number; fga: number; tpm: number; tpa: number; orb: number; drb: number; ast: number; stl: number; blk: number };
const KEYS = ["pts", "fgm", "fga", "tpm", "tpa", "orb", "drb", "ast", "stl", "blk"] as const;

export function hoopHalf(sim: HoopSim, side: 0 | 1, abs: [string, string], colors: [string, string], before?: readonly [Earlier[], Earlier[]]): Half {
  const f = sim.final();
  const lines = ([f.hl, f.al] as const).map((now, t) => {
    const by = new Map<string, Earlier>((before?.[t] ?? []).map((l) => [String(l.id), { ...l }]));
    for (const l of now) {
      const was = by.get(String(l.id));
      if (was) for (const k of KEYS) was[k] += l[k];
      else by.set(String(l.id), { ...l });
    }
    return [...by.values()];
  }) as [Earlier[], Earlier[]];
  const sum = (t: 0 | 1, k: "fgm" | "fga" | "tpm" | "tpa" | "orb" | "drb") => lines[t].reduce((n, l) => n + l[k], 0);
  const them = side ? 0 : 1;
  const row = (label: string, of: (t: 0 | 1) => string): Half["rows"][number] => [label, of(side), of(them)];
  const worth = (l: Earlier) => l.pts + 1.2 * (l.orb + l.drb) + 1.5 * l.ast + 2 * (l.stl + l.blk);
  const all = lines.flatMap((team, t) => team.map((l) => ({ l, t })));
  const best = all.reduce((a, b) => (worth(b.l) > worth(a.l) ? b : a));
  const many = (n: number, one: string, more: string) => (n ? [`${n} ${n === 1 ? one : more}`] : []);
  return {
    abs: [abs[side], abs[them]],
    colors: [colors[side], colors[them]],
    score: [sim.score[side], sim.score[them]],
    rows: [
      row("Shots made", (t) => `${sum(t, "fgm")}/${sum(t, "fga")}`),
      row("Threes", (t) => `${sum(t, "tpm")}/${sum(t, "tpa")}`),
      row("Rebounds", (t) => `${sum(t, "orb") + sum(t, "drb")}`),
    ],
    best: worth(best.l)
      ? {
          name: `${best.l.n}, ${abs[best.t]}`,
          line: [...many(best.l.pts, "point", "points"), ...many(best.l.orb + best.l.drb, "rebound", "rebounds"), ...many(best.l.ast, "assist", "assists")].join(", "),
        }
      : null,
  };
}
