// How far anything of him moves in one picture through each dive, from the press to running again, without a picture: bun scripts/athlete/football/leaps.ts [dvDiag ...]
// As the game has him: he runs at full speed, faces as he faced at the press while he flies another way, and slides; both ways round, from 14 places in his stride, up at once, after
// lying there, and by JUMP. Yards on a man 2.9 yards tall; the limits are the snap meter's.
import * as THREE from "three";
import { BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { flatOut } from "@/components/rebuild/athlete/football-set";
import { want } from "@/components/rebuild/athlete/packs";
import { DIVES } from "@/components/rebuild/gameday/dives";
import { menOf } from "../bar";
const ids = process.argv.slice(2).filter((a) => !a.startsWith("--")), YD = 2.9, g = 1 / 60, AIR = 0.6;
await loadAthletes("nfl"); await loadAthletes("nba"); await want("nfl-dive"); await want("nfl-cut"); flatOut(true);
const man = menOf("nfl")[1]!, LIMIT = { "hips up": 0.17, "head": 0.23, "chest": 0.23, "left hand": 0.46, "right hand": 0.46, "left foot": 0.46, "right foot": 0.46 } as const;
const PART = { head: BI.head, chest: BI.chest, "left hand": BI.handp, "right hand": BI.handn, "left foot": BI.footp, "right foot": BI.footn } as const;
for (const [id, d] of Object.entries(DIVES).filter(([x]) => !ids.length || ids.includes(x))) {
  const most = new Map<string, { z: number; at: string }>();
  for (const flip of [false, true]) for (let k = 0; k < 14; k++) for (const how of ["at once", "stays", "JUMP"] as const) {
    const ath = man.fresh() as any, H = ath.H as number, a = (d.angle * Math.PI) / 180, UP = how === "at once" ? 0.75 : 1.4, LONG = how === "JUMP" ? 0.18 : 0.35;
    let [stage, past, doing] = [0, [] as THREE.Vector3[], ""];
    for (let i = 0; i < 190; i++) {
      const t = i * g - 0.9 - k * 0.0357, slide = t < AIR ? 1 : 0.5 * Math.max(0, 1 - (t - AIR) / 0.3), off = Math.max(0, Math.min(1, (t - UP - LONG + 0.12) / 0.12));
      const V = 9.3 / YD, [vl, vf] = t < 0 ? [0, V] : t < UP ? [Math.sin(a) * V * 1.1 * slide * (flip ? -1 : 1), Math.cos(a) * V * 1.1 * slide] : [0, V * 0.85 * off];
      const u = t / AIR, up = u > 0 && u < 1 ? (u < 1 / 3 ? 0.17 * Math.sin((u * 3 * Math.PI) / 2) : 0.17 * Math.cos(((u - 1 / 3) * 1.5 * Math.PI) / 2)) : 0;
      if (!stage && t >= 0) (stage = 1), ath.play((doing = id), d.frames / 30, { in: 0.08, hold: true, mirror: flip });
      if (stage === 1 && how !== "at once" && t >= d.frames / 30) (stage = 2), ath.play((doing = d.stay), 2, { in: 0.1, hold: true, mirror: flip });
      if (stage && stage < 3 && t >= UP) (stage = 3), ath.play((doing = how === "JUMP" ? d.pop : d.up), LONG, { in: 0.08, out: 0.13, mirror: flip });
      if (stage === 3 && !ath.playing) doing = "running";
      ath.root.position.x += vl * H * g; ath.root.position.z += vf * H * g; ath.root.updateMatrixWorld(true);
      ath.move({ dt: g, vf, vl, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: "light" });
      ath.turning = !!ath.playing; const soles = ath.lift; if (up > 0) (ath.lift = soles + up), (ath.grounded = true);
      const D = new Drive(); D.look = 0; ath.finish(D, g, i === 0); if (up > 0) (ath.lift = soles), (ath.grounded = false);
      ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
      const now = ath.bones.map((b: THREE.Object3D) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)) as THREE.Vector3[];
      if (t > -0.05) {
        const d0 = now[0]!.clone().sub(past[0]!), put = (n: string, z: number) => { if (z > (most.get(n)?.z ?? 0)) most.set(n, { z, at: `${t.toFixed(2)} ${doing}` }); };
        put("hips up", Math.abs(d0.y)); for (const [n, j] of Object.entries(PART)) put(n, now[j]!.clone().sub(past[j]!).sub(d0).length());
      }
      past = now;
    }
  }
  const all = [...most].map(([n, m]) => ({ n, ...m, over: m.z / LIMIT[n as keyof typeof LIMIT] })).sort((x, y) => y.over - x.over);
  console.log(`${all[0]!.over > 1 ? "OVER " : "fine "} ${id.padEnd(8)} ${all.slice(0, 4).map((x) => `${x.n} ${x.z.toFixed(2)} of ${LIMIT[x.n as keyof typeof LIMIT]} (${x.at})`).join("   ")}`);
}
