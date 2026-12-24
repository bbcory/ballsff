// Many dunks or layups side by side on the real player with the game's own timing: rims.html?c=d_one,d_wind,l_euro
// &x=4 columns, &slow=2, &to=name saves 30 frames a second to BB Players/animations/source/shots/film/<name>/.
// &sheet=10 lays out that many moments of each instead (one row each) and saves it as work/<to>. &ht= &wt= &lift= &a= as ever.
import * as THREE from "three";
import { Rig, type RigCtx } from "@/components/rebuild/nba/gameday/player3d";
import { DUNKS, LAYUPS, STEPS } from "@/components/rebuild/nba/gameday/finishes";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { CT } from "@/lib/rebuild/nba/play/court";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const ALL = q.get("c") === "dunks" ? [...DUNKS.map((r) => r.id as string), "d_oop", "d_put"] : q.get("c") === "shots" ? ["j_pure", "j_high", "j_sweep", "j_tuck", "j_push", "j_side", "j_kick", "j_catch", "j_pull", "j_step", "j_fade", "j_turn", "j_hook", "j_run", "f_pure", "f_deep", "f_still"] : q.get("c") === "layups" ? [...LAYUPS, ...STEPS].map((r) => r.id as string) : (q.get("c") ?? "d_one").split(",");
const SAY: Record<string, string> = { d_one: "One hand", d_two: "Two-hand power", d_toma: "Tomahawk", d_wind: "Windmill", d_rev: "Reverse", d_cradle: "Rock the cradle", d_clutch: "Double clutch", d_base: "Baseline", d_stand: "Standing big man", d_round: "Roundhouse", d_glide: "Long glide", d_oop: "Alley-oop", d_put: "Putback", j_pure: "Textbook", j_high: "High release", j_sweep: "Feet swing out", j_tuck: "Heels up", j_push: "Big man", j_side: "Off the shoulder", j_kick: "Leg kick", j_catch: "Catch and shoot", j_pull: "Pull-up", j_step: "Step-back", j_fade: "Fadeaway", j_turn: "Turnaround", j_hook: "Hook", j_run: "Runner", f_pure: "Free throw 1", f_deep: "Free throw 2: deep knees", f_still: "Free throw 3: hardly moves", l_over: "Overhand", l_scoop: "Scoop", l_roll: "Finger roll", l_rev: "Reverse", l_euro: "Euro step", l_hop: "Hop step", l_spin: "Spin finish", l_float: "Floater", l_under: "Up and under", l_power: "Power, two feet", l_quick: "Quick, same foot", l_high: "High off the glass", l_switch: "Switches hands" };
const sheet = num("sheet", 0), X = sheet || num("x", Math.min(4, ALL.length)), B = q.get("before") ? 1 : 0, Y = sheet ? ALL.length : Math.ceil((ALL.length + B) / X), W = num("w", sheet ? 200 : 320), H = num("h", sheet ? 230 : 300), slow = num("slow", 1);
// (Jump shots are looked at from further back.)
const far = /^[jf]_|shots/.test(q.get("c") ?? "");
await loadAthletes("nba");
const r = new THREE.WebGLRenderer({ alpha: true, canvas: document.getElementById("c") as HTMLCanvasElement, antialias: true, preserveDrawingBuffer: true });
r.setSize(X * W, Y * H); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; r.setScissorTest(true);
const RIM = new THREE.Vector3(0, 10, CT.rimY);
const fl0 = new THREE.MeshStandardMaterial({ color: "#b98d58", roughness: 0.6 });
const men = ALL.map((spec, i) => {
  const [id, m] = spec.split("~"), dunk = id!.startsWith("d_"), jump = /^[jf]_/.test(id!), line = id!.startsWith("f_");
  const scene = new THREE.Scene(); scene.background = new THREE.Color((Math.floor(i / X) + i) % 2 && !sheet ? "#2b2f36" : "#30343b");
  scene.add(new THREE.HemisphereLight(0xffffff, 0x554433, 1.2)); const key = new THREE.DirectionalLight(0xffffff, 2.5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.left = key.shadow.camera.bottom = -11; key.shadow.camera.right = key.shadow.camera.top = 11; key.position.set(6, 20, 14); key.target.position.set(0, 3, 7); scene.add(key, key.target);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), fl0); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; scene.add(fl);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(CT.rimR, 0.06, 10, 40), new THREE.MeshStandardMaterial({ color: "#e0532a" })); ring.rotation.x = Math.PI / 2; ring.position.copy(RIM);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 0.1), new THREE.MeshStandardMaterial({ color: "#dfe7ee", transparent: true, opacity: 0.22 })); glass.position.set(0, 11.2, RIM.z - 1.3);
  const net = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.42, 1.4, 14, 5, true), new THREE.MeshBasicMaterial({ color: "#ffffff", wireframe: true, transparent: true, opacity: 0.4 })); net.position.set(0, 9.3, RIM.z); scene.add(ring, glass, net);
  const from = num("from", jump ? 14 : id === "d_stand" || id === "d_put" || id === "l_power" ? 3 : dunk ? 6.4 : 5.2), v0 = jump ? (id === "j_pull" || id === "j_run" ? 9 : 0) : from < 4 ? 0 : 15, side = num("side", ["d_base", "l_rev", "d_rev"].includes(id!) ? 0.8 : 0.3);
  const e: any = { i: 0, side: 0, team: 0, ri: 0, pl: { id: q.get("id") ?? "x1", n: "Marcus Holloway", j: "4", p: "SF", ht: num("ht", id === "d_stand" ? 84 : 78), wt: num("wt", id === "d_stand" ? 265 : 215), a: { hnd: 80, ath: 85, ins: 80 }, td: {} }, x: CT.rimX, y: 0, vx: 0, vy: 0, dir: 0, z: 0, act: "idle", shot: null, man: -1, tx: 0, ty: 0, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: 0, hands: 0, burst: 0, mk: 0, cut: 0, late: 0, hot: false, caught: 999, from: -1, since: 999, st: {} };
  const far = from + (v0 * 50) / 60; e.x = CT.rimX + Math.sin(side) * far; e.y = CT.rimY + Math.cos(side) * far;
  const rig = new Rig(e, { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "MORR" }, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3 }), new THREE.CircleGeometry(1, 20), 4);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(CT.ballR, 24, 16), new THREE.MeshStandardMaterial({ color: "#d0632a", roughness: 0.75 })); ball.castShadow = true; scene.add(rig.root, ball);
  const cx: RigCtx = { dt: 1 / 60, clock: 0, flip: false, has: true, guard: false, ball: new THREE.Vector3(0, 4, 20), ballState: "held", incoming: -1, onBall: false, rim: RIM, threat: null };
  const foot = /^l_(euro|hop|spin)$/.exec(id!)?.[1], run = num("run", foot ? 12 : 0), lift = jump ? (line ? 38 : 12) : 8 + run, ideal = jump ? 38 : (dunk ? 22 : 25) + run, v = new THREE.Vector3(); let n = -20, thru = false;
  const step = () => {
    const d = Math.hypot(e.x - CT.rimX, e.y - CT.rimY) || 1;
    if (!e.shot && n < 50) { const u = Math.min(1, (n + 20) / 20); e.vx = (-(e.x - CT.rimX) / d) * v0 * u; e.vy = (-(e.y - CT.rimY) / d) * v0 * u; if (n < 0) e.vx = e.vy = 0; e.dir = Math.atan2(CT.rimY - e.y, CT.rimX - e.x); }
    if (n === 50) { e.act = "shoot"; e.vx = e.vy = 0; const f = DUNKS.concat(LAYUPS).find((x) => x.id === id); rig.finish = { id: id as never, mirror: m === "m", hang: dunk ? num("hang", (f?.hang ?? 0.4) * 0.9) : 0, both: !!f?.both }; e.shot = { kind: line ? "ft" : jump ? "jumper" : dunk ? "dunk" : "layup", t: id === "d_oop" ? 11 : 0, rel: -1, lift, ideal, pw: 1, gw: 3, foot }; }
    const s = e.shot;
    if (s) {
      s.t++;
      if (jump) { e.vx *= 0.88; e.vy *= 0.88; } else if (s.rel < 0) { const left = Math.max(1, s.ideal - s.t) / 60, tx = CT.rimX + ((e.x - CT.rimX) / d) * 1.5, ty = CT.rimY + ((e.y - CT.rimY) / d) * 1.5, vx = (tx - e.x) / left, vy = (ty - e.y) / left, c = Math.min(1, 20 / (Math.hypot(vx, vy) || 1)); e.vx = vx * c; e.vy = vy * c; } else { e.vx *= 0.9; e.vy *= 0.9; }
      const u = (s.t - s.lift) / (s.ideal - s.lift); e.z = line || u <= 0 || u >= 2 ? 0 : (jump ? 1.9 : dunk ? 4.2 : 2.8) * (1 - (u - 1) ** 2); e.dir = Math.atan2(CT.rimY - e.y, CT.rimX - e.x);
      if (s.t >= s.ideal && s.rel < 0) { s.rel = s.t; e.since = 0; cx.has = false; cx.ballState = "shot"; const at = rig.ballPos, T = jump ? 1 : dunk ? 0.1 : 0.4; v.set((RIM.x - at.x) / T, (RIM.y - at.y) / T + 16 * T, (RIM.z - at.z) / T); cx.ball.copy(at); }
      if (s.rel >= 0) { e.since++; if (dunk && s.t === s.rel + 6) rig.hangOn(); }
      if (line ? s.rel >= 0 && s.t >= s.rel + 26 : u >= 2 && s.rel >= 0) { e.shot = null; e.act = "idle"; e.z = 0; }
    } else if (n > 50) { e.vx *= 0.9; e.vy *= 0.9; }
    if (!cx.has) { cx.ball.addScaledVector(v, 1 / 60); v.y -= 32 / 60; if (!thru && Math.abs(cx.ball.y - 9.9) < 0.6 && v.y < 0 && Math.hypot(cx.ball.x - RIM.x, cx.ball.z - RIM.z) < 0.6) ((thru = true), v.set(0, dunk ? -14 : -6, 0.4)); if (cx.ball.y < CT.ballR) { cx.ball.y = CT.ballR; v.y *= -0.6; } }
    e.x += e.vx / 60; e.y += e.vy / 60; cx.clock += 1 / 60; rig.update(e, cx); if (cx.has) cx.ball.copy(rig.ballPos); ball.position.copy(cx.ball); n++;
  };
  return { id: id!, step, scene, rig, at: () => n };
});
const cam = new THREE.PerspectiveCamera(27, W / H, 0.1, 200), ang = num("a", 2), D = num("d", far ? 22 : 29);
const look = far ? new THREE.Vector3(3.6, 4.6, RIM.z + 13) : new THREE.Vector3(0, 6.3, RIM.z + 2.6);
cam.position.set(look.x + Math.sin(ang) * D, look.y + 1.5, look.z + Math.cos(ang) * D); cam.lookAt(look);
const view = (i: number, x: number, y: number) => { r.setViewport(x * W, (Y - 1 - y) * H, W, H); r.setScissor(x * W, (Y - 1 - y) * H, W, H); r.render(men[i]!.scene, cam); };
const LEN = 165;
// &before=dunk: the first tile is the old game's, from what film.ts saved there (it goes up ten steps sooner).
const old: ImageBitmap[] = [];
if (q.get("before")) for (let i = 0; i < 90; i++) { const a = await fetch(`/@fs/C:/Users/User/Desktop/BB Players/animations/source/shots/film/old/${q.get("before")}/${String(i).padStart(4, "0")}.png`); if (!a.ok || !a.headers.get("content-type")?.includes("image")) break; old.push(await createImageBitmap(await a.blob())); }
if (sheet) {
  const t0 = num("t0", 47), t1 = num("t1", 108);
  men.forEach((m, y) => { for (let c = 0; c < sheet; c++) { const t = t0 + ((t1 - t0) * c) / (sheet - 1); while (m.at() < t) m.step(); view(y, c, y); } });
  await fetch(`/shot?name=work/${q.get("to") ?? "rims"}`, { method: "POST", body: await new Promise<Blob>((ok) => r.domElement.toBlob((x) => ok(x!))) });
  document.title = "done";
} else if (q.has("trace")) {
  // &trace: no picture; where each hand jumps, frame by frame (window.trace).
  const rows: string[] = [];
  for (const m of men) { const ath = (m.rig as any).ath, h: THREE.Vector3[][] = [[], []]; const B = BONES.map((b) => String(b)); let was: number[][] = [];
    while (m.at() < LEN) { m.step(); const n = m.at(), now = B.map((_, i) => ath.bones[i].quaternion.toArray()); [0, 1].forEach((s) => { const l = h[s]!; l.push(ath.palm(s, new THREE.Vector3()).sub(m.rig.root.position)); if (l.length > 3) l.shift(); if (l.length === 3 && n > 0) { const g = l[2]!.clone().sub(l[1]!).sub(l[1]!.clone().sub(l[0]!)).length(); if (g > 0.4) { const turned = now.map((x, i) => [B[i], was[i] ? 2 * Math.acos(Math.min(1, Math.abs(x.reduce((a: number, y: number, k: number) => a + y * was[i]![k]!, 0)))) * 57.3 : 0] as const).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([b, d]) => `${b} ${d.toFixed(0)}`).join(" "); rows.push(`${m.id} n${n} f${(m.rig as any).shotF.toFixed(1)} ${s ? "right" : "left"} ${g.toFixed(2)}ft grip ${ath.holding()?.map((x: number) => x.toFixed(1)) ?? "-"} | ${turned}`); } } }); was = now; } }
  (window as any).trace = rows; document.title = "done";
} else {
  const out = document.createElement("canvas"); out.width = X * W; out.height = Y * H; const g = out.getContext("2d")!;
  const draw = () => men.forEach((_, i) => view(i, (i + B) % X, Math.floor((i + B) / X)));
  const to = q.get("to"); let f = 0;
  const step = () => men.forEach((m) => m.step());
  for (let i = 0; i < 20 + num("skip", 0); i++) step();
  if (to) {
    // (Slow motion only from the gather to the landing.)
    while (men[0]!.at() < LEN) {
      const n = men[0]!.at(), k = slow > 1 && n >= 46 && n < 100 ? 2 / slow : 2;
      for (let i = 0; i < k; i++) step();
      draw(); g.fillStyle = "#1c1f24"; g.fillRect(0, 0, out.width, out.height); g.drawImage(r.domElement, 0, 0); g.font = "600 17px system-ui"; g.fillStyle = "#fff"; g.textBaseline = "top"; ALL.forEach((id, i) => g.fillText(SAY[id.split("~")[0]!] ?? id, ((i + B) % X) * W + 12, Math.floor((i + B) / X) * H + 10));
      if (B && old.length) { g.drawImage(old[Math.max(0, Math.min(old.length - 1, Math.floor((men[0]!.at() - 10) / 2)))]!, 40, 0, 480, 520 * (480 / 520), 0, 0, W, H); g.strokeStyle = "#ff5a4a"; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4); g.fillText("BEFORE", 12, 10); }
      await fetch(`/shot?name=film/${to}/${String(f++).padStart(4, "0")}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!), "image/png")) });
    }
    document.title = `done ${f}`;
  } else { let last = 0; const loop = (t: number) => { if (men[0]!.at() > LEN) return location.reload(); if (t - last > 15 * slow) { last = t; step(); draw(); } requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
}
