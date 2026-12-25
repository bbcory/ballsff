// Do an arcade man's feet stay where they land? He goes at a steady speed, each way, with and without the ball and down on defense.
//   bun scripts/athlete/ground.ts        rows: speed (heights a second); numbers: how fast a foot he means to keep still travels (ft/s) /
//   one he doesn't, and how often; and how hard his feet change speed (338 is a jerk)
import { readFileSync } from "node:fs";
import * as THREE from "three";
const ROOT = new URL("../../", import.meta.url).pathname.replace(/^\/(\w:)/, "$1").replace(/%20/g, " ");
const store = new Map<string, string>();
Object.assign(globalThis, { window: { location: { search: "?arcade=1" }, localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, x: string) => void store.set(k, x) } }, fetch: async (u: string) => new Response(readFileSync(`${ROOT}public${u}`)) });
const { Athlete, BI, Drive, loadAthletes } = await import("../../src/components/rebuild/athlete/athlete");
const { buildOf } = await import("../../src/lib/rebuild/nba/play/appearance");
await loadAthletes("nba");
const H = 6.5;
const dt = 1 / 60;
const v = new THREE.Vector3();
function go(speed: number, deg: number, o: { ball?: boolean; low?: boolean; turn?: number } = {}) {
  const ath = new Athlete(H, buildOf(79, 215), "arcade", true);
  const drive = new Drive();
  drive.look = 0;
  const was = [new THREE.Vector3(), new THREE.Vector3()];
  const a = (deg * Math.PI) / 180;
  const n = [0, 0, 0, 0];
  let worst = 0;
  const past = [BI.footp, BI.footn].map(() => [] as THREE.Vector3[]);
  for (let f = 0; f < 420; f++) {
    // (o.turn: his way changes all the time, as it does in a game.)
    const b = a + (o.turn ? Math.sin((f / 60) * 2.6) * o.turn : 0);
    const [vl, vf] = [Math.sin(b) * speed, Math.cos(b) * speed];
    ath.root.position.addScaledVector(v.set(vl, 0, vf), dt * H);
    ath.root.updateMatrixWorld(true);
    ath.move({ dt, vf, vl, af: 0, al: 0, low: !!o.low, ball: !!o.ball, safe: 1, snap: f === 0, clock: f * dt, seed: 0.3, hoops: true, stand: "idle" as never });
    ath.finish(drive, dt, f === 0);
    ath.flow(dt, f === 0);
    ath.root.updateMatrixWorld(true);
    // (And the hardest his feet change speed: heights a second, a second. The bar's line is 338.)
    [BI.footp, BI.footn].forEach((t, i) => {
      const h = past[i]!;
      h.push(ath.bones[t]!.getWorldPosition(new THREE.Vector3()).sub(ath.root.position).divideScalar(H));
      if (h.length > 3) h.shift();
      if (f > 90) worst = Math.max(worst, h[0]!.clone().addScaledVector(h[1]!, -2).add(h[2]!).length() * 3600);
    });
    [BI.toep, BI.toen].forEach((t, i) => {
      ath.bones[t]!.getWorldPosition(v);
      const s = Math.hypot(v.x - was[i]!.x, v.z - was[i]!.z) / dt;
      if (f > 90 && v.y < 0.024 * H && was[i]!.y < 0.024 * H) {
        const k = (ath as any).held[i] ? 0 : 2;
        n[k]++;
        n[k + 1] += s;
      }
      was[i]!.copy(v);
    });
  }
  return `${(n[1]! / Math.max(1, n[0]!)).toFixed(1)}/${(n[3]! / Math.max(1, n[2]!)).toFixed(0)}x${n[2]} ${Math.round(worst)}`.padEnd(15);
}
const ways: [string, number, object][] = [["ahead", 0, {}], ["ahead ball", 0, { ball: true }], ["45", 45, {}], ["side", 90, {}], ["side low", 90, { low: true }], ["45 low", 45, { low: true }], ["135 low", 135, { low: true }], ["back", 180, {}], ["back low", 180, { low: true }], ["side ball", 90, { ball: true }], ["45 ball", 45, { ball: true }], ["weaving", 0, { turn: 0.9 }], ["weave low", 90, { low: true, turn: 0.9 }]];
console.log("".padEnd(6) + ways.map((w) => w[0].padEnd(15)).join(""));
for (const s of [0.2, 0.4, 0.7, 1, 1.45, 1.9, 2.3, 2.8]) console.log(String(s).padEnd(6) + ways.map(([, d, o]) => go(s, d, o)).join(""));
