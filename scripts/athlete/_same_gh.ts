import { createHash } from "node:crypto"; import { readFileSync } from "node:fs";
const root = process.argv[2]!; const got: string[] = [];
(globalThis as any).fetch = async (u: string) => { got.push(u.split("/").pop()!); return new Response(readFileSync(root + "/public" + u)); };
const A = await import(root + "/src/components/rebuild/athlete/athlete.ts");
const { CLIPS } = await import(root + "/src/components/rebuild/athlete/athlete-data.ts");
const { FOOTBALL } = await import(root + "/src/components/rebuild/athlete/football-data.ts");
await A.loadAthletes("nba"); await A.loadAthletes("nfl");
console.log("loaded", got.sort().join(" "));
for (const sport of ["nba", "nfl"]) {
  const h = createHash("sha256"); let n = 0;
  const ids = sport === "nba" ? Object.keys(CLIPS) : Object.keys(FOOTBALL);
  for (let man = 0; man < 4; man++) {
    const a = new A.Athlete(6.5, undefined, sport === "nba" ? "eased" : null);
    for (let f = 0; f < 6000; f++) {
      const t = f / 60, v = Math.max(0, 1.7 + 2 * Math.sin(t * 0.7 + man)), w = t * 0.6 + man;
      if (f % 90 === 40) a.play(ids[(f / 90 * 7 + man * 13 | 0) % ids.length], undefined, { mirror: f % 180 < 90, top: f % 270 < 90 });
      if (sport === "nfl" && f % 400 === 10) a.base(f % 800 < 400 ? "stQbGun" : null, false, 0.2, 1);
      a.move({ dt: 1 / 60, vf: v * Math.cos(w), vl: v * Math.sin(w), af: 8 * Math.cos(t * 3), al: 8 * Math.sin(t * 2), low: f % 700 > 450, ball: sport === "nba" && f % 900 > 500, hoops: sport === "nba", snap: f % 1500 === 0, clock: t, seed: man * 0.23, turn: Math.sin(t), ...(f % 900 > 500 && sport === "nba" ? { safe: f % 300 > 150 ? 1 : -1 } : {}) });
      h.update(Buffer.from(new Float32Array(a.pose).buffer)); n++;
    }
  }
  console.log(sport, n, "frames", h.digest("hex"));
}
