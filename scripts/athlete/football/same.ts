// Is it the same to a hair? bun scripts/athlete/football/same.ts [an older copy of the app] : men of both sports going every which way, and every joint of every
// frame made into one number. Run it on two versions: the lines for the old look and for basketball have to be the same.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const HERE = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const ROOT = process.argv[2] ? `${process.argv[2].replace(/\\/g, "/").replace(/\/$/, "")}/` : HERE;
const store = new Map<string, string>();
const arcade = process.argv[3] === "arcade";
Object.assign(globalThis, { window: { location: { search: arcade ? "?arcade=1" : "" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, Drive, loadAthletes } = await import(`${ROOT}src/components/rebuild/athlete/athlete.ts`);
const { padBuild } = await import(`${ROOT}src/components/rebuild/gameday/body3d.ts`);
await Promise.all([loadAthletes("nfl"), loadAthletes("nba")]);
let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
for (const kind of ["nfl", "nba"] as const) for (const lib of kind === "nfl" ? (arcade ? [] : [null]) : arcade ? ["arcade"] : [null]) {
  s = 7;
  const hash = createHash("sha1");
  for (let man = 0; man < 6; man++) {
    const ath = new Athlete(6.5, kind === "nfl" ? padBuild(man / 5) : padBuild(0.2), null, lib === "arcade");
    const drive = new Drive();
    let [vf, vl, tf, tl, low] = [0, 0, 0, 0, false];
    for (let f = 0; f < 900; f++) {
      if (f % 45 === 0) [tf, tl, low] = rnd() < 0.2 ? [0, 0, low] : [rnd() * 4.4 - 1.4, rnd() * 3 - 1.5, rnd() < 0.4];
      const was = [vf, vl];
      vf += (tf - vf) * 0.12; vl += (tl - vl) * 0.12;
      ath.root.position.z += vf / 60; ath.root.position.x += vl / 60; ath.root.rotation.y += 0.02 * Math.sin(f / 40);
      ath.root.updateMatrixWorld(true);
      ath.move({ dt: 1 / 60, vf, vl, af: (vf - was[0]!) * 60, al: (vl - was[1]!) * 60, low, ball: false, snap: f === 0, clock: f / 60, seed: man / 6, turn: 0, ...(kind === "nba" ? { hoops: true } : {}) });
      ath.finish(drive, 1 / 60, f === 0);
      ath.root.updateMatrixWorld(true);
      for (const b of ath.bones) hash.update(new Float64Array(b.matrixWorld.elements));
    }
  }
  console.log(kind, lib ?? "plain", hash.digest("hex").slice(0, 8));
}
