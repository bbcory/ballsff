/** How high he takes it in a jump (shares of his height above his soles) and how far ahead of him, over 200 jumps and more; what it costs or gives in catches.   bun scripts/air/high.ts */
import { run } from "./on";
import { THUMBS } from "./goals";
const q = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? [0.1, 0.5, 0.9].map((p) => b[Math.floor(p * b.length)]!.toFixed(2)).join(" / ") : "-"; };
for (const [name, alone] of [["alone", 999], ["corner 0.5", 0]] as const) for (const who of ["perfect", "good", "first"] as const) {
  const high: number[] = [], ahead: number[] = [], after: number[] = []; let end: unknown = null, n = 0, got = 0, head = 0, chest = 0;
  for (const seed of [1, 2, 3]) run(100, seed, alone, THUMBS[who], 0.5, undefined, (s) => {
    if (!s.end || s.end === end) return; end = s.end; if (!["deep", "fade", "short"].includes(s.kind)) return; n++;
    const c = s.me.contact; if (s.end.kind !== "caught" && s.end.kind !== "saved") return; got++;
    if (c?.stance === "jump") high.push(c.at3.high), ahead.push(c.at3.ahead), after.push(c.t - c.press!), c.at3.ahead < -0.1 && head++, c.at3.high < 0.75 && chest++;
  });
  console.log(`${name} ${who}`.padEnd(20), `${high.length} catches in a jump | height (lowest tenth, middle, highest) ${q(high)} | ahead ${q(ahead)} | after the press ${q(after)} s | behind his head ${Math.round((100 * head) / high.length)}%, at the chest ${Math.round((100 * chest) / high.length)}% | caught ${Math.round((100 * got) / n)} of 100`);
}
