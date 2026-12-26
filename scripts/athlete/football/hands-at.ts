// Where a man's hands are as the ball lands in every catch there is, core and packs, and as it meets a hand in every swat, played as the game plays them (his own legs running
// under a waist-up one): bun scripts/athlete/football/hands-at.ts writes src/components/rebuild/gameday/hands-at.ts. After new catches.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, Drive, lengthOf, loadAthletes } = await import("../../../src/components/rebuild/athlete/athlete");
const { packClip, want } = await import("../../../src/components/rebuild/athlete/packs");
const { padBuild } = await import("../../../src/components/rebuild/gameday/body3d");
const { CATCH_AT, isFootballMove, ONE_HAND, TUCK, WAIST_UP } = await import("../../../src/components/rebuild/gameday/football-moves");
await import("../../../src/components/rebuild/gameday/football-moves2");
await loadAthletes("nfl");
for (const p of ["nfl-catches", "nfl-coverage", "nfl-stars", "nfl-park"] as const) await want(p);
const H = 6.5;
const R = (0.158 * 1.5 * 0.98 * 0.62 * H) / (6.5 * 1);
const dt = 1 / 60;
const [a, b, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
/** Where his palms are at each frame up to `to`: right, left, and the ball's middle in one hand (ahead, right, up in heights). */
function play(id: string, top: boolean, to: number, come: number): Record<"right" | "left" | "one", THREE.Vector3>[] {
  const out: Record<"right" | "left" | "one", THREE.Vector3>[] = [];
  const N = top ? 6 : 1;
  const T = lengthOf(id as never);
  for (let k = 0; k < N; k++) {
    const build = padBuild(0.35);
    const ath = new Athlete(H, build, null, false);
    ath.pad(build);
    const drive = new Drive();
    drive.look = 0;
    const vf = top ? 2.4 : 0;
    // (He comes into it at a different point of his stride each time.)
    const before = 40 + k * 4;
    for (let f = 0; f <= before + to * 2; f++) {
      if (f === before) ath.play(id as never, T, { hold: true, in: come, top });
      if (f >= before) ath.seek((f - before) / 60 / T);
      ath.root.position.z += vf * dt * H;
      ath.root.updateMatrixWorld(true);
      ath.move({ dt, vf, vl: 0, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, arcade: "light" });
      ath.turning = !!ath.playing;
      ath.finish(drive, dt, f === 0);
      ath.quick = ath.playing ? 24 : 15;
      ath.steady(dt, !ath.playing ? 7.5 : /^sw/.test(id) ? 17 : 12, [f < 2, f < 2]);
      if (f < before || (f - before) % 2) continue;
      ath.root.updateMatrixWorld(true);
      const at = (out[(f - before) / 2] ??= { right: new THREE.Vector3(), left: new THREE.Vector3(), one: new THREE.Vector3() });
      // (Three's x is his left.)
      const put = (v: THREE.Vector3, into: THREE.Vector3) => into.addScaledVector(b.set(v.z - ath.root.position.z, ath.root.position.x - v.x, v.y - ath.root.position.y), 1 / (H * N));
      put(ath.palm(1, a, n), at.right);
      put(a.addScaledVector(n, R), at.one);
      put(ath.palm(0, a), at.left);
    }
  }
  return out;
}
const num = (v: THREE.Vector3) => v.toArray().map((x) => +x.toFixed(2) + 0);
const rows = Object.keys(TUCK)
  .filter((id) => isFootballMove(id) || packClip(id, "nfl"))
  .map((id) => {
    const p = play(id, WAIST_UP.has(id), CATCH_AT, 0.12)[CATCH_AT]!;
    return `  ${id}: [${num(ONE_HAND.has(id) ? p.one : p.right.add(p.left).multiplyScalar(0.5)).join(", ")}],\n`;
  });

// Swats: where the palm is as it goes through the ball (both palms' middle in the two-handed ones), and at which frame that is.
const HIT: Record<string, number> = { swOne: 10, swTwo: 11, swRake: 9, swDive: 10, swUp: 8, swSpike: 9, swTip: 8, swHack: 8, swHook: 9, swJab: 12, swFly: 10 };
const BOTH = new Set(["swTwo", "swSpike"]);
const swats = Object.entries(HIT).map(([id, f]) => {
  const p = play(id, false, 16, 0.08).map((x) => (BOTH.has(id) ? x.right.clone().add(x.left).multiplyScalar(0.5) : x.right));
  if (process.argv.includes("--show")) console.log(id, p.slice(4).map((v, i) => `${i + 4}:${num(v).join("/")}`).join("  "));
  return `  ${id}: [${[...num(p[f]!), f].join(", ")}],\n`;
});
writeFileSync(
  `${ROOT}src/components/rebuild/gameday/hands-at.ts`,
  `// Written by scripts/athlete/football/hands-at.ts, from the moves as the game plays them.\n/** Where the ball is in each catch as it lands in his hands: ahead of him, to his right and up, in his heights (before any flip). */\nexport const HANDS_AT: Readonly<Record<string, readonly [ahead: number, right: number, up: number]>> = {\n${rows.join("")}};\n/** The same for every hand on a pass: where the palm is as it goes through the ball, and at which frame of the move that is (30 a second). */\nexport const SWAT_AT: Readonly<Record<string, readonly [ahead: number, right: number, up: number, frame: number]>> = {\n${swats.join("")}};\n`,
);
console.log(rows.length, "catches,", swats.length, "swats");
