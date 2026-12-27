// ONE ON ONE, after the catch: a runner's moves as a phone shows them (844 by 390, the game's own camera from behind him, cut out at their own size):
// carries.html?arcade=1&thumb=1 : nothing shown by this page: only the thumb turns (THUMBS), and the game does what it does.
// carries.html?arcade=1&feel=B&ids=juke7L,hurdle2&save=sheets/carries [&turn=1: he turns off to the side as he does it] . A row a move, a picture every &every=0.07 seconds; the first is as it begins.
import * as THREE from "three";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import { makeRng } from "@/lib/games/rng";
import { oneOnOne } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), feel = q.get("feel") ?? "B"; localStorage.setItem("bb-arcade", "1"); localStorage.setItem("bb-foot-feel", feel); (globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && p !== "nfl-pregame").map((p) => want(p as PackId))]);
await stageReady();
const W = 844, H = 390, C = [150, 170] as const, COLS = num("cols", 12), g = 1 / 60, THUMBS: Record<string, [number, number, number][]> = { "right, alone": [[0, 1, 0.25]], "left, alone": [[0, -1, 0.25]], "right, near": [[0, 1, 0.25]], "left, near": [[0, -1, 0.25]], "back, near": [[0, -0.55, -0.85], [0.4, 0, 1]], "zigzag, near": [[0, 1, 0.3], [0.45, -1, 0.3], [0.9, 1, 0.3]], "home, free": [], "home, just past him": [], "stiff, left": [], "stiff, right": [], "stumble": [], "chased": [], "heels": [], "jump": [], "jump 2": [] }, ids = q.has("thumb") ? Object.keys(THUMBS).filter((k) => !q.get("only") || q.get("only")!.split(",").some((o) => k.includes(o))) : (q.get("ids") ?? "juke7L").split(","), cv = document.getElementById("c") as HTMLCanvasElement, st = new Stage(cv) as Any; st.resize(W, H, 1); const eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = (newSave as Any)(pack, 6, 0, 3), plain = (t: number) => rosterOf(save, t).map((p: Any) => ({ ...p, n: "Player", name: "" })), L = (t: number) => lineupFrom(autoDepth(plain(t)), plain(t)) as Any, play = PASS_PLAYS.find((p: Any) => p.kind === "pass" && (!p.form || p.form === "spread"))!, kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", dc2: "#f4f4f2", ez: "#1d3f8f", ezName: "HOME" } as Any;
const out = Object.assign(document.createElement("canvas"), { width: C[0] * COLS, height: C[1] * ids.length }), x = out.getContext("2d")!; x.font = "12px sans-serif"; let clock = 0, was9 = ""; const said: string[] = [];
for (const [row, id] of ids.entries()) {
  st.airMen?.clear?.(); const s = oneOnOne({ off: L(6), def: L(20), play, rng: makeRng(num("seed", 703)) } as Any, "deep", 1, 0.5, feel as Any) as Any, cams = new AirCam(); s.snap?.(); let t = -1, col = 0, began = false, dir = 0;
  for (let i = 0; i < 1500 && col < COLS; i++) {
    const b = s.free.ball, m = s.wr; for (const c of s.corners) c.top = 3;
    if (!s.end && b && !b.loose && !s.free.held) { const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, d = Math.hypot(dx, dy) || 1, u = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * u, d < 0.12 ? 0 : (dy / d) * u); if (left <= 0.27 && !s.pressed9) (s.pressed9 = true), s.press("jump"); }
    else { const side = /L$/.test(id) ? -1 : 1; dir = began && q.has("turn") && t < 0.5 ? side : dir * 0.9; if (q.has("thumb")) { const z = began ? [...THUMBS[id]!].reverse().find(([a9]) => t >= a9 + 0.07) : null; s.thumb(z ? z[1] : 0, z ? z[2] : 1); } else s.thumb(dir, dir ? 0.5 : 1); }
    if (s.carry && !s.carry.over && !m.leap && s.t > s.carry.at + 0.75 && !began) { began = true; t = 0; const r = st.rigs.get(m.id); if (!q.has("thumb")) r.show(id, { in: 0.07, out: 0.16 }); said.push(`${id}: ${r.doing}`); }
    // (near: a corner four yards ahead of him as he begins, and slow; jump: the button, once.)
    // (home: the corner far behind him, and the goal line eleven yards away.)
    if (began && t < g && /home/.test(id)) { st.tds = /past/.test(id) ? 1 : 0; const f = s as unknown as { goal: number; goesFor: number }; m.y = f.goal - 11 * f.goesFor; Object.assign(s.corners[0], { x: m.x, y: m.y - (/past/.test(id) ? 5 : 14) * f.goesFor, vx: 0, vy: 0 }); }
    // (stiff, stumble: told by hand here, the rules want a corner just so for it. chased, heels: he comes from behind.)
    if (began && t >= 0.07 && t < 0.07 + g && /stiff|stumble/.test(id)) s.move = { kind: /stiff/.test(id) ? "stiff" : "stumble", at: s.t, way: /right/.test(id) ? 1 : -1, turn: 0, speed: 9, foe: s.corners[0].id, won: true };
    if (began && /chased|heels/.test(id)) Object.assign(s.corners[0], { x: m.x + 0.5, y: m.y - (/heels/.test(id) ? 2.2 : 5) * s.way, vx: 0, vy: 0 });
    if (began && t < g && /stiff/.test(id)) Object.assign(s.corners[0], { x: m.x + (/right/.test(id) ? 1.6 : -1.6) * s.way, y: m.y + 0.6 * s.way });
    if (began && t < g && /near/.test(id)) Object.assign(s.corners[0], { x: m.x + 0.6, y: m.y + 4 * s.way, vx: 0, vy: 0 });
    if (began && t >= 0.07 && t < 0.07 + g && /jump/.test(id)) s.press("jump");
    s.step(g); st.events(s, s.events.splice(0)); clock += g; st.aim(cams.shot(s, g, i === 0), g, i === 0); const take = began && t >= col * num("every", 0.07) - 0.001; eye.render = take ? draw : () => undefined;
    st.frame(s, kit, { clock, shake: 0, toGo: 0, side: "o", me: m.id, plain: true }, g); { const r9 = st.rigs.get(m.id), way = ((r9?.ath?.ways ?? []) as Any[]).reduce((a: Any, b: Any) => (!a || b.k > a.k ? b : a), null), d9 = r9?.doing || `[${way?.id ?? "-"}]`; if (began && d9 !== was9) said.push(`${t.toFixed(2)} ${d9}${s.move ? `(${s.move.kind} ${s.move.speed.toFixed(0)} ${s.move.won})` : ""}`); was9 = d9; } if (began) t += g; if (!take) continue;
    const r = st.rigs.get(m.id), v = r.ath.root.getWorldPosition(new THREE.Vector3()).setY(1.4).project(st.camera), px = ((v.x + 1) / 2) * W, py = ((1 - v.y) / 2) * H; x.fillStyle = "#111"; x.fillRect(col * C[0], row * C[1], C[0], C[1]); x.drawImage(cv, Math.round(px - C[0] / 2), Math.round(py - C[1] / 2), C[0], C[1], col * C[0], row * C[1], C[0], C[1]); x.fillStyle = "#fff"; x.fillText(col ? `${t.toFixed(2)} ${st.rigs.get(m.id)?.doing ?? ""}` : id, col * C[0] + 4, row * C[1] + 13); col++;
  }
  if (!began) said.push(`${id}: he never had it`);
}
console.log(`done says: ${said.join(", ")}`); await fetch(`/shot?name=${q.get("save") ?? "sheets/carries"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((b) => ok(b!))) }); document.title = "done";
