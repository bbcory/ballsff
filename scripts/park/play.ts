/**
 * Park: who wins? A squad of three (one scripted person and two computer teammates, or nobody at all) against the computer's teams.
 *   bun scripts/park/play.ts <team id | all> <good | average | masher | lazy | none> [games] [first seed]
 * STEER=1 keeps the person's thumb on the stick on defense. ONES=1 plays ones and twos. V=1 prints every game.
 */
import { makeRng } from "../../src/lib/games/rng";
import { ParkGame } from "../../src/lib/park/game/game";
import { gymSides, parkOverall, parkSquad } from "../../src/lib/park/game/squad";
import { man, PARK_TEAMS, testSquad } from "../../src/lib/park/game/teams";
import { ParkThumb, type Skill } from "../../src/lib/park/game/thumbs";

const [TEAM = "all", WHO = "good", N = "20", FROM = "1"] = process.argv.slice(2);
// OVR=57: the person is a guard rated about that (every rating moved by the same amount), with teammates fitted to him.
const squad = () => {
  const want = Number(process.env["OVR"] ?? 0);
  if (!want) return parkSquad();
  let by = 0;
  let me = man("you", "You", 1, "guard");
  for (let k = 0; k < 60 && parkOverall(me) !== want; k++) {
    by += parkOverall(me) < want ? 1 : -1;
    me = man("you", "You", 1, "guard");
    me.a = Object.fromEntries(Object.entries(me.a).map(([a, v]) => [a, Math.max(30, Math.min(99, v + by))])) as typeof me.a;
  }
  return parkSquad(me);
};
const env = process.env;
console.log(`park-game ${env["COMMIT"] ?? ""} ${TEAM} ${WHO} ${N} games from seed ${FROM}${env["STEER"] ? " steering" : ""}${env["ONES"] ? " ones and twos" : ""}`);
for (const t of PARK_TEAMS) {
  if (TEAM !== "all" && TEAM !== t.id) continue;
  const R = { wins: 0, us: 0, them: 0, sec: 0, trips: 0, stuck: 0, mine: 0, shots: 0, pass: 0, stl: 0, blk: 0, down: 0, how: {} as Record<string, number>, close: 0, kinds: {} as Record<string, number[]>, tr: [0, 0], ch: [0, 0, 0], sh: [0, 0, 0], tov: [0, 0], orb: [0, 0] };
  const games = Number(N);
  for (let g = 0; g < games; g++) {
    const seed = Number(FROM) + g;
    // GYM=1: the Old Gym, five on five on the whole floor (the team named only decides who has "been beaten").
    const sides = env["GYM"] ? gymSides(null, [t.id], seed, PARK_TEAMS) : null;
    const game = new ParkGame({ seed, squad: sides ? sides.squad : squad(), seats: WHO === "none" ? [] : [sides ? sides.squad.findIndex((p) => p.id === "you") : 0], foe: t.id, ...(sides ? { gym: { them: sides.them } } : {}), ...(env["ONES"] ? { ones: true } : {}) });
    const thumb = WHO === "none" ? null : new ParkThumb(game, makeRng(seed * 31 + 1), WHO as Skill, !!env["STEER"]);
    const sim = game.sim;
    let seen = 0;
    while (!game.over && sim.n < 60 * 60 * 30) {
      thumb?.press();
      game.step();
      for (; seen < sim.events.length; seen++) {
        const e = sim.events[seen]! as any;
        if (e.k === "make") {
          const who = sim.ents[e.e]!;
          const key = `${who.team ? "them" : "us"} ${e.oop ? "oop" : e.pts === 3 ? "three" : e.kind}`;
          R.how[key] = (R.how[key] ?? 0) + 1;
          if (who.team === 0 && who.pl.id === "you") R.mine += e.pts;
        } else if (e.k === "trip") (R.trips++, R.tr[sim.offTeam]++);
        else if (e.k === "reb" && e.off) R.orb[sim.ents[e.e]!.team]++;
        else if (e.k === "clock") R.tov[sim.offTeam]++;
        else if (e.k === "steal") (R.stl++, R.tov[sim.ents[e.e]!.team]++);
        else if (e.k === "block") R.blk++;
        else if (e.k === "down") R.down++;
        else if (e.k === "pass") R.pass++;
        else if (e.k === "release") {
          R.shots++;
          const w = sim.ents[e.e]!;
          const k = w.team ? 2 : w.pl.id === "you" ? 0 : 1;
          R.sh[k]++;
          R.ch[k] += e.chance * (e.three ? 3 : 2);
          const key = `${k === 0 ? "person" : k === 1 ? "mates" : "them"} ${e.three ? "three" : e.kind}`;
          const m = (R.kinds[key] ??= [0, 0, 0]);
          m[0]++;
          m[1] += e.chance;
          m[2] += e.base;
        }
      }
    }
    if (!game.over) R.stuck++;
    if (game.winner === 0) R.wins++;
    R.us += sim.score[0];
    R.them += sim.score[1];
    R.sec += sim.n / 60;
    if (Math.abs(sim.score[0] - sim.score[1]) <= 4) R.close++;
    if (env["V"]) console.log(`  seed ${seed}: ${sim.score[0]}-${sim.score[1]} in ${Math.round(sim.n / 60)}s, ${sim.trips} trips`);
  }
  const f = (v: number, d = 1) => (v / games).toFixed(d);
  const pm = Math.round(100 * Math.sqrt(0.25 / games) * 1.96);
  console.log(`${t.level} ${t.name.padEnd(15)} squad wins ${String(Math.round((100 * R.wins) / games)).padStart(3)}% (±${pm})  ${f(R.us)}-${f(R.them)}  ${f(R.sec, 0)}s  a trip ${(R.us / R.tr[0]).toFixed(2)} v ${(R.them / R.tr[1]).toFixed(2)}  shots (worth): person ${f(R.sh[0])} (${(R.ch[0] / R.sh[0]).toFixed(2)}) mates ${f(R.sh[1])} (${(R.ch[1] / R.sh[1]).toFixed(2)}) them ${f(R.sh[2])} (${(R.ch[2] / R.sh[2]).toFixed(2)})  person ${f(R.mine)} pts  lost ${f(R.tov[0])}-${f(R.tov[1])}  2nd ${f(R.orb[0])}-${f(R.orb[1])}  within 4: ${Math.round((100 * R.close) / games)}%${R.stuck ? `  NOT FINISHED ${R.stuck}` : ""}`);
  if (env["V"]) console.log("    shots a game (chance, before timing):", Object.entries(R.kinds).sort().map(([k, v]) => `${k} ${f(v[0]!)} (${(v[1]! / v[0]!).toFixed(2)}, ${(v[2]! / v[0]!).toFixed(2)})`).join("; "));
  if (env["V"]) console.log("   ", Object.entries(R.how).sort().map(([k, v]) => `${k} ${f(v)}`).join(", "));
}
