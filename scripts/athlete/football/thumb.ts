// What his thumb does and what is seen of it: the choosing (gameday/cuts.ts) on the real rules of free football (play/air.ts), a plain man: football/thumb.html[?save=sheets/thumb&seed=0&none=1]
// The camera stands behind and to the side and doesn't turn. Under each row: what he made, and the most that anything moved in a sixtieth of a second, and when.
import * as THREE from "three";
import { Show } from "../phone/moves";
import { BI, Drive, loadAthletes, type Athlete } from "@/components/rebuild/athlete/athlete";
import { flatOut } from "@/components/rebuild/athlete/football-set";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { has, packClip, want } from "@/components/rebuild/athlete/packs";
import { Cuts } from "@/components/rebuild/gameday/cuts";
import { newAir, newMan, stepAir } from "@/lib/rebuild/play/air";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), g = 1 / 60, H = 6.5, YD = 2.9, N = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([loadAthletes("nfl"), loadHero(1, true), want("nfl-cut"), want("nfl-routes")]); flatOut(true);
const way = (deg: number, len = 1): [number, number] => [Math.sin((deg * Math.PI) / 180) * len, Math.cos((deg * Math.PI) / 180) * len];
const ROWS: [string, (t: number) => [number, number], number][] = [
  ["90 right, and at once 90 left", (t) => way(t < 0 ? 0 : t < 0.17 ? 90 : -90), 0.075],
  ["zigzag, 45 each way", (t) => way(t < 0 ? 0 : t < 0.35 ? 45 : t < 0.7 ? -30 : 40), 0.085],
  ["out: 90 left, full speed", (t) => way(t < 0 ? 0 : -90), 0.06],
  ["post: 45 right, full speed", (t) => way(t < 0 ? 0 : 45), 0.05],
  ["right back, and right back again", (t) => way(t < 0 ? 0 : t < 0.42 ? 178 : 0), 0.085],
  ["a jog, 90 right", (t) => way(t < 0 ? 0 : 90, 0.42), 0.06],
  ["stops, then off to his left", (t) => (t < 0 ? way(0) : t < 0.55 ? [0, 0] : way(-90)), 0.09],
];
const cv = document.getElementById("c") as HTMLCanvasElement, [w, h, cols, foot] = [250, 230, 14, 34]; Object.assign(cv.style, { width: `${w}px`, height: `${h}px` });
const out = Object.assign(document.createElement("canvas"), { width: w * cols, height: ROWS.length * (h + foot) }), x2 = out.getContext("2d")!; x2.fillStyle = "#111"; x2.fillRect(0, 0, out.width, out.height);
for (const [k, [name, thumb, every]] of ROWS.entries()) {
  const s = new Show(cv, "nfl", "ctJump", 0, false) as any, ath = s.men[0].ath as Athlete, top = k * (h + foot), said: string[] = [], most = [[0, 0], [0, 0], [0, 0]], slid: [number, number][] = [];
  s.ball.visible = false; s.r.setPixelRatio(1); s.r.setSize(w, h, false);
  const m = newMan({ id: "a", side: "o", tall: YD, x: 26, y: 40, spd: 88, acc: 88, agi: 88, spring: 88, hands: 88, hold: 80 }), air = newAir([m]), c = new Cuts(N("seed", 0) + k, (id) => has(id, "nfl"));
  let [n, was, old] = [0, -1, 0], past: THREE.Vector3[] = [], held = [false, false]; const at = new THREE.Vector3();
  for (let i = 0; i < 400 && n < cols; i++) {
    const t = i * g - 1.4 - N("late", 0); m.stick = thumb(t); const [vx, vy, x, y] = [m.vx, m.vy, m.x, m.y]; stepAir(air); at.x -= ((m.x - x) / YD) * H; at.z += ((m.y - y) / YD) * H; [m.x, m.y] = [26, 40];
    const p = c.step({ stick: m.stick, vx: m.vx, vy: m.vy, dir: m.dir, top: m.top, free: !q.has("none"), stride: (ath as any).stride });
    if (p && p.n !== was) (was = p.n), said.push(`${t.toFixed(2)} ${p.id}${p.flip ? " right" : ""}${p.top ? " (waist up)" : ""}`), ath.play(p.id as never, packClip(p.id, "nfl")!.n / 30, { mirror: p.flip, in: p.in, out: 0.12, hold: true, top: p.top });
    if (p?.stride != null) (ath as any).stride = p.stride;
    if (p) ath.seek(p.at); else if (ath.playing) ath.quit(0.12);
    ath.root.position.copy(at); ath.root.rotation.y = -m.dir; ath.root.updateMatrixWorld(true);
    // (His own left and ahead.)
    const [sn, cs] = [Math.sin(m.dir), Math.cos(m.dir)], own = (a: number, b: number) => [-(a * cs - b * sn) / YD, (a * sn + b * cs) / YD] as [number, number], [vl, vf] = own(m.vx, m.vy), [al, af] = own((m.vx - vx) / g, (m.vy - vy) / g);
    ath.move({ dt: g, vf, vl, af: af * 0.8, al: al * 0.8, low: false, ball: false, snap: i === 0, clock: i * g, seed: 0.3, arcade: "light", turn: -(m.dir - old) / g } as never); old = m.dir;
    ath.turning = !!ath.playing;
    ath.finish(new Drive(), g, i === 0); ath.steady(g, ath.playing ? 12 : 7.5, [i < 2, i < 2]); ath.root.updateMatrixWorld(true);
    const now = ath.bones.map((b) => b.getWorldPosition(new THREE.Vector3()).multiplyScalar(YD / H)), hip = now[0]!;
    if (t > -0.3) {
      const d0 = hip.clone().sub(past[0]!), rel = (...js: number[]) => Math.max(...js.map((j) => now[j]!.clone().sub(past[j]!).sub(d0).length()));
      [Math.abs(d0.y), rel(BI.head, BI.chest), rel(BI.handp, BI.handn, BI.footp, BI.footn)].forEach((z, j) => { if (z > most[j]![0]!) most[j] = [z, t]; });
      for (const f of [0, 1] as const) { const j = f ? BI.toen : BI.toep, a = (ath as any).held[f] && now[j]!.y < 0.035 * YD; if (a && held[f]) slid.push([Math.hypot(now[j]!.x - past[j]!.x, now[j]!.z - past[j]!.z) / g, t]); held[f] = a; }
    }
    past = now;
    if (t >= n * every - 0.03 - 1e-6) {
      const eye = ath.root.position.clone().setY(2.8), away = 21, dir = new THREE.Vector3(-0.55, 0, -0.83).normalize();
      s.cam.aspect = w / h; s.cam.position.copy(eye).addScaledVector(dir, away).setY(eye.y + away * 0.22); s.cam.lookAt(eye); s.cam.updateProjectionMatrix();
      for (const o of s.scene.children) if (o instanceof THREE.Mesh && o.geometry instanceof THREE.CircleGeometry) o.position.set(eye.x, 0, eye.z); else if (o instanceof THREE.GridHelper) o.position.set(Math.round(eye.x / 2) * 2, 0.01, Math.round(eye.z / 2) * 2);
      s.r.render(s.scene, s.cam); x2.drawImage(cv, n * w, top, w, h); x2.font = "12px sans-serif"; x2.fillStyle = "#fff"; x2.fillText(n ? `${t.toFixed(2)} ${ath.playing ?? ""} ${Math.hypot(m.vx, m.vy).toFixed(1)}` : name, n * w + 5, top + 14);
      // (His thumb, as an arrow: up is away from us.)
      const [ax, ay] = [n * w + w - 24, top + 28], [sx, sy] = m.stick; x2.strokeStyle = "#ffd84a"; x2.lineWidth = 2; x2.beginPath(); x2.arc(ax, ay, 16, 0, 7); x2.moveTo(ax, ay); x2.lineTo(ax + sx * 15, ay - sy * 15); x2.stroke(); n++;
    }
  }
  const all = slid.reduce((a, b) => a + b[0] / 60, 0), when = slid.filter((x) => x[0] > 1.5).map((x) => `${x[1].toFixed(2)}:${x[0].toFixed(0)}`);
  x2.font = "14px monospace"; x2.fillStyle = [0.17, 0.23, 0.46].some((l, j) => most[j]![0]! > l) ? "#ffb454" : "#9be29b";
  x2.fillText(`${said.join(", ")}   most in 1/60 s: hips up ${most[0]![0]!.toFixed(2)} of 0.17 (${most[0]![1]!.toFixed(2)}), head ${most[1]![0]!.toFixed(2)} of 0.23 (${most[1]![1]!.toFixed(2)}), hands and feet ${most[2]![0]!.toFixed(2)} of 0.46 (${most[2]![1]!.toFixed(2)})   slid ${all.toFixed(2)} yd in all, over 1.5 yd/s at ${when.join(" ")}`, 8, top + h + 22);
  s.end();
}
await fetch(`/shot?name=${q.get("save") ?? "sheets/thumb"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) });
document.title = "done";
