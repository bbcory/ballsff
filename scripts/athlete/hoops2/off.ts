// With the arcade look off nothing may change: one number for every joint of every man, and the ball, over whole stretches of play.
// hoops2/off.html, on this code and on the code before it: the numbers must be the same. (Both bodies; two games and one half court.)
if (localStorage.getItem("bb-arcade") !== "0") { localStorage.setItem("bb-arcade", "0"); location.reload(); await new Promise(() => undefined); }
const { arcadeMoves, loadAthletes } = await import("@/components/rebuild/athlete/athlete");
const { Court3D } = await import("@/components/rebuild/nba/gameday/court3d");
const { loadHero } = await import("@/components/rebuild/athlete/hero");
const { HoopSim } = await import("@/lib/rebuild/nba/play/sim");
await loadAthletes("nba");
if (new URLSearchParams(location.search).has("new")) await Promise.all([loadHero(1), loadHero(2)]);
const man = (i: number) => ({ id: "c" + i, n: "M Player", j: String(4 + i * 3), p: ["PG", "SG", "SF", "PF", "C"][i % 5], ht: 74 + (i % 5) * 3, wt: 190 + (i % 5) * 18, a: new Proxy({}, { get: () => 78, has: () => true }), td: { us: 50, t3: 40, rim: 60, fd: 50 } });
const team = (n: number) => Array.from({ length: 10 }, (_, i) => man(i + n));
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" }] as [never, never];
const out: string[] = []; let poses = 0;
for (const [seed, mode] of [[1, "half"], [3, "game"], [4, "game"]] as const) {
  const court = new Court3D(document.createElement("canvas"), kits[0], kits[1]) as any; court.resize(320, 180);
  const sim = new HoopSim((mode === "half" ? { seed, off: team(0).slice(0, 5), def: team(5).slice(0, 5), mode, human: [false, false] } : { seed, off: [], teams: [team(0), team(10)], mode, quarter: 3, human: [false, false] }) as never) as any;
  let h = 2166136261, seen = 0; const add = (x: number) => { h = Math.imul(h ^ Math.round(x * 1e5), 16777619) >>> 0; };
  for (let f = 0; f < 3000; f++) {
    sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); court.frame(sim, kits, 1 / 60, 0, false);
    for (const r of court.rigs) { r.root.position.toArray().forEach(add); add(r.root.rotation.y); for (const b of r.ath?.bones ?? []) { b.quaternion.toArray().forEach(add); } poses++; }
    court.ball.position.toArray().forEach(add);
  }
  out.push(`${mode} ${seed}: ${h.toString(16)}`);
}
document.body.append(Object.assign(document.createElement("pre"), { textContent: `arcade ${arcadeMoves()} | ${poses} poses | ${out.join(" | ")} OFF DONE` }));
