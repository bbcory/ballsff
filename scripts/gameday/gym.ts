// The Old Gym, five on five to 21, winner stays: how even is it?   bun scripts/gameday/gym.ts <average|good> <games> [teams he has beaten]
//   OLD=10   Sunday Shift's three with this much more athleticism (what they had before Dec 26)
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { gymAfter, gymGame, gymRun } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
const [kind = "average", N = "200", beaten = ""] = process.argv.slice(2), had = beaten.split(",").filter(Boolean), old = Number(process.env["OLD"] ?? 0);
for (const p of PARK_TEAMS[0]!.players as any[]) p.a.ath += old;
let [n, won, us, them, close, withHim, against, wonWith, wonAgainst, steps] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], run = gymRun(1);
for (let seed = 1; seed <= Number(N); seed++) {
  const five = gymGame(null, had, run, PARK_TEAMS), g = new ParkGame({ seed: seed * 17, squad: five.squad, seats: [five.squad.findIndex((p) => p.id === "you")], foe: "sunday", gym: { them: five.them } } as any), t = new ParkThumb(g, makeRng(seed + 1), kind as "good");
  for (let i = 0; i < 60 * 60 * 40 && !g.over; i++) { t.press(); g.step(); }
  const [a, b] = g.sim.score, w = a > b ? 1 : 0; n++; won += w; us += a; them += b; steps += g.sim.n; if (Math.abs(a - b) <= 5) close++; if (five.squad.some((p) => p.id.startsWith("sunday"))) (withHim++, (wonWith += w)); if (five.them.some((p) => p.id.startsWith("sunday"))) (against++, (wonAgainst += w)); run = gymAfter(run, w === 1);
}
const pc = (x: number, m: number) => (m ? `${Math.round((100 * x) / m)}% of ${m}` : "-");
console.log(`gym ${old ? "as it was" : "slower three"}, ${kind}, beaten [${had}]: won ${pc(won, n)}, ${(us / n).toFixed(1)}-${(them / n).toFixed(1)}, within five ${pc(close, n)}, a Sunday man with him ${pc(wonWith, withHim)}, against him ${pc(wonAgainst, against)}, ${(steps / n / 3600).toFixed(1)} min`);
