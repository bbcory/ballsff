// Why did he snap? One man, frame by frame, round a moment meter.html complained of: hoops2/why.html?at=3:19.8:8,2:3.83:8 (seed : second : man).
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { BONES, JOINTS, PARENT } from "@/components/rebuild/athlete/athlete-data";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const man = (i: number) => ({ id: "c" + i, n: "M Player", j: String(4 + i * 3), p: ["PG", "SG", "SF", "PF", "C"][i % 5], ht: 74 + (i % 5) * 3, wt: 190 + (i % 5) * 18, a: new Proxy({}, { get: () => 78, has: () => true }), td: { us: 50, t3: 40, rim: 60, fd: 50 } });
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morristown", name: "Morris" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "HAR", city: "Harbor", name: "Harbor" }] as [never, never];
const court = new Court3D(document.getElementById("c") as HTMLCanvasElement, kits[0], kits[1]) as any; court.resize(320, 180);
/** Where the mixed pose itself has his hands, before anything is laid over it. */
const raw = (P: Float32Array) => { const Q: THREE.Quaternion[] = [], X: THREE.Vector3[] = []; BONES.forEach((_, i) => { const p = PARENT[i]!, q = new THREE.Quaternion().fromArray(P, i * 4); const j = new THREE.Vector3(...(JOINTS[i] as [number, number, number])); if (p < 0) { Q.push(q); X.push(new THREE.Vector3(P[100], P[101], P[102])); } else { Q.push(Q[p]!.clone().multiply(q)); X.push(X[p]!.clone().add(j.sub(new THREE.Vector3(...(JOINTS[p] as [number, number, number]))).applyQuaternion(Q[p]!))); } }); return [BI.handp, BI.handn].map((b) => X[b]!.toArray().map((x) => (x * 6.5).toFixed(2)).join(" ")); };
const lines: string[] = [], by = new Map<number, [number, number][]>();
for (const a of (q.get("at") ?? "3:19.8:8").split(",")) { const [s, t, w] = a.split(":").map(Number); (by.get(s!) ?? by.set(s!, []).get(s!)!).push([t!, w!]); }
for (const [seed, list] of by) {
  const sim = new HoopSim({ seed, off: [0, 1, 2, 3, 4].map(man), def: [5, 6, 7, 8, 9].map(man), mode: "half", human: [false, false] } as never) as any;
  const last = Math.max(...list.map((l) => l[0])) * 60 + 6;
  for (let f = 0; f < last; f++) {
    sim.step(); court.events(sim, sim.events.splice(0)); court.frame(sim, kits, 1 / 60, 0, false);
    for (const [t, w] of list) if (Math.abs(f - t * 60) <= Number(q.get("n") ?? 4)) {
      const rig = court.rigs[w], ath = rig.ath, e = sim.ents[w], st = ath.strides; ath.root.updateMatrixWorld(true);
      const h = [BI.handp, BI.handn].map((b) => ath.root.worldToLocal(ath.bones[b].getWorldPosition(new THREE.Vector3())).toArray().map((x: number) => x.toFixed(2)).join(" "));
      const hd = ath.bones[BI.head].getWorldPosition(new THREE.Vector3()), hp = ath.bones[0].getWorldPosition(new THREE.Vector3());
      lines.push(`${seed}:${t}:${w} f${f} head ${hd.toArray().map((x: number) => x.toFixed(2)).join(" ")} hips ${hp.toArray().map((x: number) => x.toFixed(2)).join(" ")} yaw ${rig.yaw.toFixed(2)} bit ${rig.bit?.k} ${(ath.inMove ?? 0).toFixed(2)} ${ath.through.toFixed(2)} | L ${h[0]} | R ${h[1]} | raw L ${raw(ath.pose)[0]} R ${raw(ath.pose)[1]} arm ${Array.from(ath.pose.slice(BI.armp * 4, BI.armp * 4 + 4) as Float32Array).map((x) => x.toFixed(2)).join(" ")} | playing ${ath.playing} k ${ath.one?.k?.toFixed(2)} cut ${!!ath.cut} | stood ${st?.stood} was ${st?.stoodWas} k ${st?.stoodK?.toFixed(2)} | v ${ath.going.toFixed(2)} low ${st?.low?.toFixed(2)} up ${ath.handsUp.toFixed(2)} | want ${JSON.stringify(rig.stood)}`);
    }
  }
}
document.body.append(Object.assign(document.createElement("pre"), { textContent: lines.join("\n") + "\nWHY DONE" }));
