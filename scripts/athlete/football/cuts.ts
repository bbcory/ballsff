// The cuts of free football on a plain man, carried as the rules carry him (play/air.ts): football/cuts.html[?only=ckBack&save=sheets/cuts][&slow=1 without the drawing]
// Two rows a cut, from behind (behind the way he comes) and from the front quarter. The camera doesn't turn with him. Under them the most any joint moved in a sixtieth of a second.
import * as THREE from "three";
import { Show } from "../phone/moves";
import { BI, Drive, loadAthletes, type Athlete } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { packClip, want } from "@/components/rebuild/athlete/packs";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), g = 1 / 60, H = 6.5, YD = 2.05, TOP = 9.3, ACC = 32;
const { flatOut } = await import("@/components/rebuild/athlete/football-set"); flatOut(true);
await Promise.all([loadAthletes("nfl"), loadHero(1, true), q.has("old") ? null : want("nfl-cut"), want("nfl-routes")]);
/** Speed he comes with, degrees to his left, speed he wants (yards a second), how long the drawing is given (seconds). */
const CUTS: Record<string, [number, number, number, number?]> = { ckBack: [TOP, 176, TOP], ckWheel: [TOP, 135, TOP], ckStop: [TOP, 0, 0], ckOff: [0, 90, TOP], goFull: [TOP, 0, TOP], goRun: [6.5, 0, 6.5] };
const list = Object.entries(CUTS).filter(([id]) => !q.get("only") || q.get("only")!.split(",").includes(id)), bare = q.has("slow");
const cv = document.getElementById("c") as HTMLCanvasElement, [w, h, cols, foot] = [260, 230, 13, 40];
Object.assign(cv.style, { width: `${w}px`, height: `${h}px` });
const out = Object.assign(document.createElement("canvas"), { width: w * cols, height: list.length * (2 * h + foot) }), x2 = out.getContext("2d")!;
x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
for (const [k, [id, [v0, deg, go, long]]] of list.entries()) {
  const top = k * (2 * h + foot), most = [0, 0, 0, 0], slid: number[] = [], hips: number[] = [], at = id.startsWith("go") ? Array.from({ length: 13 }, (_, i) => i * 0.04) : [-0.07, 0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.36, 0.43, 0.5, 0.6, 0.75];
  for (const view of [0, 1]) {
    const s = new Show(cv, "nfl", id, 0, false) as any, ath = s.men[0].ath as Athlete, a = (deg * Math.PI) / 180, T = long ?? (packClip(id, "nfl")?.n ?? 15) / 30;
    s.ball.visible = false; s.r.setPixelRatio(1); s.r.setSize(w, h, false);
    let [n, vx, vz, dir, on] = [0, 0, v0, 0, false]; const past: THREE.Vector3[] = [];
    for (let i = 0; i < 240 && n < cols; i++) {
      const t = i * g - 1, [wx, wz] = t < 0 ? [0, v0] : [Math.sin(a) * go, Math.cos(a) * go], [ex, ez] = [wx - vx, wz - vz], far = Math.hypot(ex, ez), was = [vx, vz], old = dir;
      if (far > 1e-3) { const step = Math.min(far, ACC * (vx * ex + vz * ez < 0 ? 1.45 : 1) * g); (vx += (ex / far) * step), (vz += (ez / far) * step); }
      if (Math.hypot(vx, vz) > 0.6) { const d = Math.atan2(vx, vz) - dir; dir += Math.max(-11 * g, Math.min(11 * g, Math.atan2(Math.sin(d), Math.cos(d)))); }
      if (!on && t >= 0 && !bare && id.startsWith("ck")) (on = true), ath.play(id as never, T, { in: 0.05, out: 0.1 });
      const u = H / YD; ath.root.position.addScaledVector(new THREE.Vector3(vx, 0, vz), g * u); ath.root.rotation.y = dir; ath.root.updateMatrixWorld(true);
      const [c, z] = [Math.cos(dir), Math.sin(dir)], own = (x: number, y: number) => [(x * c - y * z) / YD, (x * z + y * c) / YD], [vl, vf] = own(vx, vz) as [number, number], [al, af] = own((vx - was[0]!) / g, (vz - was[1]!) / g) as [number, number];
      ath.move({ dt: g, vf, vl, af: af * 0.8, al: al * 0.8, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: "light", turn: (dir - old) / g } as never);
      ath.finish(new Drive(), g, i === 0); ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
      const now = ath.bones.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)), hip = now[0]!;
      if (t > -0.3 && past.length) {
        const d0 = hip.clone().sub(past[0]!), rel = (...js: number[]) => Math.max(...js.map((j) => now[j]!.clone().sub(past[j]!).sub(d0).length()));
        [Math.abs(d0.y), rel(BI.head, BI.chest), rel(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((v, j) => (most[j] = Math.max(most[j]!, v)));
      }
      if (t > 0 && past.length) { hips.push(hip.y / YD); for (const j of [BI.toep, BI.toen]) if (now[j]!.y < 0.03 * YD && past[j]!.y < 0.03 * YD) slid.push(Math.hypot(now[j]!.x - past[j]!.x, now[j]!.z - past[j]!.z) * 60); }
      past.splice(0, past.length, ...now);
      if (t >= at[n]! - 1e-6) {
        const eye = ath.root.position.clone().setY(2.9), away = 20, to = view ? new THREE.Vector3(0.75, 0, 0.66) : new THREE.Vector3(0.1, 0, -1).normalize();
        s.cam.aspect = w / h; s.cam.position.copy(eye).addScaledVector(to, away).setY(eye.y + away * 0.2); s.cam.lookAt(eye); s.cam.updateProjectionMatrix();
        for (const o of s.scene.children) if (o instanceof THREE.Mesh && o !== s.ball && o.geometry instanceof THREE.CircleGeometry) o.position.set(eye.x, 0, eye.z); else if (o instanceof THREE.GridHelper) o.position.set(Math.round(eye.x / 2) * 2, 0.01, Math.round(eye.z / 2) * 2);
        s.r.render(s.scene, s.cam); x2.drawImage(cv, n * w, top + view * h, w, h);
        x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(n ? `${t.toFixed(2)} ${ath.playing ?? ""}  ${Math.hypot(vx, vz).toFixed(1)}` : `${id}: ${view ? "front" : "behind"}`, n * w + 5, top + view * h + 14); n++;
      }
    }
    s.end();
  }
  x2.font = "14px monospace"; x2.fillStyle = [0.17, 0.23, 0.46].some((l, j) => most[j]! > l) ? "#ffb454" : "#9be29b";
  x2.fillText(`${id}  most in a sixtieth of a second, yards: hips up ${most[0]!.toFixed(2)} of 0.17   head, chest ${most[1]!.toFixed(2)} of 0.23   hands, feet ${most[2]!.toFixed(2)} of 0.46   a foot on the grass slides ${(slid.reduce((a, b) => a + b, 0) / Math.max(1, slid.length)).toFixed(1)} yards a second   hips ${Math.min(...hips).toFixed(2)} to ${Math.max(...hips).toFixed(2)}`, 8, top + 2 * h + 26);
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/cuts"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = `done ${list.length}`;
