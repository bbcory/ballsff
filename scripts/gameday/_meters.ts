// Lent, not saved. THE FOUR METERS FOR CATCHING (BB Players/CATCH.md) and the film. Everything is measured on the REAL practice page, as it is played, on what is DRAWN.
//   Copy _ap.config.ts and _meters.ts to scripts/gameday/ in your folder, start vite with that config, open arcade-play.html?arcade=1&go=air&flow=1 at 844 x 390, then in the page:
//   const M = await import("/_meters.ts"); await M.ready(); await M.balls(200)   -> snap, hands and moves in one run        await M.presses(200)   -> press
//   await M.film("name")   -> catch-films/name.mp4 in the temp folder: the four balls of slice A, real speed, above as he sees it, below from the side
// Yards everywhere; a man is about 2.9 of them tall. Only reads the game: it runs him with his own `run` and presses with real keys.
import * as THREE from "three";
import { makeRng } from "@/lib/games/rng";
import { BI } from "@/components/rebuild/athlete/athlete";
import * as PR from "@/lib/rebuild/play/air-practice";
import { LEAP } from "@/lib/rebuild/play/air";
import { FIELD_W } from "@/lib/rebuild/play/design";
const HALF = FIELD_W / 2;
export const VERSION = 30;
const W = window as any, V = W.__V, nap = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const FPS = 60, st = () => W.__stage, sim = () => W.__stage?.sim as any;
/** Yards a frame no body does. Hands and feet, head and chest: against his hips. */
export const LIMIT = { hand: 0.46, head: 0.23, height: 0.17, place: 0.33, turn: 30 };
/** A palm this near the ball's skin has it. */
export const ON = 0.12;
const JOINTS = { "left hand": BI.handp, "right hand": BI.handn, "left foot": BI.footp, "right foot": BI.footn, head: BI.head, chest: BI.chest } as Record<string, number>;
const btn = (t: RegExp) => [...document.querySelectorAll("button")].find((b) => t.test(b.innerText.trim())) as HTMLButtonElement | undefined;
const key = (k: string) => { window.dispatchEvent(new KeyboardEvent("keydown", { key: k })); window.dispatchEvent(new KeyboardEvent("keyup", { key: k })); };

export async function ready(most = 25000) {
  const t0 = Date.now(); while (!(sim()?.free && st().rigs.size) && Date.now() - t0 < most) await nap(100);
  // The drawings come in files of their own, after the page: until they are there the old ones are shown. Wait until nothing new has come for two seconds.
  let n = -1, still = 0; while (still < 8 && Date.now() - t0 < most) { const m = performance.getEntriesByType("resource").length; still = m === n ? still + 1 : 0; n = m; await nap(250); }
  // (Without a graphics card, on GitHub: the bodies are moved and measured, only not painted.)
  if (W.__blind) st().look.render = () => undefined;
  V.hold(); await nap(60);
  return { version: VERSION, stage: !!st(), waited: Date.now() - t0 };
}
/** v22: the game's loop keeps a rest of a step from before the clock was held, somewhere by chance; on the very edge rounding makes it 0 steps in one picture and 2 in the next. So: on until it has just stepped, then half a step more, and every picture gets exactly one. */
let evenly = true; export const even = (on: boolean) => void (evenly = on);
function settle() { let s = sim(), t = s?.t; for (let i = 0; i < 120 && s; i++) { V.step(3000); const n = sim(); if (n === s && n.t !== t) { V.step(120); return true; } if (n !== s) (s = n), (t = n?.t); } return false; }
/** v23, to find where a leap comes from: `bare(true)` = the drawings alone, nothing laid over them for the ball (hands, trunk, eyes). In this page only. */
let bared = false; export const bare = (on: boolean) => void (bared = on);
function strip() { for (const R of st().rigs.values() as Iterable<any>) { const own = Object.getOwnPropertyDescriptor(R, "toBall"); if (bared && !own?.get) Object.defineProperty(R, "toBall", { get: () => null, set() {}, configurable: true }); else if (!bared && own?.get) { delete R.toBall; R.toBall = null; } } }
/** From the first ball again, with fixed luck. */
async function again(seed: number, corner = false) {
  if (evenly && !settle()) console.warn("the clock could not be set to the middle of a step");
  // ("Again" is Park's run, ball after ball; without it, the three modes: there and back.)
  V.luck(seed); const twice = corner ? [/^you cover$/i] : btn(/^again$/i) ? [/^again$/i] : [/^you cover$/i, /^alone$/i];
  // v26, a clean start: what he remembers of his last catches lives in the picture and pushes the man in the game (`bring`), and so does the contacts' own number. Both back to nothing.
  const clean = () => { if (W.__keepMemory) return; st().airMen?.clear?.(); if (W.__contacts) W.__contacts.n = 0; };
  for (const b of twice) { btn(b)?.click(); clean(); await nap(40); V.step(); await nap(10); }
  // (He starts after a quarter of a second, which is exactly fifteen pictures: rounding made it fifteen or sixteen. By hand, always in the same one.)
  if (sim()?.phase === "pre") sim().snap(); clean();
}
const THUMBS = { good: { sd: 0.09, short: 0.3, off: 0.25 }, first: { sd: 0.2, short: 0.5, off: 0.6 } };
const LAY = new Set(["low", "over", "wide"]);
/** When a thumb that knows the game presses: so that he is at the top as the ball is there. Out of the rules' own numbers, so old and new are measured alike. */
const NEW = "keeps" in LEAP, WHEN = (k: string) => (k === "low" ? (NEW ? 0.22 : 0.26) : LAY.has(k) ? (NEW ? 0.27 : 0.3) : LEAP.jump.peak + (NEW ? 0.01 : 0));
/** The ball that was thrown to him is on its way. */
const flying = (s: any) => ("gone" in s && "flying" in s ? !!s.flying : !!s.free.ball && !s.end);
/** Which ball it is: a new world, or the same one lined up anew. */
let serial = 0, world: any = null, over = false, since = 0;
function tick() { const s = sim(); if (!s) return; if (s !== world || (over && !s.end)) (serial++, (since = s.t)); world = s; over = !!s.end; }
/** Straight on, the way the balls go. */
const on = (s: any) => (s.thumb ? s.thumb(0, 1) : s.run(0, 1));
interface Ball { n: number; s: any; k: string; m: string; end?: string; press: number; short: number; side: number; done: boolean; from: number; id: number; t0: number }
/** In the film the deep one over the shoulder is caught on the run, without a press (the rules since 41648a85 do that by themselves). */
let onTheRun = false;
let nth = 0, cur: Ball | null = null;
const fresh = () => { nth = 0; cur = null; world = null; over = false; };
function thumb(who: keyof typeof THUMBS, frame: number): Ball | null {
  const s = sim(); if (!s?.free) return null;
  if (serial === 0 || s !== world) tick();
  if (!cur || cur.id !== serial) { const T = THUMBS[who], r = makeRng(++nth * 31 + 5), k = String(s.kind); cur = { n: nth, s, k, m: String(s.mode), press: WHEN(k) + r.normal() * T.sd, short: T.short + r.normal() * T.off, side: r.normal() * T.off, done: false, from: frame, id: serial, t0: since }; }
  const me = s.me, b = s.free.ball, way = s.way ?? 1;
  // (He covers: with his man until the throw, a step on the ball's side; and after it is over he goes on like that.)
  if ((!b || !flying(s) || b.loose) && s.mode === "corner" && s.wr) { const dx = s.wr.x - me.x, dy = s.wr.y + 0.8 * way - me.y, d = Math.hypot(dx, dy); s.run(d < 0.2 ? 0 : (dx / d) * Math.min(1, d), d < 0.2 ? 0 : (dy / d) * Math.min(1, d)); }
  else if (!b || !flying(s) || b.loose) on(s);
  else {
    const left = b.aim.t - s.free.t, dx = b.aim.x + cur.side - me.x, dy = b.aim.y - cur.short * way - me.y, d = Math.hypot(dx, dy), q = Math.min(1, d / Math.max(0.1, left) / me.top + 0.03);
    if (!me.leap) s.run(d < 0.12 ? 0 : (dx / d) * q, d < 0.12 ? 0 : (dy / d) * q);
    if (cur.k !== "chest" && !(onTheRun && NEW && cur.k === "shoulder" && cur.m === "alone") && !cur.done && left <= cur.press) (cur.done = true), key(LAY.has(cur.k) ? "Shift" : " ");
  }
  return cur;
}
const v = new THREE.Vector3(), half = new THREE.Vector3(); let sized = false;
function skin(at: THREE.Vector3) {
  const S = st(); if (!sized) { const b = S.ball.clone(true); b.position.set(0, 0, 0); b.rotation.set(0, 0, 0); b.scale.setScalar(1); b.updateMatrixWorld(true); new THREE.Box3().setFromObject(b).getSize(half).multiplyScalar(0.5); sized = true; }
  S.ball.updateMatrixWorld(true); v.copy(at); S.ball.worldToLocal(v); const u = Math.hypot(v.x / half.x, v.y / half.y, v.z / half.z); return u < 1 ? 0 : v.length() * (1 - 1 / u) * S.ball.scale.x;
}
type Shot = { hips: THREE.Vector3; rel: Record<string, THREE.Vector3>; across: THREE.Vector3; cam: THREE.Vector3; doing: string; one: unknown; feet: number };
function look(id: string): Shot | null {
  const r = st().rigs.get(id), a = r?.ath; if (!a) return null;
  const at = (b: number) => a.bones[b].getWorldPosition(new THREE.Vector3()) as THREE.Vector3, hips = at(BI.hips), rel: Record<string, THREE.Vector3> = {};
  for (const [n, b] of Object.entries(JOINTS)) rel[n] = at(b).sub(hips);
  return { hips, rel, across: at(BI.armn).sub(at(BI.armp)).normalize(), cam: st().camera.position.clone(), doing: r.doing || "", one: a.one, feet: Math.min(rel["left foot"]!.y, rel["right foot"]!.y) + hips.y };
}
/** What a body can't do between these two pictures. */
function leapt(a: Shot, b: Shot): [string, number, number][] {
  const out: [string, number, number][] = [], add = (what: string, x: number, most: number) => { if (x > most) out.push([what, x, x / most]); };
  const flat = Math.hypot(b.hips.x - a.hips.x, b.hips.z - a.hips.z), seen = b.hips.clone().sub(a.hips).sub(b.cam.clone().sub(a.cam)); seen.y = 0;
  // (He and the camera set back together by whole tens of yards: the lines fall on the lines and it can't be seen. Told apart.)
  if (flat > 5 && seen.length() < 0.5) out.push(["set back with the camera", flat, 0]); else add("place", flat, LIMIT.place);
  add("height of his hips", Math.abs(b.hips.y - a.hips.y), LIMIT.height);
  for (const n in JOINTS) add(n, b.rel[n]!.distanceTo(a.rel[n]!), n === "head" || n === "chest" ? LIMIT.head : LIMIT.hand);
  add("turn", THREE.MathUtils.radToDeg(a.across.angleTo(b.across)), LIMIT.turn);
  return out;
}
const p = new THREE.Vector3();
function hands(id: string) {
  const S = st(), r = S.rigs.get(id), H = r.ath.H; S.camera.updateMatrixWorld(true);
  const on = (q: THREE.Vector3) => { const x = q.clone().project(S.camera); return [x.x * 422, x.y * 195] as const; }, bc = on(S.ball.position), hi = on(S.ball.position.clone().setY(S.ball.position.y + H)), px = Math.hypot(hi[0] - bc[0], hi[1] - bc[1]) || 1;
  let gap = 9, flat = 9; for (const h of [0, 1]) { r.ath.palm(h, p); const q = on(p); flat = Math.min(flat, Math.max(0, (Math.hypot(q[0] - bc[0], q[1] - bc[1]) / px) * H - Math.min(half.x, half.y, half.z) * S.ball.scale.x)); gap = Math.min(gap, skin(p)); }
  return [gap, flat] as const;
}
/** The kind of ball it was for him, as the drawing is told. */
const shaped = (m: any) => { const c = m.contact; return c ? `${m.leap ? m.leap.kind : c.stance ?? "on his feet"}, ${c.height}, ${c.side}, ${c.hands} hands, high ${c.at3.high.toFixed(2)}, ahead ${c.at3.ahead.toFixed(2)}, ${c.foe ? "with the corner" : "alone"}` : "no contact"; };
/** What the rules had settled for him. */
const ruled = (c: any) => (c ? `ends ${c.ends}, by ${c.by ?? "-"}, foe ${c.foe ? `${(c.foe.far ?? 0).toFixed(1)} ${c.foe.side}${c.foe.hands ? " with hands" : ""}${c.foe.up ? " up" : ""}` : "none"}` : "no contact");
const say = (e: string, me: string, him?: string) => e.split(me).join("me").split(him ?? "\u0000").join("him");

/** The five worst, no two from the same moment and man: else it would be five times the same fault. */
function worstOf(L: any[]) {
  const by = L.slice().sort((a, b) => b.times - a.times), out: any[] = [];
  for (const l of by) if (out.length < 5 && !out.some((o) => o.when === l.when && o.who === l.who)) out.push(l);
  for (const l of by) if (out.length < 5 && !out.includes(l)) out.push(l);
  return out.map((l) => `ball ${l.ball} ${l.k} at ${l.t}, ${l.who}, ${l.when}: ${l.what} ${l.much}${l.what === "turn" ? " degrees" : " yards"} in one picture (${l.doing})`);
}

/** How much of the ball is in sight, from the game's own camera: rays through a grid over the ball, stopped by his body and the other man's (their skins as they stand now). Works without painting. */
export function sight(ids: string[]) {
  const S = st(), cam = S.camera, N = 21; if (!sized) skin(S.ball.position); cam.updateMatrixWorld(true); S.ball.updateMatrixWorld(true); let top: any = S.ball; while (top.parent) top = top.parent; top.updateMatrixWorld(true);
  const see = cam.matrixWorldInverse.clone().copy(cam.matrixWorld).invert(), f = cam.projectionMatrix.elements, sx = f[0], sy = f[5], toBall = S.ball.matrixWorld.clone().invert().multiply(cam.matrixWorld), e = new THREE.Vector3(0, 0, 0).applyMatrix4(toBall).divide(half), c = S.ball.position.clone().applyMatrix4(see), R = Math.max(half.x, half.y, half.z) * S.ball.scale.x * 1.02, d = new THREE.Vector3();
  const cx = c.x / -c.z, cy = c.y / -c.z, q = R / Math.max(0.1, -c.z), pts: [number, number, number, boolean][] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = cx + q * ((2 * i + 1) / N - 1), y = cy + q * ((2 * j + 1) / N - 1); d.set(x, y, -1).applyMatrix4(toBall).divide(half).sub(e);
    const A = d.dot(d), B = e.dot(d), D = B * B - A * (e.dot(e) - 1); if (D <= 0) continue; const z = (-B - Math.sqrt(D)) / A; if (z > 0) pts.push([x, y, z, Math.abs(x * sx) <= 1 && Math.abs(y * sy) <= 1]);
  }
  const all = pts.length, wide = Math.round(Math.sqrt((4 * all) / Math.PI) * ((2 * q) / N) * sx * 422); if (!all) return { share: 0, wide: 0 };
  const m = new THREE.Matrix4(), w = new THREE.Vector3(), b = new THREE.Vector3();
  top.traverseVisible((o: any) => {
    if (!o.isSkinnedMesh || o.material?.transparent || !ids.some((id) => o.skeleton.bones.includes(S.rigs.get(id)?.ath?.bones[BI.hips]))) return;
    const g = o.geometry, P = g.attributes.position, I = g.attributes.skinIndex, K = g.attributes.skinWeight, n = P.count, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), M = o.skeleton.bones.map((k: any, i: number) => m.clone().multiplyMatrices(see, k.matrixWorld).multiply(o.skeleton.boneInverses[i]).multiply(o.bindMatrix));
    for (let i = 0; i < n; i++) { w.set(0, 0, 0); let sum = 0; for (let k = 0; k < 4; k++) { const u = K.getComponent(i, k); if (u) (sum += u), w.addScaledVector(b.fromBufferAttribute(P, i).applyMatrix4(M[I.getComponent(i, k)]), u); } w.divideScalar(sum || 1); Z[i] = -w.z; X[i] = w.x / -w.z; Y[i] = w.y / -w.z; }
    const ix = g.index, from = g.drawRange.start, to = Math.min(ix ? ix.count : n, from + g.drawRange.count);
    for (let i = from; i + 2 < to; i += 3) {
      const [a, h, k] = ix ? [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)] : [i, i + 1, i + 2]; if (Z[a]! < 0.05 || Z[h]! < 0.05 || Z[k]! < 0.05) continue;
      const [ax, ay, hx, hy, kx, ky] = [X[a]!, Y[a]!, X[h]!, Y[h]!, X[k]!, Y[k]!]; if (Math.max(ax, hx, kx) < cx - q || Math.min(ax, hx, kx) > cx + q || Math.max(ay, hy, ky) < cy - q || Math.min(ay, hy, ky) > cy + q) continue;
      const D = (hx - ax) * (ky - ay) - (kx - ax) * (hy - ay); if (Math.abs(D) < 1e-12) continue;
      for (const s of pts) { if (!s[3]) continue; const u = ((s[0] - ax) * (ky - ay) - (kx - ax) * (s[1] - ay)) / D, v2 = ((hx - ax) * (s[1] - ay) - (s[0] - ax) * (hy - ay)) / D; if (u < 0 || v2 < 0 || u + v2 > 1) continue; if (1 / ((1 - u - v2) / Z[a]! + u / Z[h]! + v2 / Z[k]!) < s[2] - 0.004) s[3] = false; }
    }
  });
  return { share: +(pts.filter((s) => s[3]).length / all).toFixed(2), wide };
}
/** The same, painted: the ball in one colour, once behind what stands in front of it and once before everything. To check `sight`; needs a graphics card. */
export function painted() {
  const S = st(), R = S.renderer, w = 1688, h = 780, T = new THREE.WebGLRenderTarget(w, h), was = R.getRenderTarget(), mats: [any, any][] = [], M = new THREE.MeshBasicMaterial({ color: 0xff00ff, toneMapped: false, fog: false }), px = new Uint8Array(w * h * 4); let top: any = S.ball; while (top.parent) top = top.parent;
  S.ball.traverse((o: any) => { if (o.isMesh) mats.push([o, o.material]), (o.material = M); });
  const count = () => { R.setRenderTarget(T); R.clear(); R.render(top, S.camera); R.readRenderTargetPixels(T, 0, 0, w, h, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i]! > 240 && px[i + 1]! < 15 && px[i + 2]! > 240) n++; return n; };
  const seen = count(); M.depthTest = false; M.transparent = true; M.needsUpdate = true; for (const [o] of mats) o.renderOrder = 9999; const all = count(); for (const [o, m] of mats) (o.material = m), (o.renderOrder = 0);
  R.setRenderTarget(was); T.dispose(); M.dispose(); return all ? +(seen / all).toFixed(2) : 0;
}

/** Snap, hands, moves, the camera and the ball in sight, in one run of `n` balls. */
export async function balls(n = 200, who: keyof typeof THUMBS = "first", seed = 7, corner = false) {
  const real = Date.now(); await again(seed, corner); fresh();
  const leaps: { ball: number; k: string; who: string; t: number; what: string; much: number; times: number; when: string }[] = [], back = { times: 0 }, was = new Map<string, Shot>(), last = new Map<string, number>(), mine = new Map<string, any>(), away = { most: 0, at: "", balls: new Set<number>() }, holds: { ball: number; s: number; what: string }[] = []; let ground: { one: unknown; f: number; what: string } | null = null, upWas: any = null;
  const begun = new Map<string, { one: any; f: number; before: string }>(); const steps: Record<number, number> = {}; const rows: any[] = []; let of: any = null, trail: { t: number; gap: number; flat: number; doing: string; his: number; rules?: string; shape?: string }[] = [], ev: [number, string][] = [], heard = 0, hop: number | null = null, vb: number[] | null = null, frame = 0; const turns: number[] = [], swing = new Map<number, { ten: number; at: string }>(), one = { a: 0, at: "" }, seen: any[] = []; const held = new Map<string, any>(), stuck: { ball: number; who: string; s: number; how: string; what: string }[] = []; let seenOf = -1, later1: { f: number; r: any } | null = null;
  const close = () => {
    if (!of) return; const s = of.s, touch = ev.find((e) => /^hands:me:(snap|pick|bobble|off|through|swat)/.test(e[1])), won = !!touch && /snap|pick/.test(touch[1]), low = trail.reduce((a, x) => (x.gap < a.gap ? x : a), trail[0] ?? { t: 0, gap: 9, flat: 9, doing: "", his: 9 }), T = touch ? touch[0] : low.t;
    const win = trail.filter((x) => x.t >= T - 0.15 && x.t <= T + 0.02), at = trail.filter((x) => x.t >= T - 0.001 && x.t <= T + 2.1 / FPS), later = trail.find((x) => x.t >= T + 0.1), taken = ev.some((e) => /^hands:him:(swat|pick|snap|bobble|off)/.test(e[1]) && Math.abs(e[0] - T) < 0.12) || trail.some((x) => Math.abs(x.t - T) < 0.05 && x.his <= 0.25);
    const min = Math.min(...win.map((x) => x.gap)), flat = Math.min(...win.map((x) => x.flat)), con = Math.min(...at.map((x) => x.gap)); let bad = "";
    if (touch && /:swat/.test(touch[1])) bad = con > ON ? "knocks it away, no palm on it" : ""; else if (won) bad = con > ON ? "caught, no palm on it" : later && later.gap > 0.35 ? "caught, then the ball leaves his hands" : ""; else if (hop !== null && con > ON) bad = "bounces off him, no palm on it"; /* (It bobbles in his hands or bounces off them: then a palm on it is right.) */ else if (touch && /:(bobble|off)/.test(touch[1]) && con <= ON) bad = ""; else if (!taken && of.end && of.end !== "saved" && (min <= ON || flat <= ON * 0.5)) bad = min <= ON ? "palm on it, no catch" : "looks as if he had it, no catch";
    rows.push({ n: of.n, k: of.k, m: of.m, end: of.end ?? "-", T: +(T - of.t0).toFixed(2), con: +con.toFixed(2), bad, shape: (trail.find((x) => x.t >= T) ?? trail[trail.length - 1])?.shape ?? "", rules: (trail.find((x) => x.t >= T) ?? trail[trail.length - 1])?.rules ?? "", at: (trail.find((x) => x.t >= T) ?? trail[trail.length - 1])?.doing ?? "", ev: ev.filter((e) => /^hands:/.test(e[1]) && Math.abs(e[0] - T) < 0.3).map((e) => `${(e[0] - T).toFixed(2)} ${e[1].slice(6)}`).join(", "), move: won ? (trail.find((x) => x.t >= T)?.doing || "none") : null, dive: ev.some((e) => /^up:me:dive/.test(e[1])) });
  };
  while (rows.length < n && frame < n * 420) { const Q0 = st().camera.quaternion.clone();
    const b = thumb(who, frame)!, s = b.s; if (of && of.id !== b.id) { close(); if (rows.length >= n) break; }
    if (of?.id !== b.id) { heard = of?.s === s ? heard : 0; (of = b), (trail = []), (ev = []), (hop = null), (vb = null); }
    const B = s.free.ball; vb = B && flying(s) && !s.free.held && !s.free.dead ? [B.vx, B.vy] : null;
    const ended = s.end, w0 = sim(), g0 = w0.t; strip(); V.step(); { const w1 = sim(), d = Math.round((w1.t - g0) * 60); if (w1 === w0 && d >= 0) steps[d] = (steps[d] ?? 0) + 1; } frame++; const id0 = serial; tick(); const turned = serial !== id0; void ended;
    const now = sim(), me = s.me, him = s.free.men.find((q: any) => q !== me);
    for (const e of s.free.events.slice(heard)) ev.push([s.t, say(e, me.id, him?.id)]); heard = s.free.events.length; if (s.end && !turned) of.end = s.end.kind;
    if (!turned) {
      if (vb && s.free.ball && !s.free.held && !s.free.dead && hop === null && Math.hypot(s.free.ball.vx - vb[0]!, s.free.ball.vy - vb[1]!) > 1 && (!him || Math.hypot(me.x - s.free.ball.x, me.y - s.free.ball.y) <= Math.hypot(him.x - s.free.ball.x, him.y - s.free.ball.y)) && !ev.some((e) => e[0] === s.t && e[1].startsWith("hands:him"))) hop = s.t;
      if (s.free.ball && (flying(s) || s.end) && st().rigs.get(me.id)?.ath) { const [gap, flat] = hands(me.id); trail.push({ t: s.t, gap, flat, shape: shaped(me), rules: `${ruled(me.contact)} | he: ${me.leap ? me.leap.kind : me.down > 0 ? "lying" : "on his feet"}, ${b.done ? "pressed" : "not pressed"}, ball ${s.free.ball.z.toFixed(1)} yards up, ${s.free.ball.loose ? "loose" : "as thrown"}`, doing: st().rigs.get(me.id).doing || "", his: him && st().rigs.get(him.id)?.ath ? hands(him.id)[0] : 9 }); }
    }
    // The camera's turn from picture to picture, and over a tenth of a second.
    { const a = THREE.MathUtils.radToDeg(Q0.angleTo(st().camera.quaternion)); turns.push(a); const ten = turns.length >= 6 ? turns.slice(-6).reduce((x, y) => x + y, 0) * 10 : 0, at = `ball ${b.n + (turned ? 1 : 0)} ${now.kind} at ${(now.t - since).toFixed(2)}`, o = swing.get(b.n); if (!o || ten > o.ten) swing.set(b.n, { ten, at }); if (a * FPS > one.a) (one.a = a * FPS), (one.at = at); }
    // The ball in the picture in which he has it, and a tenth of a second later.
    { const ids = now.free.men.map((q: any) => q.id); if (later1 && later1.f === frame) { later1.r.after = now.free.held === now.me.id ? sight(ids).share : null; later1 = null; } if (!turned && s.free.held === me.id && seenOf !== b.n && ev.some((e) => /^hands:me:(snap|pick)/.test(e[1]))) { seenOf = b.n; const x: any = { ball: b.n, k: b.k, m: b.m, ...sight(ids), doing: st().rigs.get(me.id)?.doing || "" }; seen.push(x); later1 = { f: frame + 6, r: x }; } }
    // Stuck, after anything, both men: the rules let him run (he has landed, got up, or caught it on his feet) and a move still has his body. His own legs back = it ends.
    /* (All corners, also the ones who have just been relieved: else one is lost from sight until his next turn, and the clock runs on.) */ for (const m of new Set<any>([...now.free.men, ...(now.corners ?? [])])) { const a = st().rigs.get(m.id)?.ath; if (!a) continue; const z = held.get(m.id) ?? { able: true, one: null, f: 0, how: "", got: false }, able = !m.leap && m.down <= 0, got = now.free.held === m.id;
      /* (v21: his legs are his again when the move goes on from the waist up only and his steps have come through, or he stands. Up to v20 this counted until the arms were done too.) */
      if (z.one && z.legs == null && a.one === z.one && a.one.top && (a.below < 0.3 || !(a.going > 0.4))) z.legs = frame;
      if (z.one && (a.one !== z.one || !able)) { stuck.push({ ball: b.n, who: m === now.me ? "he" : "the other", s: ((z.legs ?? frame) - z.f) / FPS, arms: (frame - z.f) / FPS, how: z.how, what: `${z.what}, thumb ${(z.push / Math.max(1, z.pics)).toFixed(2)}, ${z.speed.toFixed(1)} yd/s as it began` }); z.one = null; z.legs = null; }
      if (z.one && z.legs == null) (z.push += Math.hypot(...((m.stick ?? [0, 0]) as [number, number]))), z.pics++;
      /* (A move that only has his upper body lets him run.) */ if (!z.one && a.one && !a.one.top && able && ((!z.able) || (got && !z.got))) Object.assign(z, { one: a.one, f: frame, legs: null, push: 0, pics: 0, speed: Math.hypot(m.vx ?? 0, m.vy ?? 0), how: !z.able ? z.last : "caught on his feet", what: st().rigs.get(m.id).doing || "" });
      z.last = m.leap ? (m.leap.kind === "dive" ? "a dive" : "a jump") : m.down > 0 ? "getting up" : z.last; z.able = able; z.got = got; held.set(m.id, z); }
    // From a clean landing on the rules let him run: how long has the jump's own move still got his whole body?
    { const m = now.me, a = st().rigs.get(m.id)?.ath; if (upWas && !m.leap && m.down <= 0 && a?.one) ground = { one: a.one, f: frame, what: st().rigs.get(m.id).doing || "" }; else if (ground && (m.leap || a?.one !== ground.one)) (holds.push({ ball: b.n, s: (frame - ground.f) / FPS, what: ground.what }), (ground = null)); upWas = m.leap; }
    for (const e of now.ents.filter((e: any) => !/^QB/.test(e.role))) {
      const q = now.free.men.find((z: any) => z.id === e.id) ?? (now.corners ?? []).find((z: any) => z.id === e.id) ?? e;
      const x = look(q.id), o = was.get(q.id); if (!x) continue; was.set(q.id, x);
      const R9 = st().rigs.get(q.id), fast = Math.hypot(q.vx ?? 0, q.vy ?? 0); if (begun.get(q.id)?.one !== x.one) begun.set(q.id, { one: x.one, f: frame, before: `${o?.doing || (fast > 0.5 ? "running" : "standing")} at ${fast.toFixed(1)} yd/s` });
      // Where he is drawn against where the rules have him: more than a body's length apart, and the man on the screen isn't the man in the game.
      const far = Math.hypot(x.hips.x - (q.x - HALF), x.hips.z + q.y); if (far > 1.6) { away.balls.add(b.n); if (far > away.most) (away.most = far), (away.at = `ball ${b.n} ${now.kind} at ${(now.t - since).toFixed(2)}, ${q === now.me ? "he" : "the other"}, ${q.leap ? "in the air" : q.down > 0 ? "lying" : "on his feet"}`); }
      if (!o) continue;
      const L = leapt(o, x); if (!L.length) continue; if (L.some((l) => l[2] === 0)) back.times++;
      const w = L.filter((l) => l[2] > 0).sort((a, c) => c[2] - a[2])[0]; if (!w) continue;
      const f0 = last.get(q.id) ?? -99, l = mine.get(q.id); last.set(q.id, frame); const starts = turned || now.t - since < 0.06;
      const g9 = begun.get(q.id)!, on9 = x.one as any, tb9 = R9.toBall;
      const hit: any = { into: `${((frame - g9.f) / FPS).toFixed(2)} s in, after ${g9.before}${on9 ? `, at ${(on9.at >= 0 ? on9.at : on9.from + (on9.to - on9.from) * on9.t / on9.T).toFixed(2)} of it${on9.mirror ? ", mirrored" : ""}` : ""}, hands on the ball ${tb9 ? tb9.k.map((z: number) => z.toFixed(2)).join("/") : "no"}`, doing: o.doing + ">" + x.doing, from: o.hips.toArray().map((z) => +z.toFixed(2)).join(" "), to: x.hips.toArray().map((z) => +z.toFixed(2)).join(" "), man: `${q.x.toFixed(2)} ${q.y.toFixed(2)}`, cam: +x.cam.distanceTo(o.cam).toFixed(2), ball: b.n + (turned ? 1 : 0), slides: q.down > 0 && w[0] === "place", k: String(now.kind), who: q === now.me ? "he" : "the other", t: +(now.t - since).toFixed(2), what: w[0], much: +w[1].toFixed(2), times: +w[2].toFixed(1), when: starts ? "the next ball begins" : q.leap ? "in the air" : q.down > 0 ? "lying" : now.free.held === q.id ? "with the ball" : "on his feet" };
      if (frame - f0 <= 3 && l) { if (hit.times > l.times) Object.assign(l, { ...hit, when: starts ? hit.when : l.when }); } else leaps.push(hit), mine.set(q.id, hit);
    }
    if (frame % 90 === 0) await nap();
  }
  const count = <T,>(a: T[]) => a.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<T, number>()), by = (f: (l: any) => string) => Object.fromEntries([...count(leaps.map(f))].sort((a, b) => b[1] - a[1]));
  const got = rows.filter((r) => r.move), stand = got.filter((r) => !r.dive).map((r) => r.move), dives = got.filter((r) => r.dive).map((r) => r.move), twice = got.filter((r, i) => i && got[i - 1].move === r.move).length, off = rows.filter((r) => r.bad), top = off.slice().sort((a, b) => b.con - a.con);
  return { ...(n <= 40 ? { all: leaps } : {}), version: VERSION, seconds: Math.round((Date.now() - real) / 1000), balls: rows.length, frames: frame, steps, bared, DIVES: leaps.filter((l) => />dv/.test(l.doing)).map((l) => `ball ${l.ball}, ${l.who}: ${l.doing.split(">").pop()} ${l.what} ${l.much} | ${l.into} | he ${l.when}`), line: rows.map((r) => `${r.n} ${r.k} ${r.end} ${r.move || "-"} ${r.T}`), thumb: who, playing: String(sim().mode), ends: Object.fromEntries(count(rows.map((r) => r.end))), caught: rows.filter((r) => /caught|saved/.test(r.end)).length,
    SNAP: { leaps: leaps.length, ballsWithOne: new Set(leaps.map((l) => l.ball)).size, when: by((l) => l.when), what: by((l) => l.what), who: by((l) => l.who), moves: Object.fromEntries(Object.entries(by((l) => `${l.doing} ${l.what}`)).slice(0, 30).map(([k, v]) => [k, `${v}, most ${Math.max(...leaps.filter((l) => `${l.doing} ${l.what}` === k).map((l) => l.much))}`])), setBackUnseen: back.times, drawnElsewhere: { balls: away.balls.size, mostYards: +away.most.toFixed(1), at: away.at }, worst: worstOf(leaps) },
    HANDS: { disagree: off.length, why: Object.fromEntries(count(off.map((r) => r.bad))), worst: top.slice(0, 5).map((r) => `ball ${r.n} ${r.k} ${r.m} at ${r.T}: ${r.bad}, palm ${r.con} away`), all: off.map((r) => `ball ${r.n} ${r.k} ${r.m} at ${r.T}, ${r.at || "no move"}: ${r.bad} | the rules: ${r.rules} | hands: ${r.ev || "none"}`) },
    CAMERA: ((L) => ({ fastest: Math.round(L[0]?.ten ?? 0), middle: Math.round(L[Math.floor(L.length / 2)]?.ten ?? 0), over90: L.filter((x) => x.ten > 90).length, over180: L.filter((x) => x.ten > 180).length, onePicture: `${Math.round(one.a)} at ${one.at}`, worst: L.slice(0, 5).map((x) => `${x.at}: ${Math.round(x.ten)} degrees a second`) }))([...swing.values()].sort((a, b) => b.ten - a.ten)),
    BALL_IN_SIGHT: ((L, mid) => ({ of: L.length, middle: mid(L.map((x) => x.share)), aTenthLater: mid(L.filter((x) => x.after != null).map((x) => x.after)), under30: L.filter((x) => x.share < 0.3).length, none: L.filter((x) => x.share < 0.05).length, pointsWide: mid(L.map((x) => x.wide)), byBall: Object.fromEntries([...new Set(L.map((x) => x.k))].map((k) => [k, mid(L.filter((x) => x.k === k).map((x) => x.share))])), worst: L.slice().sort((a, b) => a.share - b.share).slice(0, 5).map((x) => `ball ${x.ball} ${x.k} ${x.m}: ${Math.round(x.share * 100)} percent (${x.doing})`) }))(seen, (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? null),
    LANDING: { held: holds.length, middle: holds.length ? +holds.map((h) => h.s).sort((a, b) => a - b)[Math.floor(holds.length / 2)]!.toFixed(2) : 0, most: +Math.max(0, ...holds.map((h) => h.s)).toFixed(2), worst: holds.slice().sort((a, b) => b.s - a.s).slice(0, 5).map((h) => `ball ${h.ball}: ${h.s.toFixed(2)} s ${h.what}`) },
    STUCK: { his: stuck.filter((x) => x.who === "he").sort((a, b) => b.s - a.s).slice(0, 5).map((x) => `ball ${x.ball}, after ${x.how}: ${x.s.toFixed(2)} s ${x.what}`), armsMost: Object.fromEntries([...new Set(stuck.map((x) => `${x.who}, ${x.how}`))].map((k) => [k, +Math.max(...stuck.filter((x) => `${x.who}, ${x.how}` === k).map((x: any) => x.arms)).toFixed(2)])), of: stuck.length, over06: stuck.filter((x) => x.s > 0.6).length, most: +Math.max(0, ...stuck.map((x) => x.s)).toFixed(2), by: Object.fromEntries([...new Set(stuck.map((x) => `${x.who}, ${x.how}`))].map((k) => { const l = stuck.filter((x) => `${x.who}, ${x.how}` === k).map((x) => x.s).sort((p, q) => p - q); return [k, `${l.length} times, middle ${l[Math.floor(l.length / 2)]!.toFixed(2)}, most ${l[l.length - 1]!.toFixed(2)}`]; })), worst: stuck.slice().sort((a, b) => b.s - a.s).slice(0, 8).map((x) => `ball ${x.ball}, ${x.who}, after ${x.how}: ${x.s.toFixed(2)} s ${x.what}`) },
    MOVES: { catches: new Set(stand).size, dives: new Set(dives).size, twiceRunning: twice, of: got.length, twice: got.flatMap((r, i) => (i && got[i - 1].move === r.move ? [`${got[i - 1].n} and ${r.n}: ${r.move} | ${got[i - 1].k}: ${got[i - 1].shape} | ${r.k}: ${r.shape}`] : [])), asked: Object.fromEntries([...count(got.map((r) => `${r.shape.split(", ").slice(0, 3).join(", ")} -> ${r.move}`))].sort((a, b) => b[1] - a[1]).slice(0, 40)), list: Object.fromEntries([...count([...stand, ...dives])].sort((a, b) => b[1] - a[1])) } };
}

/** Presses at any moment, as a thumb that wants something now. Late = seconds from the press (or from when he can again) until it is there. */
export async function presses(n = 200, seed = 11, rate: 60 | 30 = 60, corner = false) {
  const FPS = rate;
  const real = Date.now(); await again(seed, corner); fresh(); const r = makeRng(seed), log: any[] = []; let frame = 0, next = Math.round(0.67 * FPS), at: any = null; const lead = 0.25 * FPS;
  while (log.length < n && frame < n * 90) {
    const s = sim(), me = s.me, sway = Math.sin(frame / FPS / 0.83) * 0.5; if (s.thumb) s.thumb(sway, 0.86); else s.run(sway, 0.86);
    if (!at && frame >= next) { const kind = r.next() < 0.5 ? "jump" : "dive", x = look(me.id)!; at = { f: frame, kind, leap: me.leap, state: me.leap ? "in the air" : me.down > 0 ? "lying" : "on his feet", s, able: !me.leap && me.down <= 0 ? frame : null, one: x.one, hips: x.hips.y, feet: x.feet, ball: s.kind, t: s.t - since, meant: !(me.contact && !me.leap && me.contact.ends === "caught" && me.contact.press === null && me.contact.t - s.free.t < 0.12) }; key(kind === "jump" ? " " : "Shift"); }
    V.step(rate); frame++; tick();
    if (at) {
      const s2 = sim(), m = s2.me, x = look(m.id)!, w = frame - at.f;
      if (!at.went && m.leap && m.leap !== at.leap) (at.went = frame), (at.to = m.leap.kind);
      if (at.able === null && !m.leap && m.down <= 0) at.able = frame;
      if (at.went) {
        if (at.shown === undefined && x.one && x.one !== at.one) at.shown = frame;
        if (at.off === undefined && x.feet > at.feet + 0.12 && m.up > 0.03) at.off = frame;
        const y = x.rel.chest!.y / (x.rel.chest!.length() || 1); if (at.flat === undefined && y < 0.45) at.flat = frame;
        if (at.high === undefined || m.up > at.high) (at.high = m.up), (at.top = frame); if (at.down === undefined && !m.leap) at.down = frame;
      }
      const over = at.went ? at.down !== undefined || w > 1.7 * FPS : at.able !== null ? frame > Math.max(at.able, at.f) + 4 : w > 1.8 * FPS;
      if (over) { log.push(at); next = frame + Math.round((0.07 + r.next() * (at.went ? 0.13 : 0.43)) * FPS); at = null; }
    }
    if (frame % 90 === 0) await nap();
  }
  const sec = (a: number) => +(a / FPS).toFixed(3), mid = (a: number[]) => (a.length ? sec(a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)]!) : null), most = (a: number[]) => (a.length ? sec(Math.max(...a)) : null);
  // Meant to work: he was on his feet, or would be within a quarter of a second. And JUMP while he lies there: up at once.
  const meant = log.filter((x) => x.meant && x.able !== null && x.able - x.f <= lead), upAtOnce = (x: any) => x.state === "lying" && x.kind === "jump" && x.able !== null && x.able - x.f <= 0.2 * FPS, lost = meant.filter((x) => !x.went && !upAtOnce(x)), lying = log.filter((x) => x.state === "lying" && x.kind === "jump" && x.able !== null), stuck = lying.filter((x) => x.able - x.f > 0.2 * FPS), ok = meant.filter((x) => x.went), J = ok.filter((x) => x.to === "jump"), D = ok.filter((x) => x.to === "dive"), wait = (x: any) => (x.shown ?? x.went) - Math.max(x.f, x.able);
  return { version: VERSION, picturesASecond: rate, seconds: Math.round((Date.now() - real) / 1000), presses: log.length, meant: meant.length, LOST: lost.length, lostWhen: Object.fromEntries(lost.reduce((m: Map<string, number>, x: any) => m.set(x.state, (m.get(x.state) ?? 0) + 1), new Map())), jumpWhileLyingNotUpAtOnce: `${stuck.length} of ${lying.length}`,
    framesToFirstMovement: { middle: ok.length ? ok.map(wait).sort((a, b) => a - b)[Math.floor(ok.length / 2)] : null, most: Math.max(0, ...ok.map(wait)), over2: ok.filter((x) => wait(x) > 2).length, secondsMiddle: mid(ok.map(wait)) },
    jump: { of: J.length, offTheGround: mid(J.filter((x) => x.off).map((x) => x.off - Math.max(x.f, x.able))), top: mid(J.map((x) => x.top - x.went)), down: mid(J.filter((x) => x.down).map((x) => x.down - x.went)) }, dive: { of: D.length, flat: mid(D.filter((x) => x.flat).map((x) => x.flat - Math.max(x.f, x.able))), neverFlat: D.filter((x) => !x.flat).length, down: mid(D.filter((x) => x.down).map((x) => x.down - x.went)) },
    worst: [...lost.map((x) => ({ x, w: 999 })), ...ok.map((x) => ({ x, w: wait(x) }))].sort((a, b) => b.w - a.w).slice(0, 5).map(({ x, w }) => `${x.kind} ${x.state}, ball "${x.ball}" at ${x.t.toFixed(2)}: ${w === 999 ? "lost" : w + " frames"}`) , mostLate: most(ok.map(wait)) };
}

// ── the film ────────────────────────────────────────────────────────────────
const u32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255], u16 = (n: number) => [(n >>> 8) & 255, n & 255], str = (s: string) => [...s].map((c) => c.charCodeAt(0));
const box = (name: string, ...parts: (number[] | Uint8Array)[]): Uint8Array => { const n = parts.reduce((a, x) => a + x.length, 8), o = new Uint8Array(n); o.set(u32(n)); o.set(str(name), 4); let i = 8; for (const x of parts) o.set(x, i), (i += x.length); return o; };
function mp4(w: number, h: number, avcC: Uint8Array, s: { data: Uint8Array; key: boolean }[]) {
  const D = s.length, unit = [0, 1, 0, 0, ...Array(12).fill(0), 0, 1, 0, 0, ...Array(12).fill(0), 0x40, 0, 0, 0].slice(0, 36), M = [...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x10000), ...u32(0), ...u32(0), ...u32(0), ...u32(0x40000000)]; void unit;
  const stsd = box("stsd", u32(0), u32(1), box("avc1", [0, 0, 0, 0, 0, 0, 0, 1], Array(16).fill(0), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), [0, 1], Array(32).fill(0), [0, 24, 255, 255], box("avcC", avcC)));
  const keys = s.flatMap((x, i) => (x.key ? [i + 1] : []));
  const moov = (at: number) => box("moov", box("mvhd", u32(0), u32(0), u32(0), u32(FPS), u32(D), u32(0x10000), [1, 0], Array(10).fill(0), M, Array(24).fill(0), u32(2)),
    box("trak", box("tkhd", u32(3), u32(0), u32(0), u32(1), u32(0), u32(D), Array(8).fill(0), Array(8).fill(0), M, u32(w << 16), u32(h << 16)),
      box("mdia", box("mdhd", u32(0), u32(0), u32(0), u32(FPS), u32(D), [0x55, 0xc4, 0, 0]), box("hdlr", u32(0), u32(0), str("vide"), Array(12).fill(0), [...str("video"), 0]),
        box("minf", box("vmhd", u32(1), Array(8).fill(0)), box("dinf", box("dref", u32(0), u32(1), box("url ", u32(1)))),
          box("stbl", stsd, box("stts", u32(0), u32(1), u32(D), u32(1)), box("stss", u32(0), u32(keys.length), keys.flatMap(u32)), box("stsc", u32(0), u32(1), u32(1), u32(D), u32(1)), box("stsz", u32(0), u32(0), u32(D), s.flatMap((x) => u32(x.data.length))), box("stco", u32(0), u32(1), u32(at)))))));
  const ftyp = box("ftyp", str("isom"), u32(512), str("isomiso2avc1mp41")), size = moov(0).length, head = ftyp.length + size + 8, body = s.reduce((a, x) => a + x.data.length, 0), out = new Uint8Array(head + body);
  out.set(ftyp); out.set(moov(head), ftyp.length); out.set([...u32(body + 8), ...str("mdat")], ftyp.length + size); let i = head; for (const x of s) out.set(x.data, i), (i += x.data.length); return out;
}
const NAMES = ["1  Deep, over the shoulder", "2  High, in a jump", "3  Full stretch, to the side", "4  Over a corner who jumps too"];
/** The four balls of slice A: three alone, one with a corner. `good` thumb, so that it is about how it looks. */
export async function film(name: string, seed = 5, stills: number[] = [], /** Only the first so many of the four. */ many4 = 4, /** Which ball of the run is the fourth (6: with a corner after six alone; 3: the page's own four, window.__four). */ fourth = 6, /** Which balls, over and over (left out: the first three of slice A). */ kinds: string[] = ["shoulder", "fade", "wide"]) {
  const S = st(), A: any = (PR as any).ORDER, F: any = (PR as any).FOUGHT, keep = [A.slice(), F.slice()], w = 960, h = 444, c = new OffscreenCanvas(w, h * 2), g = c.getContext("2d")!, L = S.look, render = L.render, out: { data: Uint8Array; key: boolean }[] = [], kept: Promise<unknown>[] = []; let desc: Uint8Array | null = null, bad = "";
  const conf = { codec: "avc1.4D0029", width: w, height: h * 2, bitrate: 3_300_000, framerate: FPS, avc: { format: "avc" as const } };
  if (!(await VideoEncoder.isConfigSupported(conf)).supported) return "this browser can't make an h264 film";
  const enc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); out.push({ data: d, key: k.type === "key" }); if (m?.decoderConfig?.description) desc ??= new Uint8Array(m.decoderConfig.description as ArrayBuffer).slice(); }, error: (e) => (bad = String(e)) });
  enc.configure(conf);
  // Beside it the upper view alone, its middle in 4:3, for Before and Now (`pair`).
  const rw = 640, rh = 480, rc = new OffscreenCanvas(rw, rh), rg = rc.getContext("2d")!, rout: { data: Uint8Array; key: boolean }[] = []; let rdesc: Uint8Array | null = null, rf = 0; const middle = (x: HTMLCanvasElement) => { const k = (x.height * rw) / rh; rg.drawImage(x, (x.width - k) / 2, 0, k, x.height, 0, 0, rw, rh); };
  const renc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); rout.push({ data: d, key: k.type === "key" }); if (m?.decoderConfig?.description) rdesc ??= new Uint8Array(m.decoderConfig.description as ArrayBuffer).slice(); }, error: (e) => (bad = String(e)) }); renc.configure({ ...conf, width: rw, height: rh, bitrate: 14_000_000 });
  // The four, in order; the page is told to put a corner there from the fourth on by its own row (flow.alone = 6): so the kinds stand where they fall.
  const row = kinds, n0 = fourth, many = A.length; A.splice(0, many, ...Array.from({ length: many }, (_, i) => row[i % row.length])); F.splice(0, F.length, ...F.map(() => "fade"));
  { // (Everything on the page has to have the page's own size: a tab that was opened in another one leaves old rings standing.)
    const c = S.renderer.domElement as HTMLCanvasElement, box = c.getBoundingClientRect(), r = c.width / c.height; if (Math.abs(r - innerWidth / innerHeight) > 0.02 || Math.abs(box.width - innerWidth) > 2) return `the picture is ${c.width} x ${c.height}, the page ${innerWidth} x ${innerHeight}: set the size first, then load the page`;
  }
  const cv = S.renderer.domElement as HTMLCanvasElement, ov = [...document.querySelectorAll("canvas")].filter((x) => x !== cv && x.width > 300).pop(); let side = 1, filming = false; const eye = new THREE.Vector3(), to = new THREE.Vector3(); let has = false;
  L.render = function (scene: any, cam: any, ...z: any[]) {
    render.call(this, scene, cam, ...z); if (!filming) return; g.drawImage(cv, 0, 0, w, h); middle(cv);
    const s = sim(), r = S.rigs.get(s.me.id); if (!r?.ath) return; const hip = r.ath.bones[BI.hips].getWorldPosition(new THREE.Vector3()), P = cam.position.clone(), Q = cam.quaternion.clone(), fov = cam.fov;
    // (One side for the whole ball.)
    if (!has) side = hip.x > 0 ? -1 : 1; const want = new THREE.Vector3(hip.x + side * 7.2, 2.1, hip.z - 3.4), at = new THREE.Vector3(hip.x, Math.max(1.3, hip.y * 0.75 + 0.35), hip.z);
    // (With him, a breath behind; anew when he is suddenly somewhere else, so that the leap is seen and not smoothed.)
    if (!has || Math.abs(want.z - eye.z) > 4) (eye.copy(want), to.copy(at), (has = true)); else (eye.lerp(want, 0.35), to.lerp(at, 0.35)); eye.z = want.z; to.z = at.z;
    cam.position.copy(eye); cam.lookAt(to); cam.fov = 42; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); render.call(this, scene, cam, ...z); g.drawImage(cv, 0, h, w, h);
    cam.position.copy(P); cam.quaternion.copy(Q); cam.fov = fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  };
  const middle2 = middle, parts: { no: number; from: number; hit: number; to: number; late: boolean; steps: number }[] = [], told: string[] = []; let f = 0, toldTo = 0, toldOf: any = null; const put = () => { const fr = new VideoFrame(c, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(fr, { keyFrame: f % 6 === 0 }); fr.close(); f++; };
  try {
    onTheRun = true; await again(seed); fresh(); const wanted = (k: number) => k < Math.min(3, many4) || (k === n0 && many4 > 3), end = many4 > 3 ? n0 : many4 - 1, done = new Set<number>(); let S1: { i: number; from: number; hit: number; low: number; steps: number; up: number; late: boolean; heard: number } | null = null, flew = -1;
    for (let frame = 0; frame < 4200; frame++) {
      const b = thumb("good", frame)!, i = b.n - 1, fly = flying(b.s); if (i > end && !S1) break;
      // From the throw to his third step after he is down again (or after the catch, on the run). Nothing in between.
      if (!S1 && fly && wanted(i) && !done.has(i)) { S1 = { i, from: rf, hit: -1, low: 0, steps: 0, up: 0, late: flew === i, heard: b.s.free.events.length }; has = false; } if (fly) flew = i; filming = !!S1;
      V.step(); tick(); if (!S1) { if (frame % 60 === 0) await nap(); continue; }
      const s = sim(), me = s.me, no = S1.i;
      if (S1.hit < 0 && (b.s.free.held === b.s.me.id || b.s.end || b.s.free.events.slice(S1.heard).some((e: string) => /^hands:.+:(snap|pick|swat|off|bobble|through)/.test(e)))) { S1.hit = rf; const a = sight(s.free.men.map((q: any) => q.id)); told.push(`${f} ball ${no + 1}: ${Math.round(a.share * 100)} percent in sight, painted ${Math.round(painted() * 100)}, ${a.wide} points wide, ${st().rigs.get(s.me.id)?.doing || "no move"} | ${shaped(b.s.me)}`); }
      if (ov) g.drawImage(ov, 0, 0, w, h), middle2(ov);
      g.fillStyle = "rgba(5,8,18,.72)"; g.fillRect(12, 12, 400, 40); g.fillRect(12, h + 12, 170, 34); g.fillStyle = "#fff"; g.font = "600 21px sans-serif"; g.fillText(NAMES[Math.min(3, no)] ?? "", 24, 39); g.font = "600 17px sans-serif"; g.fillText("From the side", 24, h + 35); g.textAlign = "right"; g.fillText("As you see it", w - 24, 36); g.textAlign = "left"; g.fillStyle = "#ffd447"; g.fillRect(0, h - 1, w, 2);
      if (stills.includes(f)) kept.push(((at) => c.convertToBlob({ type: "image/jpeg", quality: 0.88 }).then((x) => fetch(`/__keep?name=${name}-${String(at).padStart(4, "0")}.jpg`, { method: "POST", body: x })))(f));
      if (b.s !== toldOf) (toldOf = b.s), (toldTo = 0); for (const e of b.s.free.events.slice(toldTo)) told.push(`${f} ${say(e, b.s.me.id)}`); toldTo = b.s.free.events.length;
      put(); { const fr = new VideoFrame(rc, { timestamp: Math.round((rf * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); renc.encode(fr, { keyFrame: rf % 30 === 0 }); fr.close(); rf++; }
      if (S1.hit >= 0 && !me.leap && me.down <= 0) { S1.up++; const x = look(me.id), d = x ? x.rel["left foot"]!.y - x.rel["right foot"]!.y : 0; if (Math.abs(d) > 0.12 && Math.sign(d) !== S1.low) { if (S1.low) S1.steps++; S1.low = Math.sign(d); } }
      if (S1.steps >= 3 || S1.up > 1.8 * FPS) { done.add(no); parts.push({ no, from: S1.from, hit: S1.hit, to: rf, late: S1.late, steps: S1.steps }); S1 = null; for (let k = 0; k < FPS; k++) { put(); while (enc.encodeQueueSize > 12) await nap(4); } }
      while (enc.encodeQueueSize > 12 || renc.encodeQueueSize > 12) await nap(4); if (f % 20 === 0) await nap();
    }
    await enc.flush(); await renc.flush(); await Promise.all(kept);
  } finally { onTheRun = false; L.render = render; A.splice(0, A.length, ...keep[0]!); F.splice(0, F.length, ...keep[1]!); }
  if (bad || !desc || !out.length) return bad || "nothing was filmed";
  const file = mp4(w, h * 2, desc, out), r = await fetch(`/__keep?name=${name}.mp4`, { method: "POST", body: file });
  // (Its own pictures as they came out of the encoder, for `pair`.)
  await fetch(`/__keep?name=${name}.bin`, { method: "POST", body: new Blob(rout.map((x) => x.data as BlobPart)) }); await fetch(`/__keep?name=${name}.json`, { method: "POST", body: JSON.stringify({ w: rw, h: rh, desc: [...(rdesc ?? [])], sizes: rout.map((x) => x.data.length), keys: rout.map((x) => (x.key ? 1 : 0)), parts }) });
  return { parts, name: name + ".mp4", saved: r.ok, frames: f, seconds: +(f / FPS).toFixed(1), megabytes: +(file.length / 1e6).toFixed(1), told };
}

/** Before and Now, side by side, one ball after the other, both caught in the same picture. `at`: where the films lie (/@fs/...). */
export async function pair(before: string, now: string, name: string, at: string, stills: number[] = [], o: { most?: number; /** The fourth ball from this film (the page's own four). */ last?: string; /** Said under the fourth. */ note?: string; /** Balls to leave out (0 to 3). */ leave?: number[]; /** What stands over the left and the right (left out: Before, Now) and over each ball. */ labels?: [string, string]; titles?: string[] } = {}) {
  const most = o.most ?? 8.8, foot = 40;
  const load = async (n: string) => { const j = await (await fetch(`${at}${n}.json`)).json(), d = new Uint8Array(await (await fetch(`${at}${n}.bin`)).arrayBuffer()), got: VideoFrame[] = []; let fed = 0, o = 0, given = 0, bad = "", flushed = false;
    const dec = new VideoDecoder({ output: (x) => got.push(x), error: (e) => (bad = String(e)) }); dec.configure({ codec: "avc1.4D0029", description: new Uint8Array(j.desc), codedWidth: j.w, codedHeight: j.h, optimizeForLatency: true });
    // The picture with this number; they are asked for in order.
    const next = async (k: number) => { for (;;) { while (got.length && given < k) got.shift()!.close(), given++; if (got.length && given === k) { given++; return got.shift()!; } if (bad) throw new Error(bad); while (fed < j.sizes.length && dec.decodeQueueSize + got.length < 10) { dec.decode(new EncodedVideoChunk({ type: j.keys[fed] ? "key" : "delta", timestamp: Math.round((fed * 1e6) / FPS), data: d.subarray(o, o + j.sizes[fed]) })); o += j.sizes[fed++]; } if (fed >= j.sizes.length && !flushed) (flushed = true), void dec.flush(); await nap(1); } };
    return { j, next }; };
  const [A, B] = [await load(before), await load(now)], E = o.last ? await load(o.last) : null, w = 1280, h = 528 + foot, top = 48, c = new OffscreenCanvas(w, h), g = c.getContext("2d")!, out: { data: Uint8Array; key: boolean }[] = [], kept: Promise<unknown>[] = []; let desc: Uint8Array | null = null, bad = "", f = 0;
  const slot = (p: any) => Math.min(3, p.no), both = A.j.parts.map((a: any) => (slot(a) === 3 && E ? [a, E.j.parts.find((b: any) => slot(b) === 3), E] : [a, B.j.parts.find((b: any) => slot(b) === slot(a)), B])).filter((x: any) => x[1] && !(o.leave ?? []).includes(slot(x[0]))), lens = both.map(([a, b]: any) => { const lead = Math.max(a.hit - a.from, b.hit - b.from), rest = Math.max(a.to - a.hit, b.to - b.hit); return { lead, all: lead + rest }; }), total = lens.reduce((s: number, l: any) => s + l.all + FPS, 0);
  const conf = { codec: "avc1.4D0029", width: w, height: h, bitrate: Math.min(7_000_000, Math.round((most * 8e6 * 0.93) / (total / FPS))), framerate: FPS, avc: { format: "avc" as const } }, enc = new VideoEncoder({ output: (k, m) => { const d = new Uint8Array(k.byteLength); k.copyTo(d); out.push({ data: d, key: k.type === "key" }); if (m?.decoderConfig?.description) desc ??= new Uint8Array(m.decoderConfig.description as ArrayBuffer).slice(); }, error: (e) => (bad = String(e)) }); enc.configure(conf);
  const label = (s: string, x: number, col: string) => { g.font = "700 24px sans-serif"; const m = g.measureText(s).width; g.fillStyle = "rgba(5,8,18,.8)"; g.fillRect(x + 12, top + 12, m + 28, 40); g.fillStyle = col; g.fillText(s, x + 26, top + 41); }, marks: number[] = [];
  for (let n = 0; n < both.length; n++) {
    const [a, b, N2] = both[n], { lead, all } = lens[n]; marks.push(f + lead);
    for (let k = 0; k < all + FPS; k++) {
      for (const [X, P, x] of [[A, a, 0], [N2, b, 640]] as const) { const z = k - (lead - (P.hit - P.from)), want = P.from + Math.max(0, z); if ((k === 0 || z > 0) && want < P.to) { const p1 = await X.next(want); g.drawImage(p1, x, top); p1.close(); label((o.labels ?? ["Before", "Now"])[x ? 1 : 0]!, x, x ? "#ffd447" : "#fff"); } }
      g.fillStyle = "#050812"; g.fillRect(0, 0, w, top); g.fillStyle = "#fff"; g.font = "700 26px sans-serif"; g.textAlign = "center"; g.fillText(((o.titles ?? NAMES)[slot(a)] ?? "").replace(/^\d/, String(n + 1)), w / 2, 34); g.textAlign = "left"; g.fillStyle = "#050812"; g.fillRect(638, top, 4, h - top); g.fillRect(0, h - foot, w, foot); if (slot(a) === 3 && o.note) (g.fillStyle = "#fff"), (g.font = "600 20px sans-serif"), (g.textAlign = "center"), g.fillText(o.note, w / 2, h - 13), (g.textAlign = "left");
      if (stills.includes(f)) kept.push(((at) => c.convertToBlob({ type: "image/jpeg", quality: 0.88 }).then((x) => fetch(`/__keep?name=${name}-${String(at).padStart(4, "0")}.jpg`, { method: "POST", body: x })))(f));
      const fr = new VideoFrame(c, { timestamp: Math.round((f * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(fr, { keyFrame: f % 30 === 0 }); fr.close(); f++; while (enc.encodeQueueSize > 12) await nap(4);
    }
  }
  await enc.flush(); await Promise.all(kept); if (bad || !desc) return bad || "nothing came out"; const file = mp4(w, h, desc, out), r = await fetch(`/__keep?name=${name}.mp4`, { method: "POST", body: file });
  return { name: name + ".mp4", saved: r.ok, seconds: +(f / FPS).toFixed(1), megabytes: +(file.length / 1e6).toFixed(1), caught: marks };
}

/** v25. The same run `times` times in one page, picture by picture: the first picture in which two of them differ, and in what. */
export async function twin(frames = 6000, times = 3, seed = 7) {
  const runs: any[][] = [], starts: any[] = [];
  for (let k = 0; k < times; k++) {
    await again(seed); fresh(); const s0 = sim(); starts.push({ t: s0.t, throwAt: s0.throwAt0, route: s0.route?.map((r: any) => [r.at, r.way]), err: s0.err, level: s0.level, kind: s0.kind, side: s0.side, thumbs: s0.thumbs, me: [s0.me.x, s0.me.y], steps: W.__drawn });
    const T: any[] = []; for (let f = 0; f < frames; f++) {
      const b = thumb("first", f)!; const s = b.s; V.step(); tick(); const n = sim(), B = n.free.ball, him = n.free.men.find((q: any) => q !== n.me);
      T.push({ ball: b.n, kind: n.kind, t: n.t, freeT: n.free.t, throwAt: n.throwAt0, err: n.err, level: n.level, thumbX: n.thumbs?.[0], thumbY: n.thumbs?.[1], stickX: n.me.stick?.[0], stickY: n.me.stick?.[1], x: n.me.x, y: n.me.y, vx: n.me.vx, vy: n.me.vy, him: him?.x, himY: him?.y, bx: B?.x, by: B?.y, bz: B?.z, press: b.press, done: b.done, events: n.free.events.length, camera: +st().camera.rotation.y.toFixed(9), same: n === s });
      if (f % 90 === 0) await nap(); }
    runs.push(T);
  }
  const out: any = { version: VERSION, starts, pairs: [] };
  for (let a = 0; a < times; a++) for (let c = a + 1; c < times; c++) {
    const A = runs[a]!, C = runs[c]!, f = A.findIndex((x, i) => Object.keys(x).some((k) => k !== "camera" && !(Object.is(x[k], C[i][k]) || (typeof x[k] === "number" && Math.abs(x[k] - C[i][k]) < 1e-9)))), cam = A.findIndex((x, i) => Math.abs(x.camera - C[i].camera) > 1e-7);
    out.pairs.push({ runs: `${a + 1} and ${c + 1}`, parts: f < 0 ? "never" : f, cameraParts: cam, ...(f < 0 ? {} : { what: Object.keys(A[f]).filter((k) => A[f][k] !== C[f][k]).map((k) => `${k}: ${A[f][k]} <> ${C[f][k]}`), before: f ? A[f - 1] : null }) });
  }
  return out;
}

/** v28. A thumb that turns a lot, full out, anywhere: how soon he GOES where it points (the rules) and how soon his BODY shows it (chest within 45 degrees). `cuts` false: the same without the drawn cuts. In this page only. */
export async function turning(n = 300, cuts = true, seed = 21) {
  await again(seed); fresh(); const r = makeRng(seed), L: any[] = [], D = 180 / Math.PI, off = (a: number, c: number) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) * D;
  let want = 0, cur: any = null, left = 40, frame = 0, prev: Shot | null = null, was: any = null, jumps = 0; const shown = new Map<string, number>(), leapsAt: string[] = [], feet: number[] = [];
  const close = () => { if (cur && cur.ok && cur.f > 12) L.push(cur); cur = null; };
  while (L.length < n && frame < n * 240) {
    const s = sim(), me = s.me, w = s.free;
    if (!cuts) for (const A of (st().airMen?.values?.() ?? []) as Iterable<any>) if (A.cuts && !A.cuts.__off) { A.cuts.step = () => null; A.cuts.__off = true; }
    if (--left <= 0) {
      close(); const before = want, room = [me.x - w.left, w.right - me.x, me.y - w.near, w.far - me.y], tight = Math.min(...room) < 9;
      want = tight ? Math.atan2((w.left + w.right) / 2 - me.x, (w.near + w.far) / 2 - me.y) : want + (r.next() < 0.5 ? -1 : 1) * (40 + r.next() * 140) / D;
      left = Math.round((0.5 + r.next() * 0.5) * FPS); const a = off(want, before); if (a > 30) cur = { a, f: 0, goes: null, half: null, body: null, ok: me.leap === null || !me.leap, v0: Math.hypot(me.vx, me.vy), cut: "" };
    }
    s.run(Math.sin(want), Math.cos(want)); V.step(); frame++; tick(); const now = sim(), q = now.me, R = st().rigs.get(q.id), x = look(q.id); if (now !== s) { cur = null; prev = x; continue; }
    if (cur) {
      cur.f++; if (q.leap || q.down > 0 || R.taking || /^(ct|hi|au|dv|tw|ld)/.test(R.doing || "") || q.contact) cur.ok = false;
      const go = Math.hypot(q.vx, q.vy), dir = Math.atan2(q.vx, q.vy), along = q.vx * Math.sin(want) + q.vy * Math.cos(want);
      if (cur.goes === null && go > 1 && off(dir, want) < 25) cur.goes = cur.f; if (cur.half === null && along > 0.5 * q.top) cur.half = cur.f;
      if (x) { const rx = x.across.x, ry = -x.across.z, face = Math.atan2(-ry, rx); if (cur.body === null && off(face, want) < 45) cur.body = cur.f; else if (cur.body !== null && cur.f - cur.body < 5 && off(face, want) > 60) cur.body = null; }
      const d = R.doing || ""; if (d && !cur.cut) cur.cut = d;
      if (prev && x && cur.ok) { const lp = leapt(prev, x).filter((l) => l[2] > 0 && l[0] !== "place"); if (lp.length) { jumps++; leapsAt.push(`${prev.doing || "run"}>${x.doing || "run"} ${lp[0]![0]} ${lp[0]![1].toFixed(2)}`); }
        if (cur.f <= 24) { const lo = x.rel["left foot"]!.y < x.rel["right foot"]!.y ? "left foot" : "right foot", A = prev.rel[lo]!.clone().add(prev.hips), B = x.rel[lo]!.clone().add(x.hips); feet.push(Math.hypot(B.x - A.x, B.z - A.z) * FPS); } }
    }
    prev = x; if (frame % 90 === 0) await nap();
  }
  for (const c of L) shown.set(c.cut || "none", (shown.get(c.cut || "none") ?? 0) + 1);
  const mid = (v: number[], k = 0.5) => (v.length ? +(v.slice().sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * k))]! / FPS).toFixed(3) : null), lp = new Map<string, number>(); for (const l of leapsAt) { const k = l.replace(/ [\d.]+$/, ""); lp.set(k, (lp.get(k) ?? 0) + 1); }
  const part = (lo: number, hi: number) => { const P = L.filter((c) => c.a >= lo && c.a < hi), g = (k: string) => { const v = P.map((c) => c[k]).filter((z) => z !== null) as number[]; return { middle: mid(v), slowTenth: mid(v, 0.9), never: P.length - v.length }; }; return { turns: P.length, goes: g("goes"), halfSpeed: g("half"), body: g("body") }; };
  return { version: VERSION, cuts, turns: L.length, small: part(30, 75), wide: part(75, 135), back: part(135, 181), drawn: Object.fromEntries([...shown].sort((a, b) => b[1] - a[1])), leaps: jumps, leapsBy: Object.fromEntries([...lp].sort((a, b) => b[1] - a[1]).slice(0, 20)), lowFoot: feet.length ? +feet.slice().sort((a, b) => a - b)[feet.length >> 1]!.toFixed(2) : null, frames: frame };
}

// ---------------------------------------------------------------- FEEL.md, v29
const mid9 = (v: number[], k = 0.5) => (v.length ? +v.slice().sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * k))]!.toFixed(3) : null);
const span = (v: number[]) => ({ of: v.length, middle: mid9(v), least: mid9(v, 0), most: mid9(v, 1) });
/** Does he obey? At full speed the thumb turns 90 or 180 degrees; and JUMP, on the run and standing, with no ball about. Seconds from the thumb (the picture after it is 1/60). */
export async function obeys(each = 30, seed = 31) {
  await again(seed); fresh(); const r = makeRng(seed), T: any[] = [], J: any[] = []; let want = 0, cur: any = null, fastFor = 0, still = 0, frame = 0, hop: any = null, base = 9, next = "turn", rest = 0;
  const lack = () => (["90", "180"] as const).some((k) => T.filter((t) => t.deg === +k).length < each) || ["run", "stand"].some((k) => J.filter((j) => j.how === k).length < each);
  while (lack() && frame < each * 1800) {
    const s = sim(), me = s.me, w = s.free, v = Math.hypot(me.vx, me.vy), quiet = !me.contact && !me.leap && me.down <= 0 && !(w.ball && !w.held && !w.dead && w.ball.aim.t - w.t < 0.9 && Math.hypot(w.ball.aim.x - me.x, w.ball.aim.y - me.y) < 8);
    const room = (a: number) => { let d = 0; while (d < 14 && me.x + Math.sin(a) * d > w.left + 1 && me.x + Math.sin(a) * d < w.right - 1 && me.y + Math.cos(a) * d > w.near + 1 && me.y + Math.cos(a) * d < w.far - 1) d++; return d; };
    if (!cur && !hop) {
      if (room(want) < 5) { want = Math.atan2((w.left + w.right) / 2 - me.x, (w.near + w.far) / 2 - me.y); fastFor = 0; }
      fastFor = v > 0.96 * me.top && Math.abs(Math.atan2(Math.sin(Math.atan2(me.vx, me.vy) - want), Math.cos(Math.atan2(me.vx, me.vy) - want))) < 0.05 ? fastFor + 1 : 0; still = v < 0.2 ? still + 1 : 0;
      const turns = T.length < each * 4 && (["90", "180"] as const).filter((k) => T.filter((t) => t.deg === +k).length < each), hows = ["run", "stand"].filter((k) => J.filter((j) => j.how === k).length < each);
      if (next === "turn" && !(turns && turns.length)) next = "jump"; if (next === "jump" && !hows.length) next = "turn"; const stand = next === "jump" && hows[0] === "stand"; rest = stand ? 1 : 0;
      if (quiet && next === "turn" && fastFor > 14 && turns && turns.length) { const deg = +turns[Math.floor(r.next() * turns.length)]!, to = want + (deg === 180 ? Math.PI : (r.next() < 0.5 ? -1 : 1) * Math.PI / 2); if (room(to) > 12 && room(want) > 4) { const x = look(me.id); if (x) cur = { deg, from: want, f: 0, x0: x.hips.clone(), last: x.hips.clone(), goes: null, rules: null, full: null, body: null, slid: 0, ok: true }; want = to; } }
      if (quiet && next === "jump" && (stand ? still > 20 : fastFor > 14) && !(w.ball && !w.held && !w.dead)) { hop = { how: stand ? "stand" : "run", f: 0, rules: null, drawn: null, top: 0, topAt: 0, hips: -9, hipsAt: 0, ok: true }; key(" "); }
    }
    s.run(rest && !cur ? 0 : Math.sin(want), rest && !cur ? 0 : Math.cos(want)); V.step(); frame++; tick(); const n = sim(), q = n.me, x = look(q.id); if (n !== s || !x) { cur = hop = null; continue; }
    if (!q.leap && !hop) base = base === 9 ? x.feet : Math.min(base + 0.0005, Math.max(base - 0.02, Math.min(x.feet, base)));
    if (cur) { cur.f++; if (q.leap || q.contact || q.down > 0) cur.ok = false;
      const ox = Math.sin(cur.from), oy = -Math.cos(cur.from), nx = Math.sin(want), ny = -Math.cos(want), d = x.hips.clone().sub(cur.last), out = x.hips.clone().sub(cur.x0), along = (d.x * nx + d.z * ny) * FPS, rule = q.vx * nx - q.vy * ny; cur.last = x.hips.clone();
      cur.slid = Math.max(cur.slid, out.x * ox + out.z * oy); if (cur.goes === null && along > 1) cur.goes = cur.f; if (cur.rules === null && rule > 1) cur.rules = cur.f; if (cur.full === null && rule > 0.9 * q.top) cur.full = cur.f;
      const face = Math.atan2(x.across.z, x.across.x), o = Math.abs(Math.atan2(Math.sin(face - want), Math.cos(face - want))); if (cur.body === null && o < Math.PI / 4) cur.body = cur.f;
      if (!cur.ok) { cur = null; fastFor = 0; } else if (cur.f >= 70 || (cur.full !== null && cur.body !== null && cur.goes !== null)) { T.push(cur); cur = null; fastFor = 0; next = "jump"; } }
    if (hop) { hop.f++; if (hop.rules === null && q.up > 0.02) hop.rules = hop.f; if (hop.drawn === null && x.feet - base > 0.1) hop.drawn = hop.f; if (q.up > hop.top) (hop.top = q.up), (hop.topAt = hop.f); if (x.hips.y > hop.hips) (hop.hips = x.hips.y), (hop.hipsAt = hop.f);
      if (hop.f > 12 && !q.leap) { if (hop.rules !== null) J.push({ ...hop, len: hop.f }); hop = null; fastFor = still = 0; next = "turn"; } else if (hop.f > 90) hop = null; }
    if (frame % 90 === 0) await nap();
  }
  const sec = (P: any[], k: string) => span(P.filter((c) => c[k] !== null).map((c) => c[k] / FPS));
  return { version: VERSION, frames: frame, turns: Object.fromEntries([90, 180].map((d) => { const P = T.filter((t) => t.deg === d); return [d, { seenGoing: sec(P, "goes"), rulesGoing: sec(P, "rules"), slidYards: span(P.map((t) => t.slid)), ninetyPercentFast: sec(P, "full"), chestThere: sec(P, "body") }]; })), jumps: Object.fromEntries(["run", "stand"].map((h) => { const P = J.filter((j) => j.how === h); return [h, { feetSeenOff: sec(P, "drawn"), rulesOff: sec(P, "rules"), top: sec(P, "topAt"), hipsHighest: sec(P, "hipsAt"), downAgain: sec(P, "len"), yardsHigh: span(P.map((j) => j.top)) }]; })) };
}
/** How much the game does for him, and what happens after a catch. A beginner's thumb, `n` balls. */
export async function helps(n = 200, seed = 7) {
  const buzz: number[] = [], noise: number[] = []; let frame = 0; try { Object.defineProperty(navigator, "vibrate", { value: () => (buzz.push(frame), true), configurable: true }); } catch {} const S0 = AudioScheduledSourceNode.prototype.start, B0 = AudioBufferSourceNode.prototype.start; AudioScheduledSourceNode.prototype.start = function (...a: any[]) { noise.push(frame); return (S0 as any).apply(this, a); }; AudioBufferSourceNode.prototype.start = function (...a: any[]) { noise.push(frame); return (B0 as any).apply(this, a); };
  const { reach, snapOf } = (await import("@/lib/rebuild/play/air")) as any;
  await again(seed); fresh(); const rows: any[] = [], hist: any[] = []; let cur: any = null, after: any = null;
  const pic = () => { const S = st(), c = S.camera, m = S.rigs.get(sim().me.id)?.ath?.bones[BI.hips]?.getWorldPosition(new THREE.Vector3()); let seen = 0, top: any = S.ball; while (top.parent) top = top.parent; let light = 0; top.traverseVisible((o: any) => { if (o.isMesh || o.isPoints || o.isSprite) seen++; if (o.isLight) light += o.intensity; }); return { t: sim().t, fov: c.fov, away: m ? c.position.distanceTo(m) : 0, turn: c.quaternion.clone(), seen, light: +light.toFixed(3), text: document.body.innerText }; };
  while (rows.length < n && frame < n * 420) {
    const b = thumb("first", frame)!, s = b.s, me = s.me, w = s.free; if (cur?.id !== b.id) { if (cur) rows.push(cur); if (rows.length >= n) break; cur = { id: b.id, n: b.n, k: b.k, jumped: false, hung: 0, steer: 0, against: 0, caught: false }; }
    const live = !!w.ball && !w.held && !w.dead, g0 = live ? reach(me, w.ball, w.t) : null, P0 = live && st().rigs.get(me.id)?.ath ? hands(me.id)[0] : null, sn = snapOf(me), brought = me.brought, n0 = w.events.length, was = me.leap, ball0 = st().ball.position.clone(), bv = live ? Math.hypot(w.ball.vx, w.ball.vy, w.ball.vz) / FPS : 0;
    V.step(); frame++; tick(); const now = sim(), q = now.me, h = pic(); hist.push(h); if (hist.length > 40) hist.shift(); if (after) { after.pics.push(h); if (after.pics.length === 10) { done(after); after = null; } } if (now !== s) continue;
    if (!was && q.leap?.kind === "jump") (cur.jumped = true), (cur.hung = q.leap.len - LEAP.jump.len);
    if (q.steer && !q.leap && !now.free.held) { cur.steer++; const [a, c] = [q.steer, q.stick], x = Math.hypot(a[0], a[1]), y = Math.hypot(c[0], c[1]); if (Math.abs(x - y) > 0.25 || (x > 0.2 && y > 0.2 && (a[0] * c[0] + a[1] * c[1]) / x / y < Math.cos(Math.PI / 12))) cur.against++; }
    const e = now.free.events.slice(n0).find((z: string) => z.startsWith(`hands:${q.id}:snap`));
    if (e && !cur.caught) { Object.assign(cur, { caught: true, how: was ? was.kind : "on his feet", top: e.endsWith(":2"), gap: g0, snap: sn, palm: P0, pushed: Math.max(brought, q.brought), hop: Math.max(0, st().ball.position.distanceTo(ball0) - bv), over: now.free.men.some((z: any) => z !== q && z.leap) }); after = { row: cur, f: frame, from: hist.slice(-12, -1), pics: [h], x: q.x, y: q.y }; cur.x0 = [q.x, q.y]; cur.at = frame; }
    if (cur.caught && !cur.ended && now.end) { cur.ended = frame - cur.at; } if (cur.caught && cur.x0) cur.ran = Math.hypot(q.x - cur.x0[0], q.y - cur.x0[1]);
    if (frame % 90 === 0) await nap();
  }
  function done(a: any) {
    const L = a.pics, F = a.from, R = a.row, range = (v: number[]) => Math.max(...v) - Math.min(...v), deg = (P: any[]) => Math.max(0, ...P.slice(1).map((x, i) => THREE.MathUtils.radToDeg(x.turn.angleTo(P[i].turn)) * FPS));
    R.slow = Math.min(...L.slice(1).map((x: any, i: number) => (x.t - L[i].t) * FPS)); R.fov = range(L.map((x: any) => x.fov)); R.push = L[0].away - Math.min(...L.map((x: any) => x.away)); R.pushBefore = F.length ? range(F.map((x: any) => x.away)) : 0; R.things = Math.max(...L.map((x: any) => x.seen)) - F[F.length - 1].seen; R.light = Math.max(...L.map((x: any) => x.light)) - F[F.length - 1].light; R.word = L.findIndex((x: any) => x.text !== F[F.length - 1].text); R.buzz = buzz.filter((f) => f >= a.f && f < a.f + 10).length; R.noise = noise.filter((f) => f >= a.f && f < a.f + 10).length; R.camera = Math.round(deg(L));
  }
  AudioScheduledSourceNode.prototype.start = S0; AudioBufferSourceNode.prototype.start = B0;
  const C = rows.filter((r) => r.caught), J = rows.filter((r) => r.jumped), D = C.filter((r) => r.slow !== undefined), share = (v: any[], f: (x: any) => boolean) => `${v.filter(f).length} of ${v.length}`, told = (V9: any[]) => ({ catches: V9.length, slowestTime: span(V9.map((r) => r.slow)), lens: span(V9.map((r) => r.fov)), cameraNearerYards: span(V9.map((r) => r.push)), newThings: span(V9.map((r) => r.things)), light: span(V9.map((r) => r.light)), wordAtPicture: span(V9.filter((r) => r.word >= 0).map((r) => r.word)), buzzes: span(V9.map((r) => r.buzz)), sounds: span(V9.map((r) => r.noise)), cameraTurns: span(V9.map((r) => r.camera)) });
  return { version: VERSION, balls: rows.length, caught: C.length,
    PUSHED: { catchesPushed: share(C, (r) => r.pushed > 0.02), yards: span(C.map((r) => r.pushed)), over03: share(C, (r) => r.pushed > 0.3), byKind: Object.fromEntries(["on his feet", "jump", "dive"].map((h) => [h, span(C.filter((r) => r.how === h).map((r) => r.pushed))])) },
    SNAPPED: { note: "yards from his fingertips in the picture before; under 0 = in reach", inReach: share(C, (r) => r.gap !== null && r.gap <= 0), past: span(C.filter((r) => r.gap > 0).map((r) => r.gap)), allowed: span(C.map((r) => r.snap)), palmToBallSeen: span(C.filter((r) => r.palm !== null).map((r) => r.palm)), ballHopsYards: span(C.map((r) => r.hop)) },
    HUNG: { jumps: J.length, longer: share(J, (r) => r.hung > 0.01), seconds: span(J.filter((r) => r.hung > 0.01).map((r) => r.hung)), caughtWithIt: share(J.filter((r) => r.hung > 0.01), (r) => r.caught) },
    THUMB_SET_ASIDE: { balls: share(rows, (r) => r.steer > 0), seconds: span(rows.filter((r) => r.steer > 0).map((r) => r.steer / FPS)), goingElsewhere: share(rows, (r) => r.against > 2), elsewhereSeconds: span(rows.filter((r) => r.against > 2).map((r) => r.against / FPS)) },
    AFTER: { all: told(D), perfect: told(D.filter((r) => r.top)), notPerfect: told(D.filter((r) => !r.top)), ranYards: span(C.map((r) => r.ran ?? 0)), ballOverAfter: span(C.filter((r) => r.ended !== undefined).map((r) => r.ended / FPS)), anyBuzzAnywhere: buzz.length, anySoundAnywhere: noise.length } };
}

/** v30, the running alone: start, stop, turns of 90 and 180 degrees at full speed. Seconds from the thumb; everything off the PICTURE (his hips and chest as drawn, the camera), `rules` beside it. */
export async function runs(each = 30, seed = 31) {
  await again(seed); fresh(); const r = makeRng(seed), all: Record<string, any[]> = { start: [], stop: [], "90": [], "180": [] }, KIND = Object.keys(all); let want = 0, push = 1, cur: any = null, fast = 0, still = 0, frame = 0, last: THREE.Vector3 | null = null;
  const turnOf = () => { const d = new THREE.Vector3(0, 0, -1).applyQuaternion(st().camera.quaternion); return Math.atan2(d.x, -d.z); }, ang = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), D = 180 / Math.PI;
  while (KIND.some((k) => all[k]!.length < each) && frame < each * 1500) {
    const s = sim(), me = s.me, w = s.free, v = Math.hypot(me.vx, me.vy), B = w.ball, quiet = !me.contact && !me.leap && me.down <= 0 && !(B && !w.held && !w.dead && B.aim.t - w.t < 1 && Math.hypot(B.aim.x - me.x, B.aim.y - me.y) < 9);
    const room = (a: number) => { let d = 0; while (d < 16) { const x = me.x + Math.sin(a) * d, y = me.y + Math.cos(a) * d; if (x < w.left + 1 || x > w.right - 1 || y < w.near + 1 || y > w.far - 1) break; d++; } return d; };
    if (!cur) {
      if (push && room(want) < 5) (want = Math.atan2((w.left + w.right) / 2 - me.x, (w.near + w.far) / 2 - me.y)), (fast = 0);
      fast = push && v > 0.97 * me.top && Math.abs(ang(Math.atan2(me.vx, me.vy) - want)) < 0.05 ? fast + 1 : 0; still = v < 0.05 ? still + 1 : 0;
      const need = KIND.filter((k) => all[k]!.length < each), go = need.filter((k) => k !== "start"); let k = "";
      if (quiet && !push && still > 25) k = "start"; else if (quiet && fast > 20) k = go.length ? go[Math.floor(r.next() * go.length)]! : "stop";
      if (k) { const from = want; let to = want; if (k === "start") { to = r.next() * 2 * Math.PI; for (let i = 0; i < 12 && room(to) < 14; i++) to += 0.6; } if (k === "180") to = want + Math.PI; if (k === "90") { const a = r.next() < 0.5 ? 1 : -1; to = want + (a * Math.PI) / 2; if (room(to) < 13) to = want - (a * Math.PI) / 2; }
        const x = look(me.id); if (x && room(k === "stop" ? from : to) > (k === "stop" ? 4 : 12)) { want = to; push = k === "stop" ? 0 : 1; const f = Math.atan2(x.across.z, x.across.x); cur = { k, from, f: 0, x0: x.hips.clone(), face0: f, cam0: turnOf(), camW: turnOf(), speeds: [] as number[], v0: last ? x.hips.distanceTo(last) * FPS : v, sees: null, body: null, rules: null, full: null, slid: 0, cam: 0, camFast: 0, ok: true }; last = x.hips.clone(); } }
    }
    s.run(push ? Math.sin(want) : 0, push ? Math.cos(want) : 0); V.step(); frame++; tick(); const n = sim(), q = n.me, x = look(q.id); if (n !== s || !x) { cur = null; last = null; push = 1; continue; }
    if (cur && last) { cur.f++; if (q.leap || q.contact || q.down > 0) cur.ok = false; const back = n.turnAt !== undefined && n.t > n.turnAt - 0.1 && n.t < n.turnAt + 3; if (back) cur.swings = true;
      const o = [Math.sin(cur.from), -Math.cos(cur.from)], w1 = [Math.sin(want), -Math.cos(want)], d = x.hips.clone().sub(last).multiplyScalar(FPS), out = x.hips.clone().sub(cur.x0), to = d.x * w1[0]! + d.z * w1[1]!, old = d.x * o[0]! + d.z * o[1]!, sp = Math.hypot(d.x, d.z), ruleTo = q.vx * w1[0]! - q.vy * w1[1]!, ruleSp = Math.hypot(q.vx, q.vy), face = Math.atan2(x.across.z, x.across.x);
      if (cur.k !== "start") cur.slid = Math.max(cur.slid, out.x * o[0]! + out.z * o[1]!);
      const seen = cur.k === "stop" ? old < cur.v0 - 1.5 : to > 1, rule = cur.k === "stop" ? ruleSp < 0.85 * q.top : ruleTo > 1, full = cur.k === "stop" ? sp < 0.6 : to > 0.9 * q.top;
      if (seen && cur.sees === null) cur.sees = cur.f; if (rule && cur.rules === null) cur.rules = cur.f; if (full && cur.full === null) cur.full = cur.f; if (cur.body === null && Math.abs(ang(face - (cur.k === "stop" ? cur.face0 : want))) < Math.PI / 4 && cur.k !== "stop") cur.body = cur.f;
      const c = turnOf(); cur.cam = Math.max(cur.cam, Math.abs(ang(c - cur.cam0)) * D); cur.camFast = Math.max(cur.camFast, Math.abs(ang(c - cur.camW)) * D * FPS); cur.camW = c;
      if (!cur.ok) { cur = null; fast = still = 0; push = 1; } else if (cur.f >= 75 || (cur.full !== null && cur.sees !== null && cur.f >= 45)) { if (all[cur.k]!.length < each) all[cur.k]!.push(cur); cur = null; fast = still = 0; } }
    last = x.hips.clone(); if (frame % 90 === 0) await nap();
  }
  const sec = (P: any[], k: string) => ({ ...span(P.filter((c) => c[k] !== null).map((c) => c[k] / FPS)), never: P.filter((c) => c[k] === null).length });
  return { version: VERSION, feel: W.__feel ?? null, frames: frame, topSpeed: +sim().me.top.toFixed(1), ...Object.fromEntries(KIND.map((k) => { const P = all[k]!, Q = P.filter((c) => !c.swings); return [k, { firstPictureYouSeeIt: sec(P, "sees"), rules: sec(P, "rules"), fullNewSpeed: sec(P, "full"), ...(k === "stop" ? {} : { chestThere: sec(P, "body") }), ...(k === "start" ? {} : { slidYards: span(P.map((c) => c.slid)) }), cameraDegrees: span(Q.map((c) => c.cam)), cameraFastest: span(Q.map((c) => c.camFast)), whileThePictureTurnsRound: P.length - Q.length }]; })) };
}
