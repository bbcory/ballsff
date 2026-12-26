// Free football's catch in the air, by itself: a ball is thrown at him, he jumps, and his hands find it (gameday/in-the-air.ts).
// air.html?work=<folder of the drafts>&save=air/a : a row a throw, ten pictures of it, from behind and below as the player sees it.
// In every row: what he does, and where the ball is `at` that many seconds after he pressed (to his right, how high, ahead of where he left the grass: yards).
import * as THREE from "three";
import { Rig, teamMats } from "@/components/rebuild/gameday/stage3d";
import { clothBump } from "@/components/rebuild/gameday/body3d";
import { broughtIn, type Flying, handsTo, type Hands, IN, letGo, type Man3, type V3 } from "@/components/rebuild/gameday/in-the-air";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
// (work = the folder the drafts are kept in; the receiver's stance comes from the core's drafts beside it.)
const get = async (f: string) => (await (await fetch(`/@fs/${q.get("work")}/${f}.json?${Date.now()}`)).json()) as Record<string, Any>, work = await get("air"), stands = await get("../../football/work/astand").catch(() => ({}) as Record<string, Any>);
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true)]);
interface Throw { does: string; at: number; right: number; up: number; ahead: number; flip?: boolean }
/** Early = he has to wait for it up there, late = he is on his way down. */
const THROWS: Record<string, Throw> = {
  "over his head, at the top": { does: "auUp", at: 0.35, right: 0, up: 3.05, ahead: 0.35 }, "in front, going up": { does: "auUp", at: 0.22, right: 0.1, up: 2.6, ahead: 0.75 },
  "over his right shoulder, coming down": { does: "auUp", at: 0.5, right: 0.55, up: 2.75, ahead: 0 }, "behind him, one hand": { does: "auUp", at: 0.38, right: 0.45, up: 2.75, ahead: -0.4 },
  "on the run, over his head": { does: "auRun", at: 0.36, right: 0, up: 3.05, ahead: 2.1 }, "on the run, wide left": { does: "auRun", at: 0.33, right: -0.85, up: 2.6, ahead: 1.9 },
  "to the side": { does: "auSide", at: 0.35, right: -1.35, up: 2.6, ahead: 0.6 }, "too high, he just misses it": { does: "auUp", at: 0.35, right: 0, up: 3.55, ahead: 0.2 },
  "too late, it has gone by": { does: "auUp", at: 0.72, right: 0, up: 3.2, ahead: 0.2 }, "low, laid out": { does: "auDive", at: 0.36, right: 0, up: 0.55, ahead: 2.9 },
};
const names = Object.keys(THROWS).filter((_, i) => !q.get("only") || q.get("only")!.split(",").includes(String(i)));
const cols = 10, cells = names.flatMap((n) => Array(cols).fill(n)), z = N("z", 0.5), [W, H] = [Math.round(380 * z), Math.round(480 * z)];
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(W * cols, H * names.length); r.setScissorTest(true); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true;
const S = new THREE.Scene(); S.background = new THREE.Color("#7f93a8"); S.add(new THREE.HemisphereLight(0xffffff, 0x335533, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 2.6); sun.position.set(4, 9, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 }); S.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: "#3f7a3a" })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; S.add(ground);
for (let y = -5; y < 30; y += 5) { const l = new THREE.Mesh(new THREE.PlaneGeometry(60, 0.12), new THREE.MeshBasicMaterial({ color: "#e8efe6" })); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.01, -y); S.add(l); }
const kit = [teamMats({ jersey: "#1d3f8f", trim: "#f2c230", pants: "#e9eaee", helmet: "#f2c230", stripe: "#1d3f8f", mark: "HOM" } as Any), teamMats({ jersey: "#eef0f2", trim: "#7a1230", pants: "#8a1538", helmet: "#7a1230", stripe: "#ffffff", mark: "AWY" } as Any)];
const clear = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.001 }), vis = new THREE.MeshStandardMaterial({ color: "#111", transparent: true, opacity: 0.7 }), dark = new THREE.MeshStandardMaterial({ color: "#15171c", side: THREE.DoubleSide });
const man = (role: string, i: number, j: string) => { const rig = new Rig({ id: role, role, side: i ? "d" : "o", x: 26, y: 0, vx: 0, vy: 0, dir: 0, pose: "run", p: { n: "Marcus Holloway", j, ht: 72, wt: 200 } } as Any, kit[i]!, clear, vis, dark, clothBump()) as Any; S.add(rig.root); return rig; };
const him = man("WR1", 0, "11"), A = him.ath, H0 = A.H as number, G3 = 10.7, R = 0.144;
const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 16, 12), new THREE.MeshStandardMaterial({ color: "#7a4322" })); ball.scale.set(1, 1, 1.7); ball.castShadow = true; S.add(ball);
/** Frame f (30 a second, between two too) of a draft on him, facing up the field. */
/** The game's part: how high he is, f frames after he pressed (heights): off the grass at 2, top at 10.5, down at 22.5. */
const rise = (f: number) => N("high", 0.36) * Math.max(0, f < 2 || f > 22.5 ? 0 : 1 - (f < 10.5 ? (10.5 - f) / 8.5 : (f - 10.5) / 12) ** 2);
const pose = (m: Any, f: number, flip: boolean, jumps: boolean) => {
  const o = m.men[0], i = Math.min(m.n - 2, Math.floor(f)), u = Math.min(1, f - i), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), mix = (a: number[], k: number, w: number) => a[i * w + k]! * (1 - u) + a[(i + 1) * w + k]! * u;
  him.root.position.set(0, 0, 0); him.root.rotation.y = Math.PI; him.root.scale.x = Math.abs(him.root.scale.x) * (flip ? -1 : 1); const k = Math.abs(him.root.scale.x);
  A.root.position.set(o.path ? (mix(o.path, 0, 3) * H0) / k : 0, 0, o.path ? (mix(o.path, 1, 3) * H0) / k : 0); A.root.rotation.y = o.path ? mix(o.path, 2, 3) : 0;
  for (let b = 0; b < 25; b++) A.bones[b].quaternion.copy(qa.fromArray(o.q, (i * 25 + b) * 4).slerp(qb.fromArray(o.q, ((i + 1) * 25 + b) * 4), u)).normalize();
  A.bones[0].position.set(mix(o.h, 0, 3) * H0, (mix(o.h, 1, 3) + (jumps ? rise(f) : 0)) * H0, mix(o.h, 2, 3) * H0); A.root.updateMatrixWorld(true);
};
const cam = new THREE.PerspectiveCamera(N("fov", 40), W / H, 0.1, 300), v = new THREE.Vector3(), v2 = new THREE.Vector3(), said: Any[] = [];
const SH = [BI.armp, BI.armn], CHEST = BI.chest;
names.forEach((nm, row) => {
  const t0 = THROWS[nm]!, m = work[t0.does], dt = 1 / 60, land: V3 = [t0.right, t0.up, -t0.ahead], fly = 0.85, from: V3 = [0.6, 2, -t0.ahead - 15];
  // Thrown from up the field at him (or over him), so that it is just there when it should be.
  const v0: V3 = [(land[0] - from[0]) / fly, (land[1] - from[1]) / fly + 0.5 * G3 * fly, (land[2] - from[2]) / fly];
  let was: Hands | null = null, met: { at: V3; v: V3; t: number } | null = null, gone = -1, last: Hands | null = null, shown = 0, best = 9, step = 0, prev: V3 | null = null, chest0 = new THREE.Vector3();
  for (let i = 0; i * dt <= 1.25; i++) {
    const t = i * dt, tb = t - t0.at + fly; pose(m, Math.min(m.n - 1.01, t * 30), !!t0.flip, t0.does !== "auDive");
    const bp: V3 = [from[0] + v0[0] * tb, from[1] + v0[1] * tb - 0.5 * G3 * tb * tb, from[2] + v0[2] * tb], bv: V3 = [v0[0], v0[1] - G3 * tb, v0[2]];
    const sh = [SH[0], SH[1]].map((b) => { A.bones[b!].getWorldPosition(v); return [v.x, v.y, v.z] as V3; }) as [V3, V3], ch = A.bones[CHEST].getWorldPosition(new THREE.Vector3());
    const mv: V3 = i ? [(ch.x - chest0.x) / dt, (ch.y - chest0.y) / dt, (ch.z - chest0.z) / dt] : [0, 0, 0]; chest0 = ch;
    const me: Man3 = { shoulders: sh, v: mv, ahead: [0, -1], H: H0 };
    let at: V3 = bp, k: readonly [number, number] = [0, 0];
    if (met) { const c: V3 = [ch.x + 0.05, ch.y - 0.12 * H0, ch.z - 0.17 * H0]; at = broughtIn([met.at[0] + ch.x, met.at[1] + ch.y, met.at[2] + ch.z], met.v, c, t - met.t); const one = last!.one, two = Math.min(1, (t - met.t) / 0.16); k = one === null ? [1, 1] : one ? [two, 1] : [1, two]; }
    else {
      was = tb > 0 ? handsTo(me, { at: bp, v: bv, falls: true }, was) : null;
      if (was) { last = was; k = was.k; at = was.at; gone = -1; if (was.left === 0 && Math.max(...k) > 0.98) met = { at: [bp[0] - ch.x, bp[1] - ch.y, bp[2] - ch.z], v: [bv[0] * 0.3, bv[1] * 0.3, bv[2] * 0.3], t }; }
      else if (last && gone < 0) gone = t;
      if (!was && last && gone >= 0) { const w = letGo(t - gone); k = [last.k[0] * w, last.k[1] * w]; at = [last.at[0], last.at[1], last.at[2]]; }
    }
    v.set(...at); if (Math.max(k[0], k[1]) > 0.01) for (const s of [0, 1] as const) { A.stretch(s, v2.copy(v), k[s]); A.hug(s, v2.copy(v), R, k[s] * (met || (was && was.left < 0.1) ? 1 : 0.5)); }
    const at2 = met ? at : bp; ball.position.set(...at2); ball.lookAt(at2[0] + bv[0], at2[1] + bv[1], at2[2] + bv[2]); ball.visible = at2[1] > 0;
    // How far the nearer palm is from the ball, and the fastest a palm goes in one step (yards).
    const d = [0, 1].map((s) => A.palm(s, v2).distanceTo(ball.position) - R); if (!met || t - met.t < 0.02) best = Math.min(best, ...d);
    A.palm(last?.one ?? 0, v2); if (prev) step = Math.max(step, Math.hypot(v2.x - prev[0], v2.y - prev[1], v2.z - prev[2])); prev = [v2.x, v2.y, v2.z];
    if (shown < cols && t >= shown * N("every", 0.095) - 1e-6) {
      cam.position.set(N("side", 0.7), N("up", 1.5), ch.z + N("back", 5.2)); cam.lookAt(0, N("look", 2.0), ch.z - 1);
      const X = shown * W, Y = (names.length - 1 - row) * H; r.setViewport(X, Y, W, H); r.setScissor(X, Y, W, H); r.render(S, cam); shown++;
    }
  }
  said.push({ throw: nm, caught: !!met, after: met ? +met.t.toFixed(2) : null, hand: last?.one ?? "both", "palm from the ball": +best.toFixed(2), "fastest step": +step.toFixed(2) });
});
await fetch(`/shot?name=${q.get("save") ?? "air/a"}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((b) => ok(b!))) });
(window as Any).lot = said; document.title = "done";
