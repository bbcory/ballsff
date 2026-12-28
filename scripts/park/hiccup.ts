// Park online: how long to wait for the maker's phone before another takes over. Pretend phones on a made-up line.
//   bun scripts/park/hiccup.ts            through light.sh
// For each wait: a break of each length in the maker's line (how long the friend's screen stands, how often the game changes
// hands), the maker's app closing for good, and a bad line with no break at all (hand-overs that should not happen).
import { PARK_TEAMS, testSquad } from "../../src/lib/park/game/teams";
import { parkBench, Table } from "../../src/lib/park/net/table";
import { PARK_NET } from "../../src/lib/park/net/phone";
/* eslint-disable @typescript-eslint/no-explicit-any */

const foe = PARK_TEAMS[0]!.id;
const table = (seed: number, ms: number, lost: number) => new Table({ seed, people: [0, 1], bench: parkBench({ seed, squad: testSquad(), seats: [0, 1], foe } as any), ms, lost });
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 3);

for (const wait of [2500, 1500]) {
  (PARK_NET as any).hostQuiet = wait;
  for (const len of [0.8, 1.2, 1.7, 2.2, 3, 0 /* closed for good */]) {
    let stood = 0, changed = 0;
    for (const seed of SEEDS) {
      const T = table(seed, 80, 0);
      const at = (20 + (seed % 7) + (seed % 5) * 0.13) * 1000;
      let k = -1, still = 0, most = 0, off = false, round = 0, start = 0;
      T.run(40, () => {
        if (!off && T.now >= at) { off = true; start = T.phone(1)!.state().round; if (len) T.cut(0, true); else T.close(0); }
        if (off && len && T.now >= at + len * 1000) T.cut(0, false);
        const g = T.phone(1)!;
        const s = g.state();
        if (off && T.now < at + 8000) {
          const step = g.role === "host" && g.game ? g.game.n : s.k;
          still = step !== k ? 0 : still + 1000 / 60;
          k = step;
          if (still > most) most = still;
          round = s.round;
        } else k = s.k;
      });
      stood += most;
      changed += round > start ? 1 : 0;
    }
    console.log(`wait ${wait} | ${len ? `break ${len} s` : "maker closes the app"} | friend's screen stands ${(stood / SEEDS.length / 1000).toFixed(1)} s | hands over ${changed} of ${SEEDS.length}`);
  }
  for (const lost of [0.05, 0.2]) {
    let wrong = 0, mins = 0;
    for (const seed of SEEDS) {
      const T = table(seed, 150, lost);
      T.run(90);
      wrong += Math.max(0, (T.phone(1)?.state().round ?? 1) - 1);
      mins += T.now / 60000;
    }
    console.log(`wait ${wait} | no break, ${lost * 100} in 100 lost, 150 ms | hand-overs that should not happen: ${wrong} in ${Math.round(mins)} minutes`);
  }
}
