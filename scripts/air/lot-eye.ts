/** Five on five at the Lot, he is a receiver: does the passer see him? From open to thrown, still open as it leaves, and how often the ball comes when he was the open one.   bun scripts/air/lot-eye.ts [games] */
import { mixSeed, makeRng } from "../../src/lib/games/rng";
import { DEUCE } from "../../src/lib/park/football/lot/deuce";
import { LotGame } from "../../src/lib/park/football/lot/game";
import { lotThumb } from "../../src/lib/park/football/lot/thumb";
import { setParkField } from "../../src/lib/park/field";
import { Person } from "../../src/lib/rebuild/play/people";
const N = Number(process.argv[2]) || 8;
setParkField("lot");
for (const kind of ["average", "good"] as const) for (const arm of ["calm", "loud", "old", "young"] as const) {
  const wait: number[] = [], at: number[] = []; let plays = 0, open = 0, came = 0, still = 0, thrown = 0, caught = 0, won = 0, away = 0, sack = 0, me9 = 0, them = 0; const when: number[] = [];
  for (let g = 0; g < N; g++) {
    const game = new LotGame(["night", "bus", "cold", "keys"][g % 4]!, mixSeed(41, `x${g}`), undefined, (g & 1) as 0 | 1), person = new Person(kind, makeRng(mixSeed(g, "person"))), rng = makeRng(mixSeed(g, "thumb")), calls = makeRng(mixSeed(g, "calls"));
    (game as unknown as { arm: string }).arm = arm;
    for (let downs = 0; !game.over && downs < 300; downs++) {
      if (game.choosing) game.tryFor(1);
      const ours = game.ours, d = game.start(ours ? { play: (["cross", "deep", "flood", "pitch"] as const)[calls.int(4)]!, mine: false } : undefined), s = d.down.sim, his = ours && d.job === "skill" && s.o.play.kind === "pass", id = game.me.id;
      person.newDown(); s.snap();
      let since: number | null = null, was = false, gone = false;
      for (let i = 0; i < 2400 && !s.result; i++) {
        lotThumb(game, person, rng); game.step();
        if (!his || gone) continue;
        const p = s.open[id] ?? 0;
        if (s.ball.air || s.phase === "air") { gone = true; if (s.ball.air?.to === id) { thrown++; came += was ? 1 : 0; if (p >= DEUCE.open - 0.08) still++; if (since !== null) wait.push(s.t - since); at.push(s.t); } }
        else if (s.phase === "live") { if (p >= DEUCE.open) (since ??= s.t), was || when.push(s.t), (was = true); else since = null; }
      }
      const r = s.result; if (!r) break;
      if (his) { plays++; if (was) open++; if (r.kind === "pass") caught++; if (r.kind === "away") away++; if (r.kind === "sack") sack++; }
      game.finish();
    }
    if (game.g.won === 0) won++; me9 += game.g.score[0]; them += game.g.score[1];
  }
  const md = (a: number[]) => (a.sort((x, y) => x - y)[a.length >> 1] ?? 0).toFixed(2), pc = (a: number, b: number) => Math.round((100 * a) / Math.max(1, b));
  console.log(kind.padEnd(8), arm.padEnd(6), `plays ${plays}: he came open in ${pc(open, plays)} (first at ${md(when)} s), then the ball came in ${pc(came, open)} | open to thrown ${md(wait)} s, within 0.6 s ${pc(wait.filter((x) => x <= 0.6).length, wait.length)} | still open as it leaves ${pc(still, thrown)} | thrown to him ${pc(thrown, plays)} at ${md(at)} s, caught ${pc(caught, plays)}, away ${pc(away, plays)}, sacked ${pc(sack, plays)} | won ${won} of ${N}, ${(me9 / N).toFixed(0)} to ${(them / N).toFixed(0)}`);
}
