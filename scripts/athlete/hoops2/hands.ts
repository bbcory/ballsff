// Odd hands and overlaps, that the bar does not look for: bun scripts/athlete/hoops2/hands.ts nba-defense [ids…]
// Each move through the game's own Athlete, slight and big man. For each: how far a wrist is bent up or down and sideways (degrees; a real one
// goes about 80 and 35), an elbow or forearm in his body, head or thighs (inches), hand in the other hand or arm (inches from middle to
// middle: two big hands lying on each other are about 3), and for how much of it a hand is straight out, elbow locked (share).
import { readFileSync } from "node:fs";
import * as THREE from "three";
const { meshOf, movesOf } = await import("../bar");
const { Athlete, BI, Drive, jointsOf, lengthOf, loadAthletes } = await import("../../../src/components/rebuild/athlete/athlete");
const { buildOf } = await import("../../../src/lib/rebuild/nba/play/appearance");
void readFileSync;
export const LIMIT = { bend: 80, side: 38, elbow: 0.5, hands: 2.6, ball: 2.4 };
const NEAR = 8;
function inside(l: { p: Float32Array; n: Float32Array }, v: THREE.Vector3): number {
  const best: [number, number][] = [];
  for (let i = 0; i < l.p.length; i += 3) {
    const d = (l.p[i]! - v.x) ** 2 + (l.p[i + 1]! - v.y) ** 2 + (l.p[i + 2]! - v.z) ** 2;
    if (best.length < NEAR || d < best[NEAR - 1]![0]) { best.push([d, i]); best.sort((a, b) => a[0] - b[0]); if (best.length > NEAR) best.pop(); }
  }
  if (!best.length || best[0]![0] > 0.0081) return 0;
  let least = 9;
  for (const [d2, i] of best) {
    const d = (l.p[i]! - v.x) * l.n[i]! + (l.p[i + 1]! - v.y) * l.n[i + 1]! + (l.p[i + 2]! - v.z) * l.n[i + 2]!;
    if (d < 0.35 * Math.sqrt(d2)) return 0;
    least = Math.min(least, d);
  }
  return Math.min(least, Math.sqrt(best[0]![0]));
}
await loadAthletes("nba");
const [pack = "nba-defense", ...only] = process.argv.slice(2);
const [, list] = await movesOf(pack);
const H = 6.5, IN = 78, dt = 1 / 60;
const men = ([["slight", 73, 168], ["big", 84, 290]] as const).map(([name, h, w]) => { const b = buildOf(h, w); return { name, ath: new Athlete(H, b, "arcade", true), body: meshOf("nba", b), rest: jointsOf(b) }; });
const v = new THREE.Vector3(), M = new THREE.Matrix4(), W = (b: THREE.Bone) => b.getWorldPosition(new THREE.Vector3());
let bad = 0;
for (const m of list) {
  if (only.length && !only.includes(m.id)) continue;
  const w = { bend: [0, ""], side: [0, ""], elbow: [0, ""], hands: [99, ""], ball: [0, ""] } as Record<string, [number, string]>; let out = 0, all = 0, face = 0;
  const say = (k: string, x: number, at: string, less = false) => { if (less ? x < w[k]![0] : x > w[k]![0]) w[k] = [x, at]; };
  for (const { name, ath, body, rest } of men) {
    ath.stop(); ath.root.position.set(0, 0, 0); ath.root.rotation.y = 0;
    const T = lengthOf(m.id as never, true), n = Math.round(T * 60);
    ath.play(m.id as never, T, { hold: true, in: 1e-4 });
    for (let f = 0; f <= n; f++) {
      ath.seek(m.loop ? (f / n) % 1 : f / n);
      ath.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: f === 0, clock: f * dt, seed: 0.3, hoops: true, stand: "idle" as never });
      const d = new Drive(); d.look = 0; ath.finish(d, dt, f === 0); ath.flow(dt, f === 0); ath.root.updateMatrixWorld(true);
      if (f % 3) continue;
      const at = `${name} frame ${Math.round(f / 2)}`, P: THREE.Vector3[][] = [];
      for (const s of [0, 1] as const) {
        const a = s ? BI.armn : BI.armp, [sh, el, ha, fi] = [a, a + 1, a + 3, a + 4].map((b) => W(ath.bones[b]!)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
        const palm = new THREE.Vector3(); ath.palm(s, v, palm);
        const fore = ha.clone().sub(el).normalize(), hand = fi.clone().sub(ha).normalize(); palm.addScaledVector(hand, -palm.dot(hand)).normalize();
        const across = palm.clone().cross(hand);
        const deg = THREE.MathUtils.radToDeg, side = s ? "right" : "left";
        say("side", Math.abs(deg(Math.asin(THREE.MathUtils.clamp(fore.dot(across), -1, 1)))), `${side} ${at}`);
        say("bend", Math.abs(deg(Math.atan2(fore.dot(palm), fore.dot(hand)))), `${side} ${at}`);
        P.push([el.clone().lerp(ha, 0.5), el.clone().lerp(ha, 0.8), ha, ha.clone().lerp(fi, 0.8)]);
        all++; if (el.clone().sub(sh).normalize().dot(fore) > Math.cos(0.3) && Math.abs(ha.y - sh.y) < 0.12 * H) out++;
        { const head = W(ath.bones[BI.head]!); head.y += 0.03 * H; const q = ath.root.worldToLocal(ha.clone().lerp(fi, 0.6)).sub(ath.root.worldToLocal(head)); if (q.z > 0 && Math.abs(q.x) < 0.07 * H && Math.abs(q.y) < 0.09 * H) face++; }
        for (const [what, p] of [["elbow", el], ["forearm", el.clone().lerp(ha, 0.35)], ["forearm", el.clone().lerp(ha, 0.7)]] as const)
          for (const b of [BI.hips, BI.spine, BI.chest, BI.head, BI.thighp, BI.thighn]) {
            v.copy(p).applyMatrix4(M.copy(ath.bones[b]!.matrixWorld).invert()).divideScalar(H).add(rest[b]!);
            say("elbow", inside(body[b]!, v) * IN, `${side} ${what} in ${b === BI.head ? "head" : b >= BI.thighp ? "thigh" : "body"} ${at}`);
          }
      }
      // The ball as drawn, off the palm of a hand that has all of it (the game puts it there, but only from where it is drawn).
      const has = ath.holding(), b = new THREE.Vector3();
      // With one hand on it the ball goes to that palm in the game (player3d.ts), wherever it was drawn: only a long way off would show.
      const lone = !!has && Math.min(has[0], has[1]) < 0.5;
      if (has && ath.ballIn(b)) for (const s of [0, 1] as const) if (has[s] > 0.95 && !(lone && Math.abs(ath.palm(s, v).distanceTo(ath.root.localToWorld(new THREE.Vector3().copy(b).multiplyScalar(H))) / H * IN - 5.2) < 7)) { ath.palm(s, v); say("ball", Math.abs((v.distanceTo(ath.root.localToWorld(b.clone().multiplyScalar(H))) / H) * IN - 5.2), `${s ? "right" : "left"} ${at}`); }
      for (const [i, p] of P[0]!.entries()) for (const [j, q] of P[1]!.entries()) if (i > 1 || j > 1) say("hands", (p.distanceTo(q) / H) * IN, at, true);
    }
  }
  const why = [w["bend"]![0] > LIMIT.bend && `wrist bent ${w["bend"]![0].toFixed(0)} (${w["bend"]![1]})`, w["side"]![0] > LIMIT.side && `wrist sideways ${w["side"]![0].toFixed(0)} (${w["side"]![1]})`, w["elbow"]![0] > LIMIT.elbow && `${w["elbow"]![1]}: ${w["elbow"]![0].toFixed(1)} in`, w["hands"]![0] < LIMIT.hands && `hands ${w["hands"]![0].toFixed(1)} in apart (${w["hands"]![1]})`, w["ball"]![0] > LIMIT.ball && `ball ${w["ball"]![0].toFixed(1)} in off his palm (${w["ball"]![1]})`].filter(Boolean);
  if (why.length) bad++;
  console.log(`${why.length ? "LOOK" : "ok  "} ${m.id.padEnd(10)} straight out ${(out / all * 100).toFixed(0).padStart(3)}%  face ${(face / all * 100).toFixed(0).padStart(3)}%  ${why.join("; ")}`);
}
console.log(`${pack}: ${bad} to look at`);
