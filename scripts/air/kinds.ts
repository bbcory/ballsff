/** What the corner takes, ball by ball: caught of 100, single balls and in a run (stadium, small field), for the good thumb and the beginner.   bun scripts/air/kinds.ts [low high] (tries other heights) */
import { COVER, THROWS, type Throw } from "../../src/lib/rebuild/play/air-practice";
import { run } from "./on";
import { ball, THUMBS } from "./goals";
const K = ["short", "deep", "fade", "shoulder"] as Throw[];
if (process.argv[3]) COVER.high = [Number(process.argv[2]), Number(process.argv[3])];
if (process.argv[4]) (COVER as { most: number }).most = Number(process.argv[4]);
for (const level of [0.1, 0.5, 0.9]) for (const who of ["good", "first"] as const) {
  const row = (c: Record<string, [number, number, number]>) => K.map((k) => `${k} ${Math.round((100 * c[k]![0]) / c[k]![1])}`).join(" ") + ` = ${Math.round((200 * K.reduce((a, k) => a + c[k]![0], 0)) / K.reduce((a, k) => a + c[k]![1], 0))}`;
  const none = () => Object.fromEntries(K.map((k) => [k, [0, 0, 0]])) as Record<string, [number, number, number]>, one = none(), out: string[] = [];
  let take = 0, pick = 0;
  const add = (c: typeof one, kind: string, end: string) => { c[kind]![1]++; if (end === "caught" || end === "saved") c[kind]![0]++; else if (end === "picked") pick++, take++; else take++; };
  for (let n = 0; n < 210; n++) { const s = ball(n, "covered", THUMBS[who], level); add(one, s.kind, s.end?.kind ?? "missed"); }
  for (const room of [undefined, { left: 8, right: 45, far: 46 }]) { const c = none(); for (const seed of [1, 2]) { let e: unknown = null; run(80, seed, 0, THUMBS[who], level, room, (s) => { if (s.end && s.end !== e) { e = s.end; if (!THROWS[s.kind].past) add(c, s.kind, s.end.kind); } }); } out.push(row(c)); }
  console.log(`${level} ${who.padEnd(5)} single ${row(one)} | stadium ${out[0]} | small ${out[1]} | picks ${Math.round((100 * pick) / take)}% of what he takes`);
}
