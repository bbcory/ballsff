// Running at full speed, one round of two steps, from the side and from behind, with a mark on the grass for every step: football/runs.html[?old=1&save=sheets/runs]
// A line in a mark = how far that foot slid while it was down. Under each: the slide in yards a second, and the most anything moved in a sixtieth of a second.
// The last rows speed up from a jog to his top in a second and a half: `up`.
import * as THREE from "three";
import { Show } from "../phone/moves";
import { BI, Drive, loadAthletes, type Athlete } from "@/components/rebuild/athlete/athlete";
import { flatOut } from "@/components/rebuild/athlete/football-set";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), g = 1 / 60, H = 6.5, YD = 2.05, old = q.has("old");
await Promise.all([loadAthletes("nfl"), loadHero(1, true), want("nfl-cut")]);
flatOut(!old);
const ROWS: [string, number, "light" | "heavy", number, number][] = [["a fast receiver, 9.8", 0, "light", 9.8, 9.8], ["a receiver, 6.5", 0, "light", 6.5, 6.5], ["a big lineman, 7.6", 2, "heavy", 7.6, 7.6], ["a receiver, 4 up to 9.8", 0, "light", 4, 9.8], ["a lineman, 3 up to 7.6", 2, "heavy", 3, 7.6]];
const cv = document.getElementById("c") as HTMLCanvasElement, [w, h, cols, foot] = [280, 230, 12, 34]; Object.assign(cv.style, { width: `${w}px`, height: `${h}px` });
const lines = ROWS.flatMap((r) => (r[3] === r[4] ? [[r, 0], [r, 1]] : [[r, 0]])) as [(typeof ROWS)[number], number][];
const out = Object.assign(document.createElement("canvas"), { width: w * cols, height: lines.length * (h + foot) }), x2 = out.getContext("2d")!; x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
for (const [k, [[name, size, how, from, to], view]] of lines.entries()) {
  const s = new Show(cv, "nfl", "ctJump", size, false) as any, ath = s.men[0].ath as Athlete, top = k * (h + foot), up = from !== to;
  s.ball.visible = false; s.r.setPixelRatio(1); s.r.setSize(w, h, false);
  const most = [0, 0, 0], slid: number[] = [], steps: number[] = [], hips: number[] = [], lean: number[] = [], elbow: number[] = []; let n = 0, past: THREE.Vector3[] = [];
  const down: ({ at: THREE.Vector3; mark: THREE.Mesh; t: number } | null)[] = [null, null];
  for (let i = 0; i < 400 && n < cols; i++) {
    const t = i * g - 2, v = up ? from + (to - from) * Math.max(0, Math.min(1, t / 1.5)) : from;
    ath.root.position.z += (v / YD) * H * g; ath.root.updateMatrixWorld(true);
    ath.move({ dt: g, vf: v / YD, vl: 0, af: up && t > 0 && t < 1.5 ? ((to - from) / 1.5 / YD) * 0.8 : 0, al: 0, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: how } as never);
    // (Loosely closed: the stage would have to say so.)
    if (!old) ath.shape[0] = ath.shape[1] = v > 5.5 ? "fist" : "easy";
    ath.finish(new Drive(), g, i === 0); ath.steady(g, Number(q.get("arms") ?? 7.5), [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
    const now = ath.bones.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)), hip = now[0]!, chest = now[BI.chest]!;
    if (t > -0.5) {
      const d0 = hip.clone().sub(past[0]!), rel = (...js: number[]) => Math.max(...js.map((j) => now[j]!.clone().sub(past[j]!).sub(d0).length()));
      [Math.abs(d0.y), rel(BI.head, BI.chest), rel(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((x, j) => (most[j] = Math.max(most[j]!, x)));
      const [ua, ub, uc] = [BI.armn, BI.foren, BI.handn].map((j) => now[j]!) as [THREE.Vector3, THREE.Vector3, THREE.Vector3]; elbow.push(ua.clone().sub(ub).angleTo(uc.clone().sub(ub)) * 57.3);
      hips.push(hip.y / YD); lean.push(Math.atan2(chest.z - hip.z, chest.y - hip.y) * 57.3);
      for (const f of [0, 1] as const) {
        const j = f ? BI.toen : BI.toep, toe = now[j]!, was = down[f];
        // (On the grass: as low as a toe gets, for as long as the game says that it's down.)
        if (ath.held[f] && toe.y < 0.035 * YD) {
          if (was) (slid.push(Math.hypot(toe.x - past[j]!.x, toe.z - past[j]!.z) / g), was.mark.scale.setZ(1 + (Math.hypot(toe.x - was.at.x, toe.z - was.at.z) * H) / YD / 0.8));
          else {
            const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: f ? 0xffffff : 0xffe14a })); mark.position.set(toe.x * (H / YD), 0.03, toe.z * (H / YD)); s.scene.add(mark);
            down[f] = { at: toe.clone(), mark, t }; steps.push(t);
          }
        } else down[f] = null;
      }
    }
    past = now;
    const at = up ? n * 0.15 : (n * (how === "heavy" ? 0.46 : 0.43)) / (cols - 1);
    if (t >= at - 1e-6) {
      const eye = ath.root.position.clone().setY(2.7), away = 21, dir = view ? new THREE.Vector3(0.05, 0, -1).normalize() : new THREE.Vector3(-1, 0, 0.12).normalize();
      s.cam.aspect = w / h; s.cam.position.copy(eye).addScaledVector(dir, away).setY(eye.y + away * 0.16); s.cam.lookAt(eye); s.cam.updateProjectionMatrix();
      for (const o of s.scene.children) if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry) o.position.set(eye.x, 0, eye.z); else if (o instanceof THREE.GridHelper) o.position.set(0, 0.01, Math.round(eye.z / 2) * 2);
      s.r.render(s.scene, s.cam); x2.drawImage(cv, n * w, top, w, h); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(n ? `${t.toFixed(2)} s${up ? `  ${v.toFixed(1)}` : ""}` : `${old ? "BEFORE  " : ""}${name}`, n * w + 5, top + 14); n++;
    }
  }
  const gaps = steps.slice(1).map((x, i) => x - steps[i]!), avg = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  x2.font = "14px monospace"; x2.fillStyle = "#9be29b";
  x2.fillText(`${name}: a foot that's down slides ${avg(slid).toFixed(2)} yd/s on average, ${Math.max(0, ...slid).toFixed(2)} at most   steps every ${Math.min(...gaps).toFixed(2)} to ${Math.max(...gaps).toFixed(2)} s   hips ${Math.min(...hips).toFixed(2)} to ${Math.max(...hips).toFixed(2)}   leans ${avg(lean).toFixed(0)} deg   elbow ${Math.min(...elbow).toFixed(0)} to ${Math.max(...elbow).toFixed(0)} deg   most in 1/60 s: hips up ${most[0]!.toFixed(2)}, head ${most[1]!.toFixed(2)}, hands and feet ${most[2]!.toFixed(2)}`, 8, top + h + 22);
  s.end();
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/runs"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = "done";
