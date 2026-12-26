// The high ball (pack nfl-high) on a plain man with a ball in his hands, on the clock of the rules: 0.56 s in the air, top at 0.26: football/highs.html[?save=sheets/highs]
// Two rows each: from behind and above, as the game's camera stands, and from the side. In every picture how much of the ball is in sight, of what would be without him.
import * as THREE from "three";
import { Show } from "../phone/moves";
import { BI, Drive, loadAthletes, type Athlete } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), g = 1 / 60, H = 6.5, YD = 2.9;
await Promise.all([loadAthletes("nfl"), loadHero(1, true), want("nfl-high")]);
const ROWS: [string, number, boolean][] = q.has("near") ? [["hiRun", 9.3, false]] : [["hiRun", 9.3, false], ["hiUp", 0, false], ["hiRun", 9.3, true]];
const cv = document.getElementById("c") as HTMLCanvasElement, [w, h, foot] = [260, 260, 32], at = [-0.05, 0.05, 0.1, 0.15, 0.2, 0.26, 0.3, 0.35, 0.4, 0.45, 0.52, 0.6, 0.75, 0.9], cols = at.length;
Object.assign(cv.style, { width: `${w}px`, height: `${h}px` });
const out = Object.assign(document.createElement("canvas"), { width: w * cols, height: ROWS.length * (2 * h + foot) }), x2 = out.getContext("2d")!; x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
/** The drawing's frame at a moment of the jump. */
const frame = (t: number) => (t < 0.26 ? (t / 0.26) * 10.5 : t < 0.56 ? 10.5 + ((t - 0.26) / 0.3) * 12 : 22.5 + (t - 0.56) * 30);
const tiny = Object.assign(document.createElement("canvas"), { width: w, height: h }), x3 = tiny.getContext("2d", { willReadFrequently: true })!;
for (const [k, [id, speed, flip]] of ROWS.entries()) {
  const top = k * (2 * h + foot), most = [0, 0, 0];
  for (const view of [0, 1]) {
    const s = new Show(cv, "nfl", id, 0, false) as any, ath = s.men[0].ath as Athlete, ball = s.ball as THREE.Mesh; s.r.setPixelRatio(1); s.r.setSize(w, h, false);
    // (As big in his hands as the game's: as the drawings reckon with it.)
    ball.geometry = new THREE.SphereGeometry(1, 24, 16); ball.scale.set(0.043 * H, 0.043 * H, 0.07 * H);
    const brown = new THREE.MeshStandardMaterial({ color: "#7a3d1c", roughness: 0.6 }), pink = new THREE.MeshBasicMaterial({ color: "#ff00ff" }); let [n, on] = [0, false], past: THREE.Vector3[] = [];
    for (let i = 0; i < 200 && n < cols; i++) {
      const t = i * g - 1, up = t > 0.03 && t < 0.56 ? 0.34 * (1 - ((t - 0.265) / (t < 0.265 ? 0.235 : 0.295)) ** 2) : 0, v = speed / YD;
      ath.root.position.z += v * H * g; ath.root.updateMatrixWorld(true);
      if (!on && t >= 0) (on = true), ath.play(id as never, 36 / 30, { in: 0.05, out: 0.2, hold: true, mirror: flip });
      if (on) ath.seek(Math.min(1, frame(t) / 35));
      ath.move({ dt: g, vf: v, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: "light" } as never);
      const soles = ath.lift; if (up > 0) (ath.lift = soles + up), (ath.grounded = true);
      const d = new Drive(); d.look = 0; ath.finish(d, g, i === 0); if (up > 0) (ath.lift = soles), (ath.grounded = false);
      ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
      const now = ath.bones.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H));
      if (t > -0.1) { const d0 = now[0]!.clone().sub(past[0]!), rel = (...js: number[]) => Math.max(...js.map((j) => now[j]!.clone().sub(past[j]!).sub(d0).length())); [Math.abs(d0.y), rel(BI.head, BI.chest), rel(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((z, j) => (most[j] = Math.max(most[j]!, z))); }
      past = now;
      if (t < at[n]! - 1e-6) continue;
      // The ball: between his palms while both have it, then in the hand on its side.
      const f = frame(t), [a, b, na, nb] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3]; ath.palm(0, a, na); ath.palm(1, b, nb);
      const [mine, his, nm, nh] = flip ? [b, a, nb, na] : [a, b, na, nb]; mine.addScaledVector(nm, 0.043 * H); his.addScaledVector(nh, 0.043 * H);
      const alone = Math.max(0, Math.min(1, (f - 19.5) / 3)); ball.position.copy(mine).lerp(his, 0.5 * (1 - alone)); ball.visible = f >= 7.9; ball.rotation.set(f < 18 ? -1.2 : -0.2, 0, 0);
      const eye = ath.root.position.clone().setY(q.has("near") ? up * H + (f < 17 ? 7 : 5) : 3.4 + up * H * 0.55), dist = q.has("near") ? 12 : 25, dir = view ? new THREE.Vector3(1, 0, 0.1).normalize() : new THREE.Vector3(0.05, 0, -1).normalize();
      s.cam.aspect = w / h; s.cam.position.copy(eye).addScaledVector(dir, dist).setY(eye.y + dist * (view ? 0.1 : 0.32)); s.cam.lookAt(eye); s.cam.updateProjectionMatrix();
      for (const o of s.scene.children) if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry) o.position.set(eye.x, 0, eye.z); else if (o instanceof THREE.GridHelper) o.position.set(0, 0.01, Math.round(eye.z / 2) * 2);
      const count = () => { s.r.render(s.scene, s.cam); x3.drawImage(cv, 0, 0, w, h); const p = x3.getImageData(0, 0, w, h).data; let c = 0; for (let j = 0; j < p.length; j += 4) if (p[j]! > 180 && p[j + 1]! < 70 && p[j + 2]! > 180) c++; return c; };
      let seen = ""; if (ball.visible) { ball.material = pink; const got = count(); ath.root.visible = false; const all = count(); ath.root.visible = true; seen = `${Math.round((100 * got) / Math.max(1, all))}%`; ball.material = brown; }
      s.r.render(s.scene, s.cam); x2.drawImage(cv, n * w, top + view * h, w, h); x2.font = "13px sans-serif"; x2.fillStyle = "#fff"; x2.fillText(n ? `${t.toFixed(2)}  frame ${f.toFixed(0)}` : `${id}${flip ? " turned over" : ""}, ${view ? "side" : "behind"}`, n * w + 5, top + view * h + 15);
      x2.font = "bold 16px sans-serif"; x2.fillStyle = "#ffd84a"; x2.fillText(seen, n * w + w - 48, top + view * h + 17); n++;
    }
    s.end();
  }
  x2.font = "14px monospace"; x2.fillStyle = [0.17, 0.23, 0.46].some((l, j) => most[j]! > l) ? "#ffb454" : "#9be29b";
  x2.fillText(`${id}  most in 1/60 s, yards on a man 2.9 yards tall: hips up ${most[0]!.toFixed(2)} of 0.17   head, chest ${most[1]!.toFixed(2)} of 0.23   hands, feet ${most[2]!.toFixed(2)} of 0.46   (yellow: how much of the ball is in sight)`, 8, top + 2 * h + 21);
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/highs"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = "done";
