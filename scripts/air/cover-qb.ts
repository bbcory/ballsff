/** ONE ON ONE, he covers, against the quarterback who looks first: what becomes of the same thumbs.   bun scripts/air/cover-qb.ts [balls] */
import { coverOne } from "../../src/lib/rebuild/play/cover-one";
import { type CoverQb, coverQb } from "../../src/lib/rebuild/play/cover-qb";
import { cover } from "./cover-play";

if (import.meta.main) {
  const N = Number(process.argv[2]) || 200, pc = (n: number, of: number) => Math.round((100 * n) / Math.max(1, of));
  for (const f of ["B", "C"] as const) for (const level of [0.2, 0.5, 0.9]) for (const who of ["good", "average", "random"] as const) {
    const was = cover(f, level, who, N), o = cover(f, level, who, N, undefined, 0, coverQb as unknown as typeof coverOne) as CoverQb[];
    const got = (a: { end: { kind: string } | null }[]) => a.filter((s) => s.end?.kind === "caught" || s.end?.kind === "saved").length, k = (e: string) => o.filter((s) => s.end?.kind === e).length;
    const held = o.filter((s) => s.held > 0.02);
    console.log(f, level, who.padEnd(8), `caught ${pc(got(was), N)} -> ${pc(got(o), N)} | held ${pc(held.length, N)} (of those: away ${pc(held.filter((s) => s.thrownAway).length, held.length)}, caught ${pc(got(held), held.length)}, picked ${pc(held.filter((s) => s.end?.kind === "picked").length, held.length)}) | knocked ${pc(k("knocked"), N)} picked ${pc(k("picked"), N)} no end ${o.filter((s) => !s.end).length}`);
  }
}
