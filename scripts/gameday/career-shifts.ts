/** One career game, shift by shift, in words: bun scripts/gameday/career-shifts.ts [seed] [share] [starter 0|1] [thumb]. What the screens are told. */
import { askFor } from "../../src/lib/career/nba/engine/made-up";
import { makeRng } from "../../src/lib/games/rng";
import { WholeThumb } from "../../src/lib/rebuild/nba/play/bot";
import { CareerGame } from "../../src/lib/career/nba/engine/game";
import { clockText, whenText } from "../../src/lib/career/nba/engine/shifts";
const [seed, share, starter, thumb] = [Number(process.argv[2] ?? 11), Number(process.argv[3] ?? 0.6), process.argv[4] !== "0", (process.argv[5] ?? "ordinary") as "ordinary"];
const g = new CareerGame(askFor("full", seed, { role: { starter, share } }), { arcade: true, sharp: true, shifts: true, flow: true, plays: true, stunts: true });
const rng = makeRng(seed);
console.log(`plan ${g.coach!.minutes()} min`);
while (g.carry()) {
  const b = g.bench;
  if (b) {
    console.log(`  BENCH ${whenText(b.from)} to ${b.to && whenText(b.to)}: ${b.why?.text ?? "-"} ${b.before} -> ${b.after}; ${b.relief ? `${b.relief.name} ${b.relief.pts}p ${b.relief.reb}r ${b.relief.ast}a ${b.relief.diff}` : "nobody"}`);
    for (const l of b.lines) console.log(`     ${whenText(l)} ${l.us}-${l.them} ${l.good > 0 ? "+" : l.good < 0 ? "-" : " "}${l.big ? "!" : " "} ${l.text}${l.his ? " (his man)" : ""}`);
  }
  const w = g.now!;
  const t = new WholeThumb(g.hoop!, g.side, rng, thumb, thumb);
  let n = 0;
  let said = -1;
  let seen = 0;
  const on = () => clockText(Math.max(0, g.hoop!.gclock / 60));
  if (g.scene) console.log(`  >> ${g.scene.k}: ${g.scene.text}`), (g.scene = null);
  do {
    for (const ev of g.hoop!.events.slice(seen)) if ((ev as { k: string }).k === "stop" || (ev.k === "foul" && ev.shots)) console.log(`     ${on()} whistle: ${(ev as { why?: string }).why ?? "to the line"}`);
    seen = g.hoop!.events.length;
    if (g.scene) console.log(`  >> ${on()} ${g.scene.k}: ${g.scene.text} ${"left" in g.scene ? g.scene.left : ""}`), (g.scene = null);
    t.press();
    n++;
    if (g.word && g.word.n !== said) (said = g.word.n), console.log(`     ${on()} (${g.word.text})`);
  } while (!g.tick());
  const h = g.hoop!;
  if (g.scene) console.log(`  >> ${on()} ${g.scene.k}: ${g.scene.text}`), (g.scene = null);
  console.log(`${w.k.padEnd(4)} ${w.title}, ${whenText({ per: w.per, left: w.from })}. ${w.note} -> ${(n / 3600).toFixed(1)} real min, out at ${(Math.max(0, h.gclock) / 60 | 0)}s ${g.sat ?? "horn"}`);
  g.settle();
}
if (g.bench) console.log(`  BENCH to the end: ${g.bench.why?.text}, ${g.bench.lines.length} lines`);
const l = g.lineSoFar();
console.log(`final ${g.score} | ${l.min} min (${(g.byHand.sec / 60).toFixed(1)} by hand) ${l.pts} pts ${l.reb} reb ${l.ast} ast, grade ${g.grader.grade()}`);
