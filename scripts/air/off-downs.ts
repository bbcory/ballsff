/** For src/lib/park/football/two/bites.test.ts: twelve downs with the corner who thinks turned off, put down as numbers (where the four are at every half second, where the ball goes, how it ends). off-downs.json (beside the test) is how they
 *  were before he was made.   bun scripts/air/off-downs.ts > src/lib/park/football/two/off-downs.json */
import { down, pairLine } from "./two";
import { L, play } from "./feel";
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { newDrive, twoOnTwo } from "../../src/lib/park/football/two/drive";

export interface OffDown {
  end: string;
  at: number[][];
}
export function offDowns(): OffDown[] {
  setParkField("lot");
  const out: OffDown[] = [];
  for (const row of [0, 2, 4]) for (const who of ["good", "average"] as const) for (const n of [1, 2]) {
    const at: number[][] = [];
    let next = 0.5;
    const s = down(twoOnTwo({ off: L[0]!, def: pairLine(row), play, rng: makeRng(n * 13 + row) }, { ...newDrive(null, row, true), n }, "B"), who, n, (x) => {
      if (x.phase === "pre" || x.t < next) return;
      next += 0.5;
      const b = x.free.ball;
      at.push([...[x.me, x.mate, x.cb1, x.cb2].flatMap((m) => [m.x, m.y]), ...(b ? [b.aim.x, b.aim.y] : [])].map((v) => Math.round(v * 1000) / 1000));
    });
    out.push({ end: `${s.end?.kind} ${s.wr === s.me ? "me" : "mate"} ${s.carry?.over ?? ""}`, at });
  }
  setParkField(null);
  return out;
}
if (import.meta.main) console.log(JSON.stringify(offDowns()));
