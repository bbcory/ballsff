/** Whole franchise games with kicks to him run back by made-up thumbs: bun scripts/gameday/return-game-count.ts [seasons] [ordinary|good|best] */
import { readFileSync } from "node:fs";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { answerCall, completeCall, startCall } from "@/lib/rebuild/live";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { runBack, type ThumbKind } from "@/lib/rebuild/play/return-hand";
import { newSave, type RebuildSave } from "@/lib/rebuild/season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")) as RebuildPack;
const seasons = Number(process.argv[2] ?? 2), thumb = (process.argv[3] ?? "ordinary") as ThumbKind;
const said: string[] = [];
const sum = { games: 0, ko: 0, koY: 0, koTd: 0, punt: 0, puntY: 0, puntTd: 0, fc: 0, oob: 0, secs: 0, startKo: 0, same: 0, checked: 0 };

/** One game of his: every kick to him run (or, with `leave`, left to the computer). */
function play(save: RebuildSave, back: boolean, run: boolean) {
  const s = startCall(save, "jump", true, true, true, back);
  if (!s) return null;
  for (let i = 0; i < 400 && s.game.waiting; i++) {
    const w = s.game.waiting;
    let a: string | null = null;
    if (w.kind === "ret" && run && w.back) {
      const b = w.back, d = makeRng(mixSeed(b.seed, "fc"));
      if (b.kind === "punt" && (b.at <= 12 || d.next() < 0.4)) (a = "ret:fc"), sum.fc++, said.push(`punt at own ${b.at}: fair catch`);
      else {
        const r = runBack({ kind: b.kind, seed: b.seed, toGoal: 100 - b.at, spd: 91, agi: 88 }, thumb);
        a = r.td ? "ret:td" : `ret:${r.yards}`;
        const out = !r.td && !r.by;
        if (b.kind === "ko") (sum.ko++, (sum.koY += r.yards), (sum.koTd += r.td ? 1 : 0), (sum.startKo += Math.min(100, b.at + r.yards)));
        else (sum.punt++, (sum.puntY += r.yards), (sum.puntTd += r.td ? 1 : 0));
        sum.oob += out ? 1 : 0;
        sum.secs += r.secs;
        said.push(`${b.kind === "ko" ? "kickoff" : "punt"} at own ${b.at}: ${r.td ? "TOUCHDOWN" : `${r.yards} yards${out ? ", out of bounds" : ", tackled"}`} (${r.secs.toFixed(1)} s)`);
      }
    }
    answerCall(save, s, a);
  }
  if (!s.game.over) throw new Error(`stuck on ${s.game.waiting?.kind}`);
  return completeCall(save, s);
}

for (let n = 0; n < seasons; n++) {
  const save = newSave(pack, n % 32, 0, 100 + n);
  const mine = save.schedule.filter((g) => (g.h === save.team || g.a === save.team) && g.week <= 18 && g.hs === undefined);
  for (const g of mine) {
    save.week = g.week;
    // (Left to the computer, a game comes out as one begun without it: the same dice.)
    const [a, b] = n === 0 ? [play(structuredClone(save), false, false), play(structuredClone(save), true, false)] : [null, null];
    if (a && b) (sum.checked++, (sum.same += a.hs === b.hs && a.as === b.as && JSON.stringify(a.plays) === JSON.stringify(b.plays) ? 1 : 0));
    if (play(save, true, true)) sum.games++;
  }
}
const per = (v: number) => (v / seasons).toFixed(1);
console.log(`COUNT ${thumb}: ${seasons} seasons, ${sum.games} games; left to the computer the same as before: ${sum.same} of ${sum.checked}`);
console.log(`COUNT kickoffs run ${sum.ko} (${(sum.ko / sum.games).toFixed(1)} a game), ${(sum.koY / sum.ko).toFixed(1)} yards, start own ${(sum.startKo / sum.ko).toFixed(1)}, touchdowns ${sum.koTd} (${per(sum.koTd)} a season${sum.koTd ? `, 1 in ${Math.round(sum.ko / sum.koTd)}` : ""})`);
console.log(`COUNT punts run ${sum.punt} (${(sum.punt / sum.games).toFixed(1)} a game), ${(sum.puntY / sum.punt).toFixed(1)} yards, touchdowns ${sum.puntTd} (${per(sum.puntTd)} a season${sum.puntTd ? `, 1 in ${Math.round(sum.punt / sum.puntTd)}` : ""}), fair catches ${sum.fc}, out of bounds ${sum.oob}, ${(sum.secs / (sum.ko + sum.punt)).toFixed(1)} s a run`);
console.log("FIRST 20\n" + said.slice(0, 20).join("\n"));
