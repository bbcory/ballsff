// The dives of free football as the game plays them, on a plain man on a plain floor: football/dives.html[?only=dvSide&save=sheets/dives]
// Four rows a dive: he stays down, he is up at once; from behind (he runs away from us) and from the side. &short=1: up at once from both, and JUMP while he lies there. Carried and lifted here as the rules do it (play/air.ts):
// 0.6 s in the air, half his speed as he touches, gone in 0.3 s, up in 0.35. Under them the most any joint moved in a sixtieth of a second, next to what a body can.
import * as THREE from "three";
import { Show } from "../phone/moves";
import { BI, Drive, loadAthletes, type Athlete } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { DIVES } from "@/components/rebuild/gameday/dives";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), g = 1 / 60, H = 6.5, YD = 2.9, AIR = 0.6;
await Promise.all([loadAthletes("nfl"), loadHero(1, true), want("nfl-dive")]);
const list = Object.entries(DIVES).filter(([id]) => !q.get("only") || q.get("only")!.split(",").includes(id));
const cv = document.getElementById("c") as HTMLCanvasElement, [w, h, cols, foot] = [300, 230, 12, 44], short = q.has("short"), R = short ? 3 : 4;
Object.assign(cv.style, { width: `${w}px`, height: `${h}px` });
const out = Object.assign(document.createElement("canvas"), { width: w * cols, height: list.length * (R * h + foot) }), x2 = out.getContext("2d")!;
x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
const NAMES = ["hips up", "head, chest", "hands, feet"], LIMIT = [0.17, 0.23, 0.46];
for (const [k, [id, d]] of list.entries()) {
  const top = k * (R * h + foot), most = [[0, 0], [0, 0], [0, 0]];
  for (const [row, [stays, side]] of ((short ? [[0, 0], [0, 1], [2, 1]] : [[1, 0], [0, 0], [1, 1], [0, 1]]) as [number, number][]).entries()) {
    const s = new Show(cv, "nfl", id, 0, false) as any, ath = s.men[0].ath as Athlete, a = (d.angle * Math.PI) / 180;
    s.ball.visible = false; s.r.setPixelRatio(1); s.r.setSize(w, h, false);
    const at = stays > 1 ? [-0.05, 0.1, 0.28, 0.56, 0.68, 0.9, 1.1, 1.24, 1.29, 1.34, 1.39, 1.5] : stays ? [-0.05, 0.05, 0.1, 0.17, 0.28, 0.42, 0.56, 0.68, 0.9, 1.4, 1.95, 2.2] : [-0.05, 0.05, 0.1, 0.17, 0.28, 0.42, 0.56, 0.66, 0.8, 0.9, 1, 1.07];
    const UP = stays > 1 ? 1.2 : stays ? 1.8 : 0.75, LONG = stays > 1 ? 0.18 : 0.35; let n = 0, stage = 0; const past: THREE.Vector3[] = [];
    for (let i = 0; i < 260 && n < cols; i++) {
      // The press is at 0.
      const t = i * g - 0.8, slide = t < AIR ? 1 : 0.5 * Math.max(0, 1 - (t - AIR) / 0.3), off = Math.max(0, Math.min(1, (t - UP - LONG + 0.23) / 0.14));
      // (To his left and ahead, heights a second.)
      const [vl, vf] = t < 0 ? [0, 3.3] : [Math.sin(a) * 3.1 * slide, Math.cos(a) * 3.1 * slide + (t < AIR ? 0.6 : 0) + 3 * off];
      const u = t / AIR, up = u > 0 && u < 1 ? 0.2 * 4 * u * (1 - u) : 0;
      if (!stage && t >= 0) (stage = 1), ath.play(id as never, d.frames / 30, { in: 0.05, hold: true });
      if (stage === 1 && stays && t >= d.frames / 30) (stage = 2), ath.play(d.stay as never, 2, { in: 0.1, hold: true });
      if (stage && stage < 3 && t >= UP) (stage = 3), ath.play((stays > 1 ? d.pop : d.up) as never, LONG, { in: 0.08, out: 0.07 });
      ath.root.position.addScaledVector(new THREE.Vector3(vl, 0, vf), g * H);
      ath.root.position.y = 0;
      ath.root.updateMatrixWorld(true);
      ath.move({ dt: g, vf: t < 0 || t > UP ? vf : 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: "light" });
      // (As stage3d.ts does it.)
      const soles = ath.lift; if (up > 0) (ath.lift = soles + up), (ath.grounded = true);
      ath.finish(new Drive(), g, i === 0);
      if (up > 0) (ath.lift = soles), (ath.grounded = false);
      ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]);
      ath.root.updateMatrixWorld(true);
      const now = ath.bones.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)), hip = now[0]!;
      if (i > 20 && past.length) {
        const was = past, d0 = hip.clone().sub(was[0]!), rel = (j: number) => now[j]!.clone().sub(was[j]!).sub(d0).length();
        const by = (...js: number[]) => Math.max(...js.map(rel));
        [Math.abs(d0.y), by(BI.head, BI.chest), by(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((v, j) => { if (v > most[j]![0]!) most[j] = [v, t]; });
      }
      past.splice(0, past.length, ...now);
      if (t >= at[n]! - 1e-6) {
        const eye = ath.root.position.clone().setY(2.6 + up * H * 0.4), far = 19.5;
        // (Behind him he runs away from us and dives to our left; at the side we stand where he dives past.)
        const dir = side ? new THREE.Vector3(-Math.cos(a) * 0.95 - 0.1, 0, Math.sin(a) * 0.95).normalize() : new THREE.Vector3(0.12, 0, -1).normalize();
        s.cam.aspect = w / h; s.cam.position.copy(eye).addScaledVector(dir, far).setY(eye.y + far * 0.17); s.cam.lookAt(eye); s.cam.updateProjectionMatrix();
        // (The floor goes with him.)
        for (const o of s.scene.children) if (o instanceof THREE.Mesh && o !== s.ball && o.geometry instanceof THREE.CircleGeometry) o.position.set(ath.root.position.x, 0, ath.root.position.z); else if (o instanceof THREE.GridHelper) o.position.set(Math.round(ath.root.position.x / 2) * 2, 0.01, Math.round(ath.root.position.z / 2) * 2);
        s.r.render(s.scene, s.cam);
        x2.drawImage(cv, n * w, top + row * h, w, h);
        x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(n ? `${t.toFixed(2)} ${ath.playing ?? ""}` : `${id}: ${["up at once", "stays down", "JUMP while he lies"][stays]}, ${side ? "side" : "behind"}`, n * w + 5, top + row * h + 14);
        n++;
      }
    }
    s.end();
  }
  x2.font = "14px monospace"; x2.fillStyle = most.some((m, j) => m[0]! > LIMIT[j]!) ? "#ffb454" : "#9be29b";
  x2.fillText(`${id}  most in a sixtieth of a second, yards on a man 2.9 yards tall: ` + most.map((m, j) => `${NAMES[j]} ${m[0]!.toFixed(2)} of ${LIMIT[j]} (at ${m[1]!.toFixed(2)} s)`).join("   "), 8, top + R * h + 26);
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/dives"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = `done ${list.length}`;
