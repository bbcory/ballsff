/**
 * Park online: where the longest wait for a picture is. `bun scripts/park/gap.ts [first seed] [last seed] [ms] [lost]`
 * Three friends against the computer through the pretend line; for each game the longest any far phone went without a
 * new picture, and what the game was doing then.
 */
import { testSquad } from "@/lib/park/game/teams";
import type { SquadGame } from "@/lib/park/net/park-kit";
import { parkBench, Table } from "@/lib/park/net/table";

const [A = "21", B = "32", MS = "75", LOST = "0.1"] = process.argv.slice(2);
for (let seed = Number(A); seed <= Number(B); seed++) {
  const t = new Table({
    seed,
    people: [0, 1, 2],
    bench: parkBench({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" }),
    ms: Number(MS),
    lost: Number(LOST),
  });
  let worst = 0;
  let what = "";
  const over = t.run(1200, (x) => {
    if (x.longest > worst + 1) {
      worst = x.longest;
      const g = x.hosts()[0]?.game as SquadGame | undefined;
      const sim = g?.g.sim;
      what = sim
        ? `at ${(x.now / 1000).toFixed(1)} s, phase ${sim.phase}, check ${g!.g.checking}, score ${sim.score.join("-")}`
        : "no host";
    }
  });
  console.log(
    `seed ${seed}: longest ${Math.round(worst)} ms ${what}; finished ${over}, wrong ${t.wrong}, two hosts ${t.twoHosts}`,
  );
}
