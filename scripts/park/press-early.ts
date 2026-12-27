/**
 * Park online: the trial of a friend's own jump shot beginning on his own phone at once (net/park-kit.ts EARLY), played.
 * The real three-man game over the pretend line, every thumb a good player's; each far phone has the trial on.
 *
 *   bun scripts/park/press-early.ts [games=14] [seconds=900]
 */
import { parkBench, Table } from "../../src/lib/park/net/table";
import { testSquad } from "../../src/lib/park/game/teams";
const GAMES = Number(process.argv[2] ?? 14), SECONDS = Number(process.argv[3] ?? 900);
for (const ms of process.env.MS ? [Number(process.env.MS)] : [30, 60, 100, 150]) {
  const sum = { begun: 0, stood: 0, back: 0, other: 0, moved: 0, arms: 0, armStood: 0, armBack: 0, armOther: 0 }, seen = new Set<any>();
  let shown = 0, wrong = 0, backFor = 0, backN = 0;
  for (let seed = 31; seed < 31 + GAMES; seed++) {
    const t: any = new Table({ seed, people: [0, 1, 2], bench: parkBench({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" }), ms, lost: 0.03 });
    const since = new Map<any, number>();
    t.run(SECONDS, () => {
      for (const seat of [0, 1, 2]) {
        const p = t.phone(seat);
        if (!p || p.role === "host" || !p.copy) continue;
        const c = p.copy;
        c.early = true;
        seen.add(c);
        // How long a shot that was taken back had been on the screen.
        const on = !!c.mine;
        if (on && !since.has(c)) since.set(c, t.now);
        if (!on && since.has(c)) {
          const b = c.earlyN.back;
          if (b > (c.__back ?? 0)) (backFor += t.now - since.get(c)!), backN++;
          c.__back = b;
          since.delete(c);
        }
      }
    });
    shown += t.checked;
    wrong += t.wrong;
  }
  const why = new Map<string, number>();
  for (const c of seen) { for (const k of Object.keys(sum) as (keyof typeof sum)[]) sum[k] += c.earlyN[k]; for (const w of c.earlyN.why) why.set(w, (why.get(w) ?? 0) + 1); }
  const of = (n: number) => (sum.begun ? `${n} = ${((100 * n) / sum.begun).toFixed(1)}%` : "-");
  console.log(`${ms} ms each way, ${GAMES} games | jump shots begun at once ${sum.begun} | stood ${of(sum.stood)} | TAKEN BACK ${of(sum.back)}${why.size ? ` (${[...why].map(([k, v]) => `${k} ${v}`).join(", ")})` : ""}${backN ? ` (on the screen for ${Math.round(backFor / backN)} ms before)` : ""} | became another kind ${of(sum.other)} | release mark moved when the word came ${of(sum.moved)} | still waiting at the end ${sum.begun - sum.stood - sum.back - sum.other} | the table's own check: ${wrong} wrong of ${shown}\n   passes whose arm began at once ${sum.arms} | the game's word came ${sum.armStood} | to another man than the arm showed ${sum.armOther} | the game never passed ${sum.armBack} = ${sum.arms ? ((100 * sum.armBack) / sum.arms).toFixed(1) : "-"}%`);
}
